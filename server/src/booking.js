const { ApiError } = require("./lib");

const SESSION_RULES = Object.freeze({
  weekday: [
    { start: "17:00", end: "19:00", fullPrice: 600, halfPrice: 300 },
    { start: "19:00", end: "21:00", fullPrice: 700, halfPrice: 350 },
    { start: "21:00", end: "23:00", fullPrice: 600, halfPrice: 300 },
  ],
  weekend: [
    { start: "16:00", end: "18:00", fullPrice: 600, halfPrice: 300 },
    { start: "18:00", end: "20:00", fullPrice: 700, halfPrice: 350 },
    { start: "20:00", end: "22:00", fullPrice: 700, halfPrice: 350 },
  ],
});

const TEAM_LEVELS = ["娱乐", "中等", "强队"];
const JERSEY_COLORS = ["白色", "黑色", "绿色", "红色", "蓝色", "黄色"];

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function parseDateKey(value) {
  const [year, month, day] = String(value).split("-").map(Number);
  return new Date(year, month - 1, day, 12, 0, 0);
}

function sessionsForDate(date) {
  const weekday = parseDateKey(date).getDay();
  return clone([0, 6].includes(weekday) ? SESSION_RULES.weekend : SESSION_RULES.weekday);
}

function sessionForDate(date, startTime) {
  return sessionsForDate(date).find((session) => session.start === startTime) || null;
}

function normalizeMode(value) {
  const mode = String(value || "half");
  if (!["half", "full"].includes(mode)) {
    throw new ApiError(400, "VALIDATION_ERROR", "预订方式不正确");
  }
  return mode;
}

function normalizeTeamProfile(input = {}, label = "球队") {
  const name = String(input.name || "").trim();
  if (!name) throw new ApiError(400, "VALIDATION_ERROR", `${label}名称不能为空`);
  if (name.length > 40) {
    throw new ApiError(400, "VALIDATION_ERROR", `${label}名称不能超过 40 个字符`);
  }
  const level = String(input.level || "中等").trim();
  if (!TEAM_LEVELS.includes(level)) {
    throw new ApiError(400, "VALIDATION_ERROR", `${label}水平不正确`);
  }
  const jerseyColor = String(input.jerseyColor || "白色").trim();
  if (!JERSEY_COLORS.includes(jerseyColor)) {
    throw new ApiError(400, "VALIDATION_ERROR", `${label}球衣颜色不正确`);
  }
  const rawCount = input.playerCount;
  const playerCount =
    rawCount === undefined || rawCount === null || rawCount === "" ? 0 : Number(rawCount);
  if (!Number.isFinite(playerCount) || playerCount < 0 || playerCount > 30) {
    throw new ApiError(400, "VALIDATION_ERROR", `${label}人数需为 0 至 30 人`);
  }
  const contactName = String(input.contactName || "").trim().slice(0, 30);
  const contactPhone = String(input.contactPhone || "").trim();
  if (contactPhone && !/^1[3-9][0-9]{9}$/.test(contactPhone)) {
    throw new ApiError(400, "VALIDATION_ERROR", `${label}联系人手机号不正确`);
  }
  return {
    name,
    level,
    jerseyColor,
    playerCount: Math.floor(playerCount),
    contactName,
    contactPhone,
  };
}

function normalizeTeams(body, mode) {
  const primary = normalizeTeamProfile(
    {
      name: body.team || body.teamName,
      level: body.teamLevel,
      jerseyColor: body.jerseyColor,
      playerCount: body.playerCount,
      contactName: body.customerName,
      contactPhone: body.customerPhone,
    },
    "主队"
  );
  if (mode !== "full") return [primary];
  const away = normalizeTeamProfile(
    {
      name: body.team2,
      level: body.team2Level,
      jerseyColor: body.team2JerseyColor,
      playerCount: body.team2PlayerCount,
      contactName: body.team2ContactName,
      contactPhone: body.team2ContactPhone,
    },
    "客队"
  );
  if (primary.name === away.name) {
    throw new ApiError(400, "VALIDATION_ERROR", "主队和客队名称不能相同");
  }
  return [primary, away];
}

function normalizeBookingTime(value, date) {
  const startTime = Array.isArray(value) ? String(value[0] || "") : String(value || "");
  const session = sessionForDate(date, startTime);
  if (!session) {
    throw new ApiError(400, "VALIDATION_ERROR", "请选择有效的两小时场次");
  }
  return session;
}

module.exports = {
  SESSION_RULES,
  TEAM_LEVELS,
  JERSEY_COLORS,
  parseDateKey,
  sessionsForDate,
  sessionForDate,
  normalizeMode,
  normalizeTeamProfile,
  normalizeTeams,
  normalizeBookingTime,
};
