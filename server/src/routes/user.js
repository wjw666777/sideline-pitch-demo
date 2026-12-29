const express = require("express");
const { getPool, ensureInventory, HOURS } = require("../db");
const {
  ApiError,
  asyncHandler,
  ok,
  uuid,
  orderNo,
  requireString,
  requirePhone,
  optionalString,
  normalizeTimeList,
  endTimeFor,
  isPastDate,
  normalizeOrder,
} = require("../lib");
const { normalizeMode, normalizeTeams, normalizeBookingTime } = require("../booking");
const { requireUser, signUserToken, findOrCreateUser } = require("../auth");

const router = express.Router();

// 用 wx.login 的 code 调微信 jscode2session 换 openid，并签发用户 JWT。
async function exchangeWechatCode(code) {
  const appid = process.env.WX_APPID || process.env.MP_APPID;
  const secret = process.env.WX_APPSECRET || process.env.MP_APPSECRET;
  if (!appid || !secret) {
    throw new ApiError(503, "WX_LOGIN_NOT_CONFIGURED", "服务端未配置微信登录（WX_APPID / WX_APPSECRET）");
  }
  const url = `https://api.weixin.qq.com/sns/jscode2session?appid=${encodeURIComponent(
    appid
  )}&secret=${encodeURIComponent(secret)}&js_code=${encodeURIComponent(
    code
  )}&grant_type=authorization_code`;
  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  } catch (error) {
    throw new ApiError(502, "WX_LOGIN_FAILED", "微信登录服务暂不可用，请稍后重试");
  }
  let data;
  try {
    data = await response.json();
  } catch (error) {
    data = {};
  }
  if (!data.openid) {
    console.warn("wx-login failed:", data.errcode, data.errmsg || "");
    const detail = [data.errcode, data.errmsg].filter(Boolean).join(" ");
    throw new ApiError(
      401,
      "WX_LOGIN_FAILED",
      detail ? `微信登录失败：${detail}` : "微信登录失败，请重试"
    );
  }
  return data;
}

router.post(
  "/auth/wx-login",
  asyncHandler(async (req, res) => {
    const code = String(req.body.code || "").trim();
    if (!code) throw new ApiError(400, "VALIDATION_ERROR", "缺少微信登录 code");
    const session = await exchangeWechatCode(code);
    const user = await findOrCreateUser({
      openid: session.openid,
      unionid: session.unionid || null,
      nickname: "微信球友",
    });
    ok(res, {
      token: signUserToken(user),
      user: { id: user.id, nickname: user.nickname, phone: user.phone || "" },
    });
  })
);

router.use(requireUser);

async function getRules(connection) {
  const [rows] = await connection.query(
    "SELECT value_json FROM settings WHERE setting_key = 'booking_rules'"
  );
  const raw = rows[0]?.value_json || {};
  return typeof raw === "string" ? JSON.parse(raw) : raw;
}

async function normalizeBeverageSelections(connection, selections = []) {
  const merged = new Map();
  for (const line of selections) {
    const quantity = Math.floor(Number(line.quantity || 0));
    if (!line.beverageId || quantity <= 0) continue;
    if (line.unit !== "box") {
      throw new ApiError(400, "BEVERAGE_UNIT_INVALID", "饮品仅支持整箱购买");
    }
    const key = `${line.beverageId}:${line.unit}`;
    merged.set(key, (merged.get(key) || 0) + quantity);
  }
  if (!merged.size) return { lines: [], amount: 0 };

  const ids = [...new Set([...merged.keys()].map((key) => key.split(":")[0]))];
  const placeholders = ids.map(() => "?").join(",");
  const [rows] = await connection.query(
    `SELECT * FROM beverages WHERE id IN (${placeholders}) FOR UPDATE`,
    ids
  );
  const beverages = new Map(rows.map((row) => [row.id, row]));
  const requestedByBeverage = new Map();
  const lines = [];

  for (const [key, quantity] of merged.entries()) {
    const [beverageId, unit] = key.split(":");
    const beverage = beverages.get(beverageId);
    if (!beverage || !beverage.active || !beverage.pinned) {
      throw new ApiError(409, "BEVERAGE_UNAVAILABLE", "所选饮品已下架，请重新选择");
    }
    const bottleCount = quantity * Number(beverage.units_per_box);
    const totalRequested = (requestedByBeverage.get(beverageId) || 0) + bottleCount;
    if (totalRequested > Number(beverage.stock)) {
      throw new ApiError(409, "BEVERAGE_STOCK_INSUFFICIENT", `${beverage.name}库存不足`);
    }
    requestedByBeverage.set(beverageId, totalRequested);
    const unitPrice = Number(beverage.box_price);
    lines.push({
      beverageId,
      beverageName: beverage.name,
      unit,
      unitLabel: `箱（${beverage.units_per_box}瓶）`,
      quantity,
      unitPrice,
      bottleCount,
      amount: unitPrice * quantity,
    });
  }
  return {
    lines,
    amount: lines.reduce((sum, line) => sum + line.amount, 0),
  };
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
  if (!rows.length) return rows;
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
  return rows;
}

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

async function expirePendingOrders() {
  const pool = await getPool();
  const rules = await getRules(pool);
  const minutes = Math.max(Number(rules.autoCancelMinutes || 15), 1);
  const [rows] = await pool.query(
    `SELECT id FROM orders
     WHERE status = 'pending' AND created_at < DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
    [minutes]
  );
  for (const row of rows) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await releaseOrderSlots(connection, row.id);
      await restoreOrderBeverages(connection, row.id);
      await connection.query("UPDATE orders SET status = 'cancelled' WHERE id = ? AND status = 'pending'", [
        row.id,
      ]);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
}

async function loadOrder(orderId, userId, connection = null) {
  const db = connection || (await getPool());
  const [rows] = await db.query(
    `SELECT o.*, r.id AS refund_id, r.status AS refund_status, r.reason AS refund_reason
     FROM orders o
     LEFT JOIN refunds r ON r.id = (
       SELECT r2.id FROM refunds r2 WHERE r2.order_id = o.id ORDER BY r2.created_at DESC LIMIT 1
     )
     WHERE o.id = ? AND (? IS NULL OR o.user_id = ?)
     LIMIT 1`,
    [orderId, userId, userId]
  );
  if (!rows.length) throw new ApiError(404, "ORDER_NOT_FOUND", "订单不存在");
  await attachOrderBeverages(db, rows);
  return rows[0];
}

router.get(
  "/me",
  asyncHandler(async (req, res) => {
    const pool = await getPool();
    const [statsRows] = await pool.query(
      `SELECT COUNT(*) AS order_count,
        COALESCE(SUM(CASE WHEN status IN ('paid','refunding','completed') THEN amount ELSE 0 END),0) AS spend
       FROM orders WHERE user_id = ?`,
      [req.user.id]
    );
    ok(res, {
      id: req.user.id,
      nickname: req.user.nickname,
      avatarUrl: req.user.avatar_url || "",
      phone: req.user.phone || "",
      orderCount: Number(statsRows[0].order_count || 0),
      spend: Number(statsRows[0].spend || 0),
    });
  })
);

router.patch(
  "/me",
  asyncHandler(async (req, res) => {
    const nickname = requireString(req.body.nickname, "昵称", 30);
    const phone = req.body.phone ? requirePhone(req.body.phone) : null;
    const pool = await getPool();
    await pool.query("UPDATE users SET nickname = ?, phone = COALESCE(?, phone) WHERE id = ?", [
      nickname,
      phone,
      req.user.id,
    ]);
    ok(res, { nickname, phone: phone || req.user.phone || "" });
  })
);

router.post(
  "/orders",
  asyncHandler(async (req, res) => {
    await expirePendingOrders();
    const date = String(req.body.date || "");
    const pitchId = requireString(req.body.pitchId, "场地", 20);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isPastDate(date)) {
      throw new ApiError(400, "INVALID_DATE", "请选择有效预约日期");
    }
    const session = normalizeBookingTime(req.body.time || req.body.times, date);
    const mode = normalizeMode(req.body.mode);
    const customerName = requireString(req.body.customerName, "联系人", 30);
    const customerPhone = requirePhone(req.body.customerPhone);
    const note = optionalString(req.body.note, 80);
    const teams = normalizeTeams(req.body, mode);

    await ensureInventory(16);
    const pool = await getPool();
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [pitchRows] = await connection.query(
        "SELECT * FROM pitches WHERE id = ? AND status = 'active' FOR UPDATE",
        [pitchId]
      );
      if (!pitchRows.length) throw new ApiError(404, "PITCH_UNAVAILABLE", "场地不存在或暂停营业");
      const [venueRows] = await connection.query("SELECT name FROM venues WHERE id = 1");
      const [slotRows] = await connection.query(
        `SELECT * FROM slot_inventory
         WHERE booking_date = ? AND pitch_id = ? AND start_time = ?
         LIMIT 1 FOR UPDATE`,
        [date, pitchId, session.start]
      );
      const slot = slotRows[0];
      if (!slot) {
        throw new ApiError(409, "SLOT_NOT_FOUND", "该场次不存在，请刷新后重试");
      }
      if (slot.status === "closed") {
        throw new ApiError(409, "SLOT_UNAVAILABLE", "该场次已关闭，请重新选择");
      }
      const [activeOrders] = await connection.query(
        `SELECT o.id, o.mode
         FROM order_slots os
         JOIN orders o ON o.id = os.order_id
         WHERE os.slot_id = ?
           AND o.status IN ('pending','paid','refunding','completed')
         FOR UPDATE`,
        [slot.id]
      );
      const occupiedUnits = activeOrders.reduce(
        (sum, order) => sum + (order.mode === "full" ? 2 : 1),
        0
      );
      const requestedUnits = mode === "full" ? 2 : 1;
      if (occupiedUnits + requestedUnits > 2) {
        throw new ApiError(
          409,
          occupiedUnits === 1 ? "SLOT_ONLY_HALF" : "SLOT_UNAVAILABLE",
          occupiedUnits === 1 ? "该场次只剩半场，请切换后重试" : "该场次已订满，请重新选择"
        );
      }
      const courtAmount =
        mode === "half"
          ? Number(slot.half_price || session.halfPrice)
          : Number(slot.full_price || session.fullPrice);
      const beverageCart = await normalizeBeverageSelections(
        connection,
        req.body.beverages || []
      );
      const amount = courtAmount + beverageCart.amount;
      const id = uuid();
      const number = orderNo();
      await connection.query(
        `INSERT INTO orders
          (id, order_no, user_id, venue_name, pitch_id, pitch_name, booking_date,
           start_time, end_time, duration_hours, mode, teams_json,
           court_amount, beverage_amount, amount,
           status, customer_name,
           customer_phone, team_name, note, source)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 2, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, 'miniprogram')`,
        [
          id,
          number,
          req.user.id,
          venueRows[0]?.name || "边线·足球公园",
          pitchId,
          pitchRows[0].name,
          date,
          session.start,
          session.end,
          mode,
          JSON.stringify(teams),
          courtAmount,
          beverageCart.amount,
          amount,
          customerName,
          customerPhone,
          teams.map((team) => team.name).join(" & "),
          note || null,
        ]
      );
      await connection.query(
        "INSERT INTO order_slots (order_id, slot_id, start_time, price) VALUES (?, ?, ?, ?)",
        [id, slot.id, session.start, courtAmount]
      );
      await connection.query(
        `UPDATE slot_inventory
         SET order_id = COALESCE(order_id, ?), version = version + 1
         WHERE id = ?`,
        [id, slot.id]
      );
      for (const line of beverageCart.lines) {
        await connection.query(
          `INSERT INTO order_beverages
            (order_id, beverage_id, beverage_name, unit, quantity, unit_price, bottle_count, amount)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            line.beverageId,
            line.beverageName,
            line.unit,
            line.quantity,
            line.unitPrice,
            line.bottleCount,
            line.amount,
          ]
        );
        await connection.query(
          "UPDATE beverages SET stock = stock - ? WHERE id = ? AND stock >= ?",
          [line.bottleCount, line.beverageId, line.bottleCount]
        );
      }
      const [orderRows] = await connection.query("SELECT * FROM orders WHERE id = ?", [id]);
      await attachOrderBeverages(connection, orderRows);
      await connection.commit();
      ok(res, normalizeOrder(orderRows[0]), 201);
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  })
);

router.get(
  "/orders",
  asyncHandler(async (req, res) => {
    await expirePendingOrders();
    const pool = await getPool();
    const status = String(req.query.status || "all");
    const params = [req.user.id];
    let where = "o.user_id = ?";
    if (status !== "all") {
      if (status === "closed") where += " AND o.status IN ('cancelled','refunded')";
      else {
        where += " AND o.status = ?";
        params.push(status);
      }
    }
    const [rows] = await pool.query(
      `SELECT o.*, r.id AS refund_id, r.status AS refund_status, r.reason AS refund_reason
       FROM orders o
       LEFT JOIN refunds r ON r.id = (
         SELECT r2.id FROM refunds r2 WHERE r2.order_id = o.id ORDER BY r2.created_at DESC LIMIT 1
       )
       WHERE ${where}
       ORDER BY o.created_at DESC LIMIT 100`,
      params
    );
    await attachOrderBeverages(pool, rows);
    ok(res, rows.map(normalizeOrder));
  })
);

router.get(
  "/orders/:id",
  asyncHandler(async (req, res) => {
    await expirePendingOrders();
    ok(res, normalizeOrder(await loadOrder(req.params.id, req.user.id)));
  })
);

router.post(
  "/orders/:id/pay-mock",
  asyncHandler(async (req, res) => {
    if (process.env.ENABLE_MOCK_PAYMENT !== "true") {
      throw new ApiError(409, "PAYMENT_NOT_CONFIGURED", "微信支付尚未配置");
    }
    const pool = await getPool();
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const order = await loadOrder(req.params.id, req.user.id, connection);
      if (order.status !== "pending") {
        throw new ApiError(409, "ORDER_STATUS_INVALID", "订单当前无法支付");
      }
      await connection.query(
        `UPDATE orders SET status = 'paid', paid_at = NOW(), payment_method = '微信支付（测试）'
         WHERE id = ?`,
        [order.id]
      );
      const updated = await loadOrder(order.id, req.user.id, connection);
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
  "/orders/:id/cancel",
  asyncHandler(async (req, res) => {
    const pool = await getPool();
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const order = await loadOrder(req.params.id, req.user.id, connection);
      if (order.status !== "pending") {
        throw new ApiError(409, "ORDER_STATUS_INVALID", "只有待支付订单可以直接取消");
      }
      await releaseOrderSlots(connection, order.id);
      await restoreOrderBeverages(connection, order.id);
      await connection.query("UPDATE orders SET status = 'cancelled' WHERE id = ?", [order.id]);
      const updated = await loadOrder(order.id, req.user.id, connection);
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
  "/orders/:id/refund",
  asyncHandler(async (req, res) => {
    const reason = optionalString(req.body.reason, 300);
    const pool = await getPool();
    const rules = await getRules(pool);
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const order = await loadOrder(req.params.id, req.user.id, connection);
      if (order.status !== "paid") {
        throw new ApiError(409, "ORDER_STATUS_INVALID", "当前订单不能申请退款");
      }
      const startAt = new Date(`${order.booking_date.replaceAll("-", "/")} ${order.start_time}:00`);
      const hoursUntilStart = (startAt.getTime() - Date.now()) / 3600000;
      if (hoursUntilStart < Number(rules.refundHours || 12)) {
        throw new ApiError(409, "REFUND_WINDOW_CLOSED", `开赛前 ${rules.refundHours} 小时内不能在线申请退款`);
      }
      const refundId = uuid();
      await connection.query(
        `INSERT INTO refunds (id, order_id, user_id, reason, status)
         VALUES (?, ?, ?, ?, 'pending')`,
        [refundId, order.id, req.user.id, reason || null]
      );
      await connection.query("UPDATE orders SET status = 'refunding' WHERE id = ?", [order.id]);
      const updated = await loadOrder(order.id, req.user.id, connection);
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

module.exports = router;
