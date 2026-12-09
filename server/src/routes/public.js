const express = require("express");
const { getPool, ensureInventory } = require("../db");
const {
  ApiError,
  asyncHandler,
  ok,
  addDays,
  localDateKey,
  isPastDate,
} = require("../lib");

const router = express.Router();

router.get(
  "/health",
  asyncHandler(async (_req, res) => {
    const pool = await getPool();
    await pool.query("SELECT 1");
    ok(res, {
      status: "healthy",
      service: process.env.WX_CLOUD_SERVICE_NAME || "sideline-booking-api",
      time: new Date().toISOString(),
    });
  })
);

router.get(
  "/venue",
  asyncHandler(async (_req, res) => {
    const pool = await getPool();
    const [rows] = await pool.query("SELECT * FROM venues WHERE id = 1");
    if (!rows.length) throw new ApiError(404, "VENUE_NOT_FOUND", "场馆信息不存在");
    const venue = rows[0];
    ok(res, {
      id: venue.id,
      name: venue.name,
      slogan: venue.slogan,
      address: venue.address,
      phone: venue.phone,
      openTime: venue.open_time,
      closeTime: venue.close_time,
      rating: Number(venue.rating),
      reviewCount: venue.review_count,
      description: venue.description,
      tags: typeof venue.tags_json === "string" ? JSON.parse(venue.tags_json) : venue.tags_json,
    });
  })
);

router.get(
  "/dates",
  asyncHandler(async (req, res) => {
    const pool = await getPool();
    const count = Math.min(Math.max(Number(req.query.days || 7), 1), 14);
    await ensureInventory(count + 2);
    const result = [];
    for (let index = 0; index < count; index += 1) {
      const date = localDateKey(addDays(new Date(), index));
      const [rows] = await pool.query(
        `SELECT COUNT(*) AS total,
          SUM(CASE WHEN s.status = 'available' THEN 1 ELSE 0 END) AS available
         FROM slot_inventory s
         JOIN pitches p ON p.id = s.pitch_id
         WHERE s.booking_date = ? AND p.status = 'active'`,
        [date]
      );
      result.push({
        date,
        available: Number(rows[0]?.available || 0),
        total: Number(rows[0]?.total || 0),
      });
    }
    ok(res, result);
  })
);

router.get(
  "/pitches",
  asyncHandler(async (req, res) => {
    const date = String(req.query.date || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isPastDate(date)) {
      throw new ApiError(400, "INVALID_DATE", "请选择有效日期");
    }
    await ensureInventory(16);
    const pool = await getPool();
    const params = [date];
    let where = "p.status = 'active'";
    if (req.query.type && req.query.type !== "全部") {
      where += " AND p.type = ?";
      params.push(String(req.query.type));
    }
    const [rows] = await pool.query(
      `SELECT p.*,
        SUM(CASE WHEN s.status = 'available' THEN 1 ELSE 0 END) AS available_count,
        MIN(CASE WHEN s.status = 'available' THEN s.price END) AS min_price
       FROM pitches p
       LEFT JOIN slot_inventory s ON s.pitch_id = p.id AND s.booking_date = ?
       WHERE ${where}
       GROUP BY p.id
       ORDER BY p.sort_order`,
      params
    );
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
        zone: pitch.zone || "",
        sourceLabel: pitch.source_label || "",
        orientation: pitch.orientation || "horizontal",
        availableCount: Number(pitch.available_count || 0),
        minPrice: pitch.min_price == null ? null : Number(pitch.min_price),
      }))
    );
  })
);

router.get(
  "/slots",
  asyncHandler(async (req, res) => {
    const date = String(req.query.date || "");
    const pitchId = String(req.query.pitchId || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isPastDate(date)) {
      throw new ApiError(400, "INVALID_DATE", "请选择有效日期");
    }
    if (!pitchId) throw new ApiError(400, "PITCH_REQUIRED", "请选择场地");
    await ensureInventory(16);
    const pool = await getPool();
    const [rows] = await pool.query(
      `SELECT start_time, price, status, note
       FROM slot_inventory WHERE booking_date = ? AND pitch_id = ?
       ORDER BY start_time`,
      [date, pitchId]
    );
    ok(res, rows.map((slot) => ({
      startTime: slot.start_time,
      price: Number(slot.price),
      status: slot.status,
      note: slot.note || "",
    })));
  })
);

router.get(
  "/settings",
  asyncHandler(async (_req, res) => {
    const pool = await getPool();
    const [rows] = await pool.query(
      "SELECT value_json FROM settings WHERE setting_key = 'booking_rules'"
    );
    const value = rows[0]?.value_json || {};
    const rules = typeof value === "string" ? JSON.parse(value) : value;
    ok(res, {
      minDuration: Number(rules.minDuration || 1),
      maxDuration: Number(rules.maxDuration || 3),
      refundHours: Number(rules.refundHours || 12),
      autoCancelMinutes: Number(rules.autoCancelMinutes || 15),
      allowMultipleHours: Boolean(rules.allowMultipleHours),
      maxPinnedBeverages: Number(rules.maxPinnedBeverages || 3),
      announcement: rules.announcement || "",
      servicePhone: rules.servicePhone || "",
    });
  })
);

router.get(
  "/beverages",
  asyncHandler(async (_req, res) => {
    const pool = await getPool();
    const [settingRows] = await pool.query(
      "SELECT value_json FROM settings WHERE setting_key = 'booking_rules'"
    );
    const raw = settingRows[0]?.value_json || {};
    const rules = typeof raw === "string" ? JSON.parse(raw) : raw;
    const limit = Math.max(Number(rules.maxPinnedBeverages || 3), 1);
    const [rows] = await pool.query(
      `SELECT * FROM beverages
       WHERE active = 1 AND pinned = 1
       ORDER BY sort_order, name LIMIT ?`,
      [limit]
    );
    ok(
      res,
      rows.map((beverage) => ({
        id: beverage.id,
        name: beverage.name,
        category: beverage.category,
        mark: beverage.mark,
        bottlePrice: Number(beverage.bottle_price),
        boxPrice: Number(beverage.box_price),
        unitsPerBox: Number(beverage.units_per_box),
        stock: Number(beverage.stock),
      }))
    );
  })
);

module.exports = router;
