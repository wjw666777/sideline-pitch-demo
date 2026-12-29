const test = require("node:test");
const assert = require("node:assert/strict");
const {
  ApiError,
  endTimeFor,
  normalizeTimeList,
  requirePhone,
  localDateKey,
  normalizeOrder,
  verificationCode,
} = require("../src/lib");
const {
  sessionsForDate,
  normalizeMode,
  normalizeTeams,
} = require("../src/booking");

test("calculates an order end time across multiple hours", () => {
  assert.equal(endTimeFor("20:00", 2), "22:00");
});

test("accepts only unique continuous hourly slots", () => {
  assert.deepEqual(normalizeTimeList(["19:00", "18:00", "19:00"]), ["18:00", "19:00"]);
  assert.throws(
    () => normalizeTimeList(["18:00", "20:00"]),
    (error) => error instanceof ApiError && error.code === "VALIDATION_ERROR"
  );
});

test("validates mainland China mobile numbers", () => {
  assert.equal(requirePhone("13800138000"), "13800138000");
  assert.throws(() => requirePhone("123"), /手机号/);
});

test("formats local date keys", () => {
  assert.equal(localDateKey(new Date(2026, 11, 7)), "2026-12-07");
});

test("uses fixed two-hour weekday and weekend sessions", () => {
  assert.deepEqual(
    sessionsForDate("2026-12-18").map((item) => [item.start, item.end, item.halfPrice]),
    [
      ["17:00", "19:00", 300],
      ["19:00", "21:00", 350],
      ["21:00", "23:00", 300],
    ]
  );
  assert.deepEqual(
    sessionsForDate("2026-12-19").map((item) => [item.start, item.end, item.halfPrice]),
    [
      ["16:00", "18:00", 300],
      ["18:00", "20:00", 350],
      ["20:00", "22:00", 350],
    ]
  );
  assert.equal(normalizeMode("full"), "full");
});

test("requires separate home and away profiles for a full-court booking", () => {
  const teams = normalizeTeams(
    {
      team: "白鹭 FC",
      teamLevel: "强队",
      jerseyColor: "白色",
      playerCount: 14,
      team2: "海之星",
      team2Level: "中等",
      team2JerseyColor: "蓝色",
      team2PlayerCount: 12,
    },
    "full"
  );
  assert.equal(teams.length, 2);
  assert.equal(teams[1].name, "海之星");
  assert.throws(
    () =>
      normalizeTeams(
        { team: "白鹭 FC", team2: "白鹭 FC", teamLevel: "强队", team2Level: "中等" },
        "full"
      ),
    /不能相同/
  );
});

test("normalizes team profiles into a mini-program order", () => {
  const order = normalizeOrder({
    id: "order-1",
    order_no: "SID1",
    user_id: "user-1",
    venue_name: "边线·足球公园",
    pitch_id: "A1",
    pitch_name: "A1 · 七人制",
    booking_date: "2026-12-18",
    start_time: "19:00",
    end_time: "21:00",
    duration_hours: 2,
    mode: "full",
    teams_json: JSON.stringify([
      { name: "白鹭 FC", level: "强队", jerseyColor: "白色", playerCount: 14 },
      { name: "海之星", level: "中等", jerseyColor: "蓝色", playerCount: 12 },
    ]),
    court_amount: 700,
    beverage_amount: 20,
    amount: 720,
    status: "pending",
    customer_name: "方洲",
    customer_phone: "13800138000",
    note: "",
    source: "miniprogram",
    created_at: "2026-12-16T03:00:00.000Z",
  });
  assert.equal(order.mode, "full");
  assert.equal(order.teams.length, 2);
  assert.equal(order.customer.team, "白鹭 FC & 海之星");
  assert.equal(order.amount, 720);
});

test("derives a stable 6-digit order verification code", () => {
  const order = { id: "order-1", order_no: "SID202612290001" };
  const first = verificationCode(order);
  assert.match(first, /^\d{6}$/);
  assert.equal(verificationCode(order), first);
  assert.notEqual(verificationCode({ ...order, id: "order-2" }), first);
});
