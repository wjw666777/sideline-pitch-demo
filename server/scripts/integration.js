const assert = require("node:assert/strict");

const baseUrl = process.env.API_BASE_URL || "http://127.0.0.1:3100";

async function raw(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method || "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.openid ? { "X-Debug-Openid": options.openid } : {}),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const payload = await response.json();
  return { status: response.status, payload };
}

async function api(path, options = {}) {
  const result = await raw(path, options);
  if (!result.payload.ok) {
    throw new Error(`${result.status} ${result.payload.error?.code}: ${result.payload.error?.message}`);
  }
  return result.payload.data;
}

function openPitch(board, startTime, skipped = new Set()) {
  const session = board.sessions.find((item) => item.startTime === startTime);
  if (!session) return null;
  const pitch = session.pitches.find(
    (item) => item.status === "open" && !skipped.has(`${item.id}-${startTime}`)
  );
  return pitch ? { session, pitch } : null;
}

function teamPayload(team, level = "中等", jerseyColor = "白色") {
  return {
    team,
    teamLevel: level,
    jerseyColor,
    playerCount: 14,
  };
}

async function main() {
  const suffix = Date.now().toString().slice(-8);
  const userA = `integration-a-${suffix}`;
  const userB = `integration-b-${suffix}`;
  const userC = `integration-c-${suffix}`;

  const health = await api("/api/public/health");
  assert.equal(health.status, "healthy");
  const dates = await api("/api/public/dates?days=7", { openid: userA });
  assert.equal(dates.length, 7);
  const venue = await api("/api/public/venue", { openid: userA });
  assert.equal(venue.name, "边线·足球公园");
  assert.equal(venue.navigationAddress, "海南省海口市琼山区滨江路滨江足球馆");

  const boardDate = dates[4].date;
  const board = await api(`/api/public/booking-board?date=${boardDate}`, { openid: userA });
  assert.equal(board.sessions.length, 3);
  assert.equal(board.sessions[0].pitches.length, 11);
  assert.deepEqual(
    board.sessions[0].pitches.slice(0, 4).map((item) => item.orientation),
    ["horizontal", "horizontal", "horizontal", "horizontal"]
  );
  assert.deepEqual(
    board.sessions[0].pitches.slice(7).map((item) => item.orientation),
    ["vertical", "vertical", "vertical", "vertical"]
  );

  const beverages = await api("/api/public/beverages", { openid: userA });
  assert.equal(beverages.length, 1);
  const water = beverages[0];
  assert.equal(water.name, "矿泉水");
  assert.equal(water.boxPrice, 20);
  assert.equal(water.unitsPerBox, 24);
  const stockBefore = water.stock;

  const slotChoice = openPitch(board, board.sessions[0].startTime);
  assert.ok(slotChoice, "Expected an open session for integration test");
  const { session, pitch } = slotChoice;

  const bottleAttempt = await raw("/api/orders", {
    method: "POST",
    openid: userA,
    body: {
      date: boardDate,
      pitchId: pitch.id,
      time: session.startTime,
      mode: "half",
      customerName: "整箱校验",
      customerPhone: "13800138000",
      ...teamPayload("白鹭 FC", "强队", "白色"),
      beverages: [{ beverageId: water.id, unit: "bottle", quantity: 1 }],
    },
  });
  assert.equal(bottleAttempt.status, 400);

  const halfOrder = await api("/api/orders", {
    method: "POST",
    openid: userA,
    body: {
      date: boardDate,
      pitchId: pitch.id,
      time: session.startTime,
      mode: "half",
      customerName: "集成测试",
      customerPhone: "13800138000",
      ...teamPayload("云托管测试队", "强队", "白色"),
      note: "integration half",
      beverages: [{ beverageId: water.id, unit: "box", quantity: 2 }],
    },
  });
  assert.equal(halfOrder.status, "pending");
  assert.equal(halfOrder.mode, "half");
  assert.equal(halfOrder.teams.length, 1);
  assert.equal(halfOrder.courtAmount, session.halfPrice);
  assert.equal(halfOrder.beverageAmount, 40);
  assert.equal(halfOrder.beverages[0].quantity, 2);
  assert.equal(halfOrder.beverages[0].bottleCount, 48);
  assert.equal(
    (await api("/api/public/beverages", { openid: userA }))[0].stock,
    stockBefore - 48
  );

  let refreshed = await api(`/api/public/booking-board?date=${boardDate}`, { openid: userA });
  let currentPitch = refreshed.sessions
    .find((item) => item.startTime === session.startTime)
    .pitches.find((item) => item.id === pitch.id);
  assert.equal(currentPitch.status, "join");
  assert.equal(currentPitch.occupiedUnits, 1);
  assert.equal(currentPitch.bookings[0].teamName, "云托管测试队");

  const fullAttempt = await raw("/api/orders", {
    method: "POST",
    openid: userB,
    body: {
      date: boardDate,
      pitchId: pitch.id,
      time: session.startTime,
      mode: "full",
      customerName: "全场校验",
      customerPhone: "13900139000",
      ...teamPayload("挑战者", "中等", "蓝色"),
      team2: "对手",
      team2Level: "中等",
      team2JerseyColor: "红色",
      team2PlayerCount: 14,
    },
  });
  assert.equal(fullAttempt.status, 409);
  assert.equal(fullAttempt.payload.error.code, "SLOT_ONLY_HALF");

  const joinOrder = await api("/api/orders", {
    method: "POST",
    openid: userB,
    body: {
      date: boardDate,
      pitchId: pitch.id,
      time: session.startTime,
      mode: "half",
      customerName: "加入测试",
      customerPhone: "13900139000",
      ...teamPayload("海之星", "中等", "蓝色"),
    },
  });
  assert.equal(joinOrder.status, "pending");
  refreshed = await api(`/api/public/booking-board?date=${boardDate}`, { openid: userB });
  currentPitch = refreshed.sessions
    .find((item) => item.startTime === session.startTime)
    .pitches.find((item) => item.id === pitch.id);
  assert.equal(currentPitch.status, "full");
  assert.equal(currentPitch.occupiedUnits, 2);
  assert.equal(currentPitch.bookings.length, 2);

  const paid = await api(`/api/orders/${halfOrder.id}/pay-mock`, {
    method: "POST",
    openid: userA,
    body: {},
  });
  assert.equal(paid.status, "paid");
  const refunding = await api(`/api/orders/${halfOrder.id}/refund`, {
    method: "POST",
    openid: userA,
    body: { reason: "集成测试退款" },
  });
  assert.equal(refunding.status, "refunding");

  const adminSession = await api("/api/admin/login", {
    method: "POST",
    body: { username: "admin", password: "123456" },
  });
  assert.ok(adminSession.token);
  const dashboard = await api("/api/admin/dashboard", { token: adminSession.token });
  assert.equal(typeof dashboard.occupancy, "number");
  const users = await api("/api/admin/users", { token: adminSession.token });
  assert.ok(users.some((user) => user.nickname));

  const refunded = await api(`/api/admin/refunds/${halfOrder.id}/approve`, {
    method: "POST",
    token: adminSession.token,
    body: {},
  });
  assert.equal(refunded.status, "refunded");
  assert.equal(refunded.beverages[0].bottleCount, 48);
  assert.equal(
    (await api("/api/public/beverages", { openid: userA }))[0].stock,
    stockBefore
  );
  refreshed = await api(`/api/public/booking-board?date=${boardDate}`, { openid: userA });
  currentPitch = refreshed.sessions
    .find((item) => item.startTime === session.startTime)
    .pitches.find((item) => item.id === pitch.id);
  assert.equal(currentPitch.status, "join");

  await api(`/api/orders/${joinOrder.id}/cancel`, {
    method: "POST",
    openid: userB,
    body: {},
  });
  refreshed = await api(`/api/public/booking-board?date=${boardDate}`, { openid: userB });
  currentPitch = refreshed.sessions
    .find((item) => item.startTime === session.startTime)
    .pitches.find((item) => item.id === pitch.id);
  assert.equal(currentPitch.status, "open");

  const fullChoice = openPitch(refreshed, refreshed.sessions[1].startTime);
  assert.ok(fullChoice, "Expected another open session for full-court booking");
  const fullOrder = await api("/api/orders", {
    method: "POST",
    openid: userA,
    body: {
      date: boardDate,
      pitchId: fullChoice.pitch.id,
      time: fullChoice.session.startTime,
      mode: "full",
      customerName: "全场预订",
      customerPhone: "13800138000",
      ...teamPayload("主队", "强队", "白色"),
      team2: "客队",
      team2Level: "中等",
      team2JerseyColor: "红色",
      team2PlayerCount: 14,
      team2ContactName: "客队联系人",
      team2ContactPhone: "13700137000",
    },
  });
  assert.equal(fullOrder.mode, "full");
  assert.equal(fullOrder.teams.length, 2);
  assert.equal(fullOrder.courtAmount, fullChoice.session.fullPrice);

  const raceChoice = openPitch(
    refreshed,
    refreshed.sessions[2].startTime,
    new Set([`${fullChoice.pitch.id}-${fullChoice.session.startTime}`])
  );
  assert.ok(raceChoice, "Expected open session for full-court concurrency test");
  const raceBodyBase = {
    date: boardDate,
    pitchId: raceChoice.pitch.id,
    time: raceChoice.session.startTime,
    mode: "full",
    customerName: "并发测试",
    customerPhone: "13800138000",
    ...teamPayload("并发主队", "中等", "蓝色"),
    team2: "并发客队",
    team2Level: "中等",
    team2JerseyColor: "黄色",
    team2PlayerCount: 14,
  };
  const [raceA, raceB] = await Promise.all([
    raw("/api/orders", { method: "POST", openid: userA, body: raceBodyBase }),
    raw("/api/orders", { method: "POST", openid: userC, body: raceBodyBase }),
  ]);
  assert.deepEqual(
    [raceA.status, raceB.status].sort((left, right) => left - right),
    [201, 409]
  );

  console.log(
    JSON.stringify(
      {
        status: "passed",
        date: boardDate,
        halfRefund: refunded.status,
        fullOrder: fullOrder.id,
        concurrencyStatuses: [raceA.status, raceB.status],
        beverageStockRestored: stockBefore,
      },
      null,
      2
    )
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
