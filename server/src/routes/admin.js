const express = require("express");
const bcrypt = require("bcryptjs");
const { getPool, ensureInventory, dateKey, addDays } = require("../db");
const { requireAdmin, signToken } = require("../auth");
const {
  ApiError,
  asyncHandler,
  ok,
  optionalString,
  normalizeOrder,
  verificationCode,
  localDateKey,
} = require("../lib");

const router = express.Router();

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const username = String(req.body.username || "").trim();
    const password = String(req.body.password || "");
    if (!username || !password) {
      throw new ApiError(400, "VALIDATION_ERROR", "请输入账号和密码");
    }
    const pool = await getPool();
    const [rows] = await pool.query(
      "SELECT * FROM admin_users WHERE username = ? AND enabled = 1 LIMIT 1",
      [username]
    );
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      throw new ApiError(401, "LOGIN_FAILED", "账号或密码不正确");
    }
    await pool.query("UPDATE admin_users SET last_login_at = NOW() WHERE id = ?", [user.id]);
    const token = signToken({
      kind: "admin",
      sub: user.id,
      username: user.username,
      displayName: user.display_name,
      role: user.role,
    });
    ok(res, {
      token,
      admin: {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
        role: user.role,
      },
    });
  })
);

router.use(requireAdmin);

router.get(
  "/me",
  asyncHandler(async (req, res) => {
    ok(res, {
      id: req.admin.sub,
      username: req.admin.username,
      displayName: req.admin.displayName,
      role: req.admin.role,
    });
  })
);

// 修改管理员密码：必须校验当前密码；环境变量 ADMIN_PASSWORD 只在首次初始化写库，后台修改后以数据库为准。
router.post(
  "/password",
  asyncHandler(async (req, res) => {
    const currentPassword = String(req.body.currentPassword || "");
    const newPassword = String(req.body.newPassword || "");
    if (!currentPassword || !newPassword) {
      throw new ApiError(400, "VALIDATION_ERROR", "请输入当前密码和新密码");
    }
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,64}$/.test(newPassword)) {
      throw new ApiError(400, "VALIDATION_ERROR", "新密码需为 8-64 位，且同时包含字母和数字");
    }
    if (newPassword === currentPassword) {
      throw new ApiError(400, "VALIDATION_ERROR", "新密码不能与当前密码相同");
    }
    const pool = await getPool();
    const [rows] = await pool.query(
      "SELECT * FROM admin_users WHERE id = ? AND enabled = 1 LIMIT 1",
      [req.admin.sub]
    );
    const user = rows[0];
    if (!user || !(await bcrypt.compare(currentPassword, user.password_hash))) {
      throw new ApiError(400, "PASSWORD_INCORRECT", "当前密码不正确");
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await pool.query("UPDATE admin_users SET password_hash = ? WHERE id = ?", [
      passwordHash,
      user.id,
    ]);
    ok(res, { updated: true });
  })
);

async function releaseOrderSlots(connection, orderId) {
  await connection.query(
    "DELETE FROM order_slots WHERE order_id = ?",
    [orderId]
  );
  await connection.query(
    "UPDATE slot_inventory SET order_id = NULL WHERE order_id = ? AND status <> 'closed'",
    [orderId]
  );
}

async function restoreOrderBeverages(connection, orderId) {
  const [rows] = await connection.query(
    "SELECT beverage_id, bottle_count FROM order_beverages WHERE order_id = ?",
    [orderId]
  );
  for (const row of rows) {
    await connection.query(
      "UPDATE beverages SET stock = stock + ? WHERE id = ?",
      [row.bottle_count, row.beverage_id]
    );
  }
}

async function attachOrderBeverages(db, rows) {
  if (!rows.length) return;
  const ids = rows.map((row) => row.id);
  const placeholders = ids.map(() => "?").join(",");
  const [beverageRows] = await db.query(
    `SELECT order_id, beverage_id, beverage_name, unit, quantity, unit_price, bottle_count, amount
     FROM order_beverages WHERE order_id IN (${placeholders}) ORDER BY id`,
    ids
  );
  const grouped = new Map();
  for (const row of beverageRows) {
    if (!grouped.has(row.order_id)) grouped.set(row.order_id, []);
    grouped.get(row.order_id).push({
      beverageId: row.beverage_id,
      name: row.beverage_name,
      unit: row.unit,
      unitLabel: row.unit === "box" ? `箱（${Math.round(row.bottle_count / row.quantity)}瓶）` : "瓶",
      quantity: Number(row.quantity),
      unitPrice: Number(row.unit_price),
      bottleCount: Number(row.bottle_count),
      amount: Number(row.amount),
    });
  }
  rows.forEach((row) => {
    row._beverages = grouped.get(row.id) || [];
  });
}

async function adminOrder(orderId, connection = null) {
  const db = connection || (await getPool());
  const [rows] = await db.query(
    `SELECT o.*, r.id AS refund_id, r.status AS refund_status, r.reason AS refund_reason
     FROM orders o
     LEFT JOIN refunds r ON r.id = (
       SELECT r2.id FROM refunds r2 WHERE r2.order_id = o.id ORDER BY r2.created_at DESC LIMIT 1
     )
     WHERE o.id = ? LIMIT 1`,
    [orderId]
  );
  if (!rows.length) throw new ApiError(404, "ORDER_NOT_FOUND", "订单不存在");
  await attachOrderBeverages(db, rows);
  return rows[0];
}

router.get(
  "/dashboard",
  asyncHandler(async (_req, res) => {
    const pool = await getPool();
    const today = localDateKey();
    const [orderStats] = await pool.query(
      `SELECT
        SUM(CASE WHEN DATE(created_at) = ? THEN 1 ELSE 0 END) AS today_orders,
        SUM(CASE WHEN status IN ('paid','refunding','completed') THEN amount ELSE 0 END) AS revenue,
        SUM(CASE WHEN status = 'refunding' THEN 1 ELSE 0 END) AS refunding
       FROM orders`,
      [today]
    );
    const [occupancy] = await pool.query(
      `SELECT
        COUNT(*) AS total,
        COALESCE(SUM(occupied.units), 0) AS used
       FROM slot_inventory s
       LEFT JOIN (
         SELECT os.slot_id,
           SUM(CASE WHEN o.mode = 'full' THEN 2 ELSE 1 END) AS units
         FROM order_slots os
         JOIN orders o ON o.id = os.order_id
         WHERE o.status IN ('pending','paid','refunding','completed')
         GROUP BY os.slot_id
       ) occupied ON occupied.slot_id = s.id
       WHERE s.booking_date = ?`,
      [today]
    );
    const [trendRows] = await pool.query(
      `SELECT booking_date, COUNT(*) AS orders, COALESCE(SUM(amount),0) AS revenue
       FROM orders
       WHERE booking_date BETWEEN ? AND ?
       GROUP BY booking_date ORDER BY booking_date`,
      [dateKey(addDays(new Date(), -6)), today]
    );
    const trendMap = new Map(trendRows.map((row) => [String(row.booking_date), row]));
    const trend = Array.from({ length: 7 }, (_, index) => {
      const date = dateKey(addDays(new Date(), index - 6));
      const row = trendMap.get(date);
      return {
        date,
        orders: Number(row?.orders || 0),
        revenue: Number(row?.revenue || 0),
      };
    });
    const [heatRows] = await pool.query(
      `SELECT p.id, p.short_name,
        COUNT(s.id) AS total,
        COALESCE(SUM(occupied.units), 0) AS used
       FROM pitches p
       LEFT JOIN slot_inventory s ON s.pitch_id = p.id AND s.booking_date = ?
       LEFT JOIN (
         SELECT os.slot_id,
           SUM(CASE WHEN o.mode = 'full' THEN 2 ELSE 1 END) AS units
         FROM order_slots os
         JOIN orders o ON o.id = os.order_id
         WHERE o.status IN ('pending','paid','refunding','completed')
         GROUP BY os.slot_id
       ) occupied ON occupied.slot_id = s.id
       GROUP BY p.id ORDER BY p.sort_order`,
      [today]
    );
    ok(res, {
      todayOrders: Number(orderStats[0].today_orders || 0),
      revenue: Number(orderStats[0].revenue || 0),
      refunding: Number(orderStats[0].refunding || 0),
      occupancy: occupancy[0].total
        ? Math.round(
            (Number(occupancy[0].used || 0) / (Number(occupancy[0].total) * 2)) * 100
          )
        : 0,
      trend,
      heat: heatRows.map((row) => ({
        pitchId: row.id,
        shortName: row.short_name,
        occupancy: row.total
          ? Math.round((Number(row.used || 0) / (Number(row.total) * 2)) * 100)
          : 0,
      })),
    });
  })
);

router.get(
  "/orders",
  asyncHandler(async (req, res) => {
    const pool = await getPool();
    const status = String(req.query.status || "all");
    const search = String(req.query.search || "").trim();
    const page = Math.max(Number(req.query.page || 1), 1);
    const limit = Math.min(Math.max(Number(req.query.limit || 30), 1), 100);
    const conditions = [];
    const params = [];
    if (status !== "all") {
      if (status === "closed") conditions.push("o.status IN ('cancelled','refunded')");
      else {
        conditions.push("o.status = ?");
        params.push(status);
      }
    }
    if (search) {
      conditions.push(
        "(o.order_no LIKE ? OR o.customer_name LIKE ? OR o.customer_phone LIKE ? OR o.team_name LIKE ? OR o.pitch_name LIKE ?)"
      );
      const like = `%${search}%`;
      params.push(like, like, like, like, like);
    }
    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const [countRows] = await pool.query(`SELECT COUNT(*) AS total FROM orders o ${where}`, params);
    const [rows] = await pool.query(
      `SELECT o.*, r.id AS refund_id, r.status AS refund_status, r.reason AS refund_reason
       FROM orders o
       LEFT JOIN refunds r ON r.id = (
         SELECT r2.id FROM refunds r2 WHERE r2.order_id = o.id ORDER BY r2.created_at DESC LIMIT 1
       )
       ${where}
       ORDER BY o.created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, (page - 1) * limit]
    );
    await attachOrderBeverages(pool, rows);
    ok(res, {
      items: rows.map(normalizeOrder),
      total: Number(countRows[0].total || 0),
      page,
      limit,
    });
  })
);

router.get(
  "/orders/:id",
  asyncHandler(async (req, res) => {
    ok(res, normalizeOrder(await adminOrder(req.params.id)));
  })
);

router.post(
  "/orders/:id/confirm-payment",
  asyncHandler(async (req, res) => {
    const pool = await getPool();
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const order = await adminOrder(req.params.id, connection);
      if (order.status !== "pending") {
        throw new ApiError(409, "ORDER_STATUS_INVALID", "订单当前无法确认支付");
      }
      await connection.query(
        `UPDATE orders SET status = 'paid', paid_at = NOW(), payment_method = '后台确认'
         WHERE id = ?`,
        [order.id]
      );
      const updated = await adminOrder(order.id, connection);
      await connection.commit();
      ok(res, normalizeOrder(updated));
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  })
);

router.post(
  "/orders/:id/complete",
  asyncHandler(async (req, res) => {
    const pool = await getPool();
    const order = await adminOrder(req.params.id);
    if (order.status !== "paid") {
      throw new ApiError(409, "ORDER_STATUS_INVALID", "只有待使用订单可以核销");
    }
    const provided = String(req.body.verifyCode || "").trim();
    if (!provided || provided !== verificationCode(order)) {
      throw new ApiError(400, "VERIFY_CODE_INVALID", "核销码不正确");
    }
    const [result] = await pool.query(
      "UPDATE orders SET status = 'completed' WHERE id = ? AND status = 'paid'",
      [order.id]
    );
    if (!result.affectedRows) throw new ApiError(409, "ORDER_STATUS_INVALID", "只有待使用订单可以核销");
    ok(res, normalizeOrder(await adminOrder(req.params.id)));
  })
);

router.post(
  "/orders/:id/cancel",
  asyncHandler(async (req, res) => {
    const pool = await getPool();
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const order = await adminOrder(req.params.id, connection);
      if (!["pending", "paid"].includes(order.status)) {
        throw new ApiError(409, "ORDER_STATUS_INVALID", "当前订单无法取消");
      }
      await releaseOrderSlots(connection, order.id);
      await restoreOrderBeverages(connection, order.id);
      await connection.query(
        `UPDATE orders SET status = ? WHERE id = ?`,
        [order.status === "paid" ? "refunded" : "cancelled", order.id]
      );
      const updated = await adminOrder(order.id, connection);
      await connection.commit();
      ok(res, normalizeOrder(updated));
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  })
);

router.post(
  "/refunds/:orderId/approve",
  asyncHandler(async (req, res) => {
    const pool = await getPool();
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const order = await adminOrder(req.params.orderId, connection);
      if (order.status !== "refunding") {
        throw new ApiError(409, "ORDER_STATUS_INVALID", "订单不在退款处理中");
      }
      await releaseOrderSlots(connection, order.id);
      await restoreOrderBeverages(connection, order.id);
      await connection.query("UPDATE orders SET status = 'refunded' WHERE id = ?", [order.id]);
      await connection.query(
        `UPDATE refunds SET status = 'approved', reviewed_by = ?, reviewed_at = NOW()
         WHERE order_id = ? AND status = 'pending'`,
        [req.admin.sub, order.id]
      );
      const updated = await adminOrder(order.id, connection);
      await connection.commit();
      ok(res, normalizeOrder(updated));
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  })
);

router.post(
  "/refunds/:orderId/reject",
  asyncHandler(async (req, res) => {
    const pool = await getPool();
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const order = await adminOrder(req.params.orderId, connection);
      if (order.status !== "refunding") {
        throw new ApiError(409, "ORDER_STATUS_INVALID", "订单不在退款处理中");
      }
      await connection.query("UPDATE orders SET status = 'paid' WHERE id = ?", [order.id]);
      await connection.query(
        `UPDATE refunds SET status = 'rejected', reviewed_by = ?, reviewed_at = NOW()
         WHERE order_id = ? AND status = 'pending'`,
        [req.admin.sub, order.id]
      );
      const updated = await adminOrder(order.id, connection);
      await connection.commit();
      ok(res, normalizeOrder(updated));
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  })
);

router.get(
  "/schedule",
  asyncHandler(async (req, res) => {
    const date = String(req.query.date || localDateKey());
    await ensureInventory(16);
    const pool = await getPool();
    const [pitches] = await pool.query("SELECT * FROM pitches ORDER BY sort_order");
    const [slots] = await pool.query(
      "SELECT * FROM slot_inventory WHERE booking_date = ? ORDER BY pitch_id, start_time",
      [date]
    );
    const [occupiedRows] = await pool.query(
      `SELECT os.slot_id,
        SUM(CASE WHEN o.mode = 'full' THEN 2 ELSE 1 END) AS units
       FROM order_slots os
       JOIN orders o ON o.id = os.order_id
       JOIN slot_inventory s ON s.id = os.slot_id
       WHERE s.booking_date = ?
         AND o.status IN ('pending','paid','refunding','completed')
       GROUP BY os.slot_id`,
      [date]
    );
    const occupancy = new Map(
      occupiedRows.map((row) => [Number(row.slot_id), Number(row.units || 0)])
    );
    ok(res, {
      date,
      pitches: pitches.map((pitch) => ({
        id: pitch.id,
        name: pitch.name,
        shortName: pitch.short_name,
        type: pitch.type,
        status: pitch.status,
      })),
      slots: slots.map((slot) => {
        const units = occupancy.get(Number(slot.id)) || 0;
        const status =
          slot.status === "closed"
            ? "closed"
            : units >= 2
              ? "booked"
              : units === 1
                ? "held"
                : "available";
        return {
          id: Number(slot.id),
          pitchId: slot.pitch_id,
          startTime: slot.start_time,
          price: Number(slot.full_price || slot.price),
          halfPrice: Number(slot.half_price || 0),
          fullPrice: Number(slot.full_price || slot.price),
          status,
          orderId: slot.order_id,
          note: slot.note || "",
        };
      }),
    });
  })
);

router.post(
  "/slots/toggle",
  asyncHandler(async (req, res) => {
    const pitchId = String(req.body.pitchId || "");
    const bookingDate = String(req.body.date || "");
    const startTime = String(req.body.startTime || "");
    const pool = await getPool();
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.query(
        `SELECT * FROM slot_inventory
         WHERE booking_date = ? AND pitch_id = ? AND start_time = ? FOR UPDATE`,
        [bookingDate, pitchId, startTime]
      );
      if (!rows.length) throw new ApiError(404, "SLOT_NOT_FOUND", "排期不存在");
      const slot = rows[0];
      const [occupiedRows] = await connection.query(
        `SELECT COALESCE(SUM(CASE WHEN o.mode = 'full' THEN 2 ELSE 1 END), 0) AS units
         FROM order_slots os
         JOIN orders o ON o.id = os.order_id
         WHERE os.slot_id = ?
           AND o.status IN ('pending','paid','refunding','completed')`,
        [slot.id]
      );
      if (Number(occupiedRows[0]?.units || 0) > 0) {
        throw new ApiError(409, "SLOT_IN_USE", "已预订或待支付时段不能直接关闭");
      }
      const nextStatus = slot.status === "closed" ? "available" : "closed";
      await connection.query(
        "UPDATE slot_inventory SET status = ?, note = ?, version = version + 1 WHERE id = ?",
        [nextStatus, nextStatus === "closed" ? "后台关闭" : null, slot.id]
      );
      await connection.commit();
      ok(res, { ...slot, status: nextStatus });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  })
);

router.get(
  "/pitches",
  asyncHandler(async (_req, res) => {
    const pool = await getPool();
    const [rows] = await pool.query("SELECT * FROM pitches ORDER BY sort_order");
    ok(
      res,
      rows.map((pitch) => ({
        id: pitch.id,
        name: pitch.name,
        shortName: pitch.short_name,
        type: pitch.type,
        surface: pitch.surface,
        basePrice: Number(pitch.base_price),
        capacity: pitch.capacity,
        area: pitch.area,
        feature: pitch.feature,
        status: pitch.status,
      }))
    );
  })
);

router.patch(
  "/pitches/:id",
  asyncHandler(async (req, res) => {
    const name = String(req.body.name || "").trim();
    const type = String(req.body.type || "").trim();
    const surface = String(req.body.surface || "").trim();
    const area = String(req.body.area || "").trim();
    const feature = String(req.body.feature || "").trim();
    const basePrice = Number(req.body.basePrice);
    const capacity = Number(req.body.capacity);
    const status = String(req.body.status || "");
    if (
      !name ||
      (type && !["5人制", "7人制", "11人制"].includes(type)) ||
      !surface ||
      !area
    ) {
      throw new ApiError(400, "VALIDATION_ERROR", "场地信息不完整");
    }
    if (!Number.isFinite(basePrice) || basePrice < 0 || !Number.isFinite(capacity) || capacity < 2) {
      throw new ApiError(400, "VALIDATION_ERROR", "价格或人数不合法");
    }
    if (!["active", "maintenance"].includes(status)) {
      throw new ApiError(400, "VALIDATION_ERROR", "场地状态不合法");
    }
    const pool = await getPool();
    const [result] = await pool.query(
      `UPDATE pitches SET name = ?, type = ?, surface = ?, base_price = ?,
        capacity = ?, area = ?, feature = ?, status = ? WHERE id = ?`,
      [name, type || null, surface, basePrice, capacity, area, feature, status, req.params.id]
    );
    if (!result.affectedRows) throw new ApiError(404, "PITCH_NOT_FOUND", "场地不存在");
    await pool.query(
      `UPDATE slot_inventory
       SET price = ? + IF(CAST(SUBSTRING(start_time,1,2) AS UNSIGNED) >= 18, 100, 0)
         + IF(DAYOFWEEK(booking_date) IN (1,7), 40, 0)
       WHERE pitch_id = ? AND booking_date >= CURDATE() AND status = 'available'`,
      [basePrice, req.params.id]
    );
    const [rows] = await pool.query("SELECT * FROM pitches WHERE id = ?", [req.params.id]);
    ok(res, rows[0]);
  })
);

function beveragePayload(body, current = {}) {
  const name = String(body.name ?? current.name ?? "").trim();
  const category = String(body.category ?? current.category ?? "").trim();
  const mark = String(body.mark ?? current.mark ?? name.slice(0, 1)).trim().slice(0, 1);
  const bottlePrice = Number(body.bottlePrice ?? current.bottle_price ?? 0);
  const boxPrice = Number(body.boxPrice ?? current.box_price ?? 0);
  const unitsPerBox = Math.floor(Number(body.unitsPerBox ?? current.units_per_box ?? 1));
  const stock = Math.floor(Number(body.stock ?? current.stock ?? 0));
  const image = String(body.image ?? current.image ?? "").trim();
  if (!name || !category) {
    throw new ApiError(400, "VALIDATION_ERROR", "饮品名称和分类不能为空");
  }
  if (bottlePrice < 0 || boxPrice < 0 || unitsPerBox < 1 || stock < 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "饮品价格、箱规或库存不合法");
  }
  return { name, category, mark, bottlePrice, boxPrice, unitsPerBox, stock, image };
}

router.get(
  "/beverages",
  asyncHandler(async (_req, res) => {
    const pool = await getPool();
    const [rows] = await pool.query("SELECT * FROM beverages ORDER BY pinned DESC, sort_order");
    ok(
      res,
      rows.map((row) => ({
        id: row.id,
        name: row.name,
        category: row.category,
        mark: row.mark,
        bottlePrice: Number(row.bottle_price),
        boxPrice: Number(row.box_price),
        unitsPerBox: Number(row.units_per_box),
        stock: Number(row.stock),
        image: row.image || "",
        active: Boolean(row.active),
        pinned: Boolean(row.pinned),
      }))
    );
  })
);

router.post(
  "/beverages",
  asyncHandler(async (req, res) => {
    const payload = beveragePayload(req.body);
    const pool = await getPool();
    const id = `BEV-${uuid().replaceAll("-", "").slice(0, 10).toUpperCase()}`;
    const [sortRows] = await pool.query(
      "SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM beverages"
    );
    await pool.query(
      `INSERT INTO beverages
        (id, name, category, mark, bottle_price, box_price, units_per_box, stock,
         image, active, pinned, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?)`,
      [
        id,
        payload.name,
        payload.category,
        payload.mark,
        payload.bottlePrice,
        payload.boxPrice,
        payload.unitsPerBox,
        payload.stock,
        payload.image || null,
        Number(sortRows[0].max_order || 0) + 1,
      ]
    );
    const [rows] = await pool.query("SELECT * FROM beverages WHERE id = ?", [id]);
    ok(res, rows[0], 201);
  })
);

router.patch(
  "/beverages/:id",
  asyncHandler(async (req, res) => {
    const pool = await getPool();
    const [existingRows] = await pool.query("SELECT * FROM beverages WHERE id = ?", [
      req.params.id,
    ]);
    if (!existingRows.length) throw new ApiError(404, "BEVERAGE_NOT_FOUND", "饮品不存在");
    const payload = beveragePayload(req.body, existingRows[0]);
    await pool.query(
      `UPDATE beverages
       SET name = ?, category = ?, mark = ?, bottle_price = ?, box_price = ?,
         units_per_box = ?, stock = ?, image = ?
       WHERE id = ?`,
      [
        payload.name,
        payload.category,
        payload.mark,
        payload.bottlePrice,
        payload.boxPrice,
        payload.unitsPerBox,
        payload.stock,
        payload.image || null,
        req.params.id,
      ]
    );
    const [rows] = await pool.query("SELECT * FROM beverages WHERE id = ?", [req.params.id]);
    ok(res, rows[0]);
  })
);

router.post(
  "/beverages/:id/toggle-active",
  asyncHandler(async (req, res) => {
    const pool = await getPool();
    const [rows] = await pool.query("SELECT * FROM beverages WHERE id = ?", [req.params.id]);
    if (!rows.length) throw new ApiError(404, "BEVERAGE_NOT_FOUND", "饮品不存在");
    const active = !Boolean(rows[0].active);
    await pool.query(
      "UPDATE beverages SET active = ?, pinned = CASE WHEN ? = 0 THEN 0 ELSE pinned END WHERE id = ?",
      [active ? 1 : 0, active ? 1 : 0, req.params.id]
    );
    ok(res, { id: req.params.id, active });
  })
);

router.post(
  "/beverages/:id/toggle-pin",
  asyncHandler(async (req, res) => {
    const pool = await getPool();
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.query(
        "SELECT * FROM beverages WHERE id = ? FOR UPDATE",
        [req.params.id]
      );
      if (!rows.length) throw new ApiError(404, "BEVERAGE_NOT_FOUND", "饮品不存在");
      const beverage = rows[0];
      if (!beverage.active) {
        throw new ApiError(409, "BEVERAGE_INACTIVE", "请先上架饮品后再置顶");
      }
      const [settingRows] = await connection.query(
        "SELECT value_json FROM settings WHERE setting_key = 'booking_rules' FOR UPDATE"
      );
      const raw = settingRows[0]?.value_json || {};
      const rules = typeof raw === "string" ? JSON.parse(raw) : raw;
      const limit = Math.max(Number(rules.maxPinnedBeverages || 3), 1);
      const [pinnedRows] = await connection.query(
        "SELECT COUNT(*) AS total FROM beverages WHERE active = 1 AND pinned = 1"
      );
      if (!beverage.pinned && Number(pinnedRows[0].total) >= limit) {
        throw new ApiError(409, "PIN_LIMIT_REACHED", `最多只能置顶 ${limit} 种饮品`);
      }
      const pinned = !Boolean(beverage.pinned);
      await connection.query("UPDATE beverages SET pinned = ? WHERE id = ?", [
        pinned ? 1 : 0,
        beverage.id,
      ]);
      await connection.commit();
      ok(res, { id: beverage.id, pinned });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  })
);

router.get(
  "/venue",
  asyncHandler(async (_req, res) => {
    const pool = await getPool();
    const [rows] = await pool.query("SELECT * FROM venues WHERE id = 1");
    const venue = rows[0];
    ok(res, {
      ...venue,
      openTime: venue.open_time,
      closeTime: venue.close_time,
      tags: typeof venue.tags_json === "string" ? JSON.parse(venue.tags_json) : venue.tags_json,
    });
  })
);

router.patch(
  "/venue",
  asyncHandler(async (req, res) => {
    const fields = {
      name: String(req.body.name || "").trim(),
      slogan: String(req.body.slogan || "").trim(),
      address: String(req.body.address || "").trim(),
      phone: String(req.body.phone || "").trim(),
      openTime: String(req.body.openTime || "").trim(),
      closeTime: String(req.body.closeTime || "").trim(),
      description: String(req.body.description || "").trim(),
    };
    if (Object.values(fields).some((value) => !value)) {
      throw new ApiError(400, "VALIDATION_ERROR", "场馆信息不完整");
    }
    const pool = await getPool();
    await pool.query(
      `UPDATE venues SET name = ?, slogan = ?, address = ?, phone = ?,
       open_time = ?, close_time = ?, description = ? WHERE id = 1`,
      [
        fields.name,
        fields.slogan,
        fields.address,
        fields.phone,
        fields.openTime,
        fields.closeTime,
        fields.description,
      ]
    );
    ok(res, fields);
  })
);

router.get(
  "/users",
  asyncHandler(async (req, res) => {
    const search = optionalString(req.query.search, 80);
    const pool = await getPool();
    const params = [];
    let where = "";
    if (search) {
      where = "WHERE u.nickname LIKE ? OR u.phone LIKE ? OR u.openid LIKE ?";
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    const [rows] = await pool.query(
      `SELECT u.id, u.nickname, u.phone, u.created_at, COUNT(o.id) AS order_count,
        COALESCE(SUM(CASE WHEN o.status IN ('paid','refunding','completed') THEN o.amount ELSE 0 END),0) AS spend
       FROM users u LEFT JOIN orders o ON o.user_id = u.id
       ${where}
       GROUP BY u.id ORDER BY u.created_at DESC LIMIT 100`,
      params
    );
    ok(
      res,
      rows.map((user) => ({
        id: user.id,
        nickname: user.nickname,
        phone: user.phone || "",
        joinedAt: user.created_at,
        orderCount: Number(user.order_count || 0),
        spend: Number(user.spend || 0),
      }))
    );
  })
);

router.get(
  "/settings",
  asyncHandler(async (_req, res) => {
    const pool = await getPool();
    const [rows] = await pool.query(
      "SELECT value_json FROM settings WHERE setting_key = 'booking_rules'"
    );
    const raw = rows[0]?.value_json || {};
    ok(res, typeof raw === "string" ? JSON.parse(raw) : raw);
  })
);

router.patch(
  "/settings",
  asyncHandler(async (req, res) => {
    const value = {
      minDuration: Math.max(Number(req.body.minDuration || 1), 1),
      maxDuration: Math.max(Number(req.body.maxDuration || 3), 1),
      refundHours: Math.max(Number(req.body.refundHours || 12), 0),
      autoCancelMinutes: Math.max(Number(req.body.autoCancelMinutes || 15), 1),
      allowMultipleHours: Boolean(req.body.allowMultipleHours),
      maxPinnedBeverages: Math.max(Number(req.body.maxPinnedBeverages || 3), 1),
      announcement: String(req.body.announcement || "").trim(),
      servicePhone: String(req.body.servicePhone || "").trim(),
    };
    if (value.minDuration > value.maxDuration || value.maxDuration > 6) {
      throw new ApiError(400, "VALIDATION_ERROR", "预约时长规则不合法");
    }
    const pool = await getPool();
    await pool.query(
      `INSERT INTO settings (setting_key, value_json) VALUES ('booking_rules', ?)
       ON DUPLICATE KEY UPDATE value_json = VALUES(value_json)`,
      [JSON.stringify(value)]
    );
    const [pinnedRows] = await pool.query(
      "SELECT id FROM beverages WHERE active = 1 AND pinned = 1 ORDER BY sort_order, id"
    );
    for (const row of pinnedRows.slice(value.maxPinnedBeverages)) {
      await pool.query("UPDATE beverages SET pinned = 0 WHERE id = ?", [row.id]);
    }
    ok(res, value);
  })
);

module.exports = router;
