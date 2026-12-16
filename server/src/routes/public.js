const express = require("express");
const { getPool, ensureInventory } = require("../db");
const { sessionsForDate } = require("../booking");
const {
  ApiError,
  asyncHandler,
  ok,
  normalizeTeams,
  isPastDate,
} = require("../lib");

const router = express.Router();

async function getRules(db) {
  const [rows] = await db.query(
    "SELECT value_json FROM settings WHERE setting_key = 'booking_rules'"
  );
  const raw = rows[0]?.value_json || {};
  return typeof raw === "string" ? JSON.parse(raw) : raw;
}

async function buildBookingBoard(db, date) {
  const rules = await getRules(db);
  const minutes = Math.max(Number(rules.autoCancelMinutes || 15), 1);
  const [pitches] = await db.query(
    "SELECT * FROM pitches WHERE status = 'active' ORDER BY sort_order"
  );
  const sessions = sessionsForDate(date);
  const starts = sessions.map((session) => session.start);
  const placeholders = starts.map(() => "?").join(",");
  const [slotRows] = await db.query(
    `SELECT * FROM slot_inventory
     WHERE booking_date = ? AND start_time IN (${placeholders})`,
    [date, ...starts]
  );
  const slots = new Map(
    slotRows.map((slot) => [`${slot.pitch_id}|${slot.start_time}`, slot])
  );

  const [orderRows] = await db.query(
    `SELECT os.slot_id, o.id AS order_id, o.mode, o.teams_json, o.team_name,
            o.customer_name, o.customer_phone
     FROM order_slots os
     JOIN orders o ON o.id = os.order_id
     JOIN slot_inventory s ON s.id = os.slot_id
     WHERE s.booking_date = ?
       AND o.status IN ('pending','paid','refunding','completed')
       AND (o.status <> 'pending' OR o.created_at >= DATE_SUB(NOW(), INTERVAL ? MINUTE))
     ORDER BY o.created_at, o.id`,
    [date, minutes]
  );
  const occupancy = new Map();
  for (const row of orderRows) {
    const teams = normalizeTeams(row);
    const current = occupancy.get(row.slot_id) || { units: 0, teams: [] };
    if (row.mode === "full") {
      current.units += 2;
      teams.slice(0, 2).forEach((team) => current.teams.push(team));
    } else {
      current.units += 1;
      if (teams[0]) current.teams.push(teams[0]);
    }
    occupancy.set(row.slot_id, current);
  }

  return {
    date,
    sessions: sessions.map((session) => {
      const boardPitches = pitches.map((pitch, index) => {
        const slot = slots.get(`${pitch.id}|${session.start}`);
        const used = slot ? occupancy.get(slot.id) || { units: 0, teams: [] } : null;
        const occupiedUnits = Math.min(Number(used?.units || 0), 2);
        let status = "open";
        if (!slot || slot.status === "closed") status = "closed";
        else if (occupiedUnits >= 2) status = "full";
        else if (occupiedUnits === 1) status = "join";
        return {
          id: pitch.id,
          name: pitch.name,
          shortName: pitch.short_name,
          courtNumber: index + 1,
          type: pitch.type || "7人制",
          surface: pitch.surface,
          capacity: Number(pitch.capacity),
          area: pitch.area || "50m × 30m",
          feature: pitch.feature,
          zone: pitch.zone || "",
          sourceLabel: pitch.source_label || "",
          orientation: pitch.orientation || "horizontal",
          slotId: slot ? Number(slot.id) : null,
          status,
          occupiedUnits,
          bookings: (used?.teams || []).map((team) => ({
            teamName: team.name,
            teamLevel: team.level,
            jerseyColor: team.jerseyColor,
          })),
          halfPrice: session.halfPrice,
          fullPrice: session.fullPrice,
        };
      });
      return {
        ...session,
        startTime: session.start,
        endTime: session.end,
        openCount: boardPitches.filter((pitch) => pitch.status === "open").length,
        joinCount: boardPitches.filter((pitch) => pitch.status === "join").length,
        pitches: boardPitches,
      };
    }),
  };
}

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
      navigationAddress: venue.navigation_address || venue.address,
      latitude: Number(venue.latitude || 19.9805601),
      longitude: Number(venue.longitude || 110.395066),
      phone: venue.phone,
      openTime: venue.open_time,
      closeTime: venue.close_time,
      rating: Number(venue.rating),
      reviewCount: venue.review_count,
      description: venue.description,
      tags:
        typeof venue.tags_json === "string"
          ? JSON.parse(venue.tags_json)
          : venue.tags_json,
    });
  })
);

router.get(
  "/dates",
  asyncHandler(async (req, res) => {
    const pool = await getPool();
    const { dateKey, addDays } = require("../db");
    const count = Math.min(Math.max(Number(req.query.days || 7), 1), 14);
    await ensureInventory(count + 2);
    const result = [];
    for (let index = 0; index < count; index += 1) {
      const date = dateKey(addDays(new Date(), index));
      const board = await buildBookingBoard(pool, date);
      const available = board.sessions.reduce(
        (sum, session) => sum + session.openCount + session.joinCount,
        0
      );
      const total = board.sessions.reduce(
        (sum, session) => sum + session.pitches.length,
        0
      );
      result.push({ date, available, total });
    }
    ok(res, result);
  })
);

router.get(
  "/booking-board",
  asyncHandler(async (req, res) => {
    const date = String(req.query.date || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isPastDate(date)) {
      throw new ApiError(400, "INVALID_DATE", "请选择有效日期");
    }
    await ensureInventory(16);
    ok(res, await buildBookingBoard(await getPool(), date));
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
    const board = await buildBookingBoard(pool, date);
    const [rows] = await pool.query(
      "SELECT * FROM pitches WHERE status = 'active' ORDER BY sort_order"
    );
    ok(
      res,
      rows.map((pitch) => {
        const entries = board.sessions
          .map((session) => session.pitches.find((item) => item.id === pitch.id))
          .filter(Boolean);
        return {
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
          availableCount: entries.filter((item) =>
            ["open", "join"].includes(item.status)
          ).length,
          minPrice: Math.min(...entries.map((item) => item.halfPrice)),
        };
      })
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
    const board = await buildBookingBoard(await getPool(), date);
    const statusMap = { open: "available", join: "partial", full: "booked", closed: "closed" };
    const rows = board.sessions
      .map((session) => {
        const pitch = session.pitches.find((item) => item.id === pitchId);
        if (!pitch) return null;
        return {
          startTime: session.start,
          endTime: session.end,
          price: session.fullPrice,
          halfPrice: session.halfPrice,
          fullPrice: session.fullPrice,
          status: statusMap[pitch.status],
          occupiedUnits: pitch.occupiedUnits,
          bookings: pitch.bookings,
        };
      })
      .filter(Boolean);
    ok(res, rows);
  })
);

router.get(
  "/settings",
  asyncHandler(async (_req, res) => {
    const rules = await getRules(await getPool());
    ok(res, {
      minDuration: Number(rules.minDuration || 1),
      maxDuration: Number(rules.maxDuration || 1),
      refundHours: Number(rules.refundHours || 12),
      autoCancelMinutes: Number(rules.autoCancelMinutes || 15),
      allowMultipleHours: Boolean(rules.allowMultipleHours),
      maxPinnedBeverages: Number(rules.maxPinnedBeverages || 1),
      announcement: rules.announcement || "",
      servicePhone: rules.servicePhone || "",
    });
  })
);

router.get(
  "/beverages",
  asyncHandler(async (_req, res) => {
    const pool = await getPool();
    const rules = await getRules(pool);
    const limit = Math.max(Number(rules.maxPinnedBeverages || 1), 1);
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
        image: beverage.image || "",
      }))
    );
  })
);

module.exports = router;
