const test = require("node:test");
const assert = require("node:assert/strict");
const {
  ApiError,
  endTimeFor,
  normalizeTimeList,
  requirePhone,
  localDateKey,
} = require("../src/lib");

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
