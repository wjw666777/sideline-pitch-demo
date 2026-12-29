const crypto = require("node:crypto");

class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function ok(res, data, status = 200) {
  return res.status(status).json({ ok: true, data });
}

function fail(res, status, code, message, details) {
  return res.status(status).json({ ok: false, error: { code, message, details } });
}

function uuid() {
  return crypto.randomUUID();
}

function orderNo() {
  const now = new Date();
  const compact = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
    String(now.getHours()).padStart(2, "0"),
    String(now.getMinutes()).padStart(2, "0"),
    String(now.getSeconds()).padStart(2, "0"),
  ].join("");
  return `SID${compact}${String(now.getMilliseconds()).padStart(3, "0")}`;
}

function localDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

function addDays(date, amount) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

function endTimeFor(start, hours) {
  const end = Number(start.slice(0, 2)) * 60 + Number(start.slice(3, 5)) + hours * 60;
  return `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
}

function requireString(value, field, maxLength) {
  const result = String(value || "").trim();
  if (!result) throw new ApiError(400, "VALIDATION_ERROR", `${field}不能为空`);
  if (result.length > maxLength) {
    throw new ApiError(400, "VALIDATION_ERROR", `${field}不能超过 ${maxLength} 个字符`);
  }
  return result;
}

function optionalString(value, maxLength) {
  return String(value || "").trim().slice(0, maxLength);
}

function requirePhone(value) {
  const phone = String(value || "").trim();
  if (!/^1[3-9][0-9]{9}$/.test(phone)) {
    throw new ApiError(400, "VALIDATION_ERROR", "请输入有效的中国大陆手机号");
  }
  return phone;
}

function normalizeTimeList(value) {
  if (!Array.isArray(value)) throw new ApiError(400, "VALIDATION_ERROR", "时段格式不正确");
  const times = [...new Set(value.map((item) => String(item)))].sort();
  if (!times.length) throw new ApiError(400, "VALIDATION_ERROR", "请选择预约时段");
  const indexes = times.map((time) => {
    const hour = Number(time.slice(0, 2));
    if (!/^\d{2}:00$/.test(time) || hour < 8 || hour > 21) {
      throw new ApiError(400, "VALIDATION_ERROR", "包含无效预约时段");
    }
    return hour;
  });
  const continuous = indexes.every(
    (value, index) => index === 0 || value - indexes[index - 1] === 1
  );
  if (!continuous) throw new ApiError(400, "VALIDATION_ERROR", "预约时段必须连续");
  return times;
}

function isPastDate(date) {
  const selected = new Date(`${date.replaceAll("-", "/")} 23:59:59`);
  return selected < new Date();
}

function normalizeTeams(row) {
  let parsed = row.teams_json;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch (error) {
      parsed = null;
    }
  }
  if (Array.isArray(parsed) && parsed.length) {
    return parsed.map((team) => ({
      name: String(team.name || ""),
      level: String(team.level || "中等"),
      jerseyColor: String(team.jerseyColor || "白色"),
      playerCount: Number(team.playerCount || 0),
      contactName: String(team.contactName || ""),
      contactPhone: String(team.contactPhone || ""),
    }));
  }
  const legacyName = String(row.team_name || "").trim();
  if (!legacyName) return [];
  return [
    {
      name: legacyName,
      level: "中等",
      jerseyColor: "白色",
      playerCount: 0,
      contactName: String(row.customer_name || ""),
      contactPhone: String(row.customer_phone || ""),
    },
  ];
}

function normalizeOrder(row) {
  const teams = normalizeTeams(row);
  return {
    id: row.id,
    orderNo: row.order_no,
    userId: row.user_id,
    venueName: row.venue_name,
    pitchId: row.pitch_id,
    pitchName: row.pitch_name,
    date: row.booking_date instanceof Date ? localDateKey(row.booking_date) : String(row.booking_date),
    startTime: row.start_time,
    endTime: row.end_time,
    durationHours: Number(row.duration_hours),
    mode: row.mode === "full" ? "full" : "half",
    teams,
    courtAmount: Number(row.court_amount ?? row.amount ?? 0),
    beverageAmount: Number(row.beverage_amount || 0),
    beverages: row._beverages || [],
    amount: Number(row.amount),
    status: row.status,
    customer: {
      name: row.customer_name,
      phone: row.customer_phone,
      team: teams.map((team) => team.name).join(" & ") || row.team_name || "",
      teamLevel: teams[0]?.level || "",
      jerseyColor: teams[0]?.jerseyColor || "",
    },
    note: row.note || "",
    source: row.source,
    paymentMethod: row.payment_method || "",
    createdAt: row.created_at,
    paidAt: row.paid_at,
    refundId: row.refund_id || null,
    refundStatus: row.refund_status || null,
    refundReason: row.refund_reason || null,
    verifyCode: verificationCode(row),
  };
}

// 入场核销码由订单 ID + 订单号通过 HMAC 派生，无需额外存储，后台核销时用同一算法校验。
function verificationCode(order) {
  const secret = process.env.JWT_SECRET || "sideline-verify-dev";
  const digest = crypto
    .createHmac("sha256", secret)
    .update(`verify:${order.id}:${order.order_no || order.orderNo || ""}`)
    .digest();
  return String((digest.readUInt32BE(0) % 900000) + 100000);
}

module.exports = {
  ApiError,
  asyncHandler,
  ok,
  fail,
  uuid,
  orderNo,
  localDateKey,
  addDays,
  endTimeFor,
  requireString,
  optionalString,
  requirePhone,
  normalizeTimeList,
  isPastDate,
  normalizeTeams,
  normalizeOrder,
  verificationCode,
};
