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

async function findAvailable(date, openid, minimum = 1) {
  const pitches = await api(`/api/public/pitches?date=${encodeURIComponent(date)}`, { openid });
  for (const pitch of pitches) {
    const slots = await api(
      `/api/public/slots?date=${encodeURIComponent(date)}&pitchId=${encodeURIComponent(pitch.id)}`,
      { openid }
    );
    const available = slots.filter((slot) => slot.status === "available");
    for (let index = 0; index <= available.length - minimum; index += 1) {
      const selected = available.slice(index, index + minimum);
      const hours = selected.map((slot) => Number(slot.startTime.slice(0, 2)));
      const continuous = hours.every(
        (hour, position) => position === 0 || hour - hours[position - 1] === 1
      );
      if (continuous) return { pitch, slots: selected };
    }
  }
  return null;
}

async function main() {
  const suffix = Date.now().toString().slice(-8);
  const userA = `integration-a-${suffix}`;
  const userB = `integration-b-${suffix}`;

  const health = await api("/api/public/health");
  assert.equal(health.status, "healthy");

  const dates = await api("/api/public/dates?days=7", { openid: userA });
  assert.ok(dates.length === 7);
  const venue = await api("/api/public/venue", { openid: userA });
  assert.equal(venue.name, "边线·足球公园");

  const refundDate = dates[3].date;
  const refundChoice = await findAvailable(refundDate, userA, 2);
  assert.ok(refundChoice, "Expected two continuous available slots");

  const order = await api("/api/orders", {
    method: "POST",
    openid: userA,
    body: {
      date: refundDate,
      pitchId: refundChoice.pitch.id,
      times: refundChoice.slots.map((slot) => slot.startTime),
      customerName: "集成测试",
      customerPhone: "13800138000",
      teamName: "云托管测试队",
      note: "integration smoke",
    },
  });
  assert.equal(order.status, "pending");

  const heldSlots = await api(
    `/api/public/slots?date=${refundDate}&pitchId=${refundChoice.pitch.id}`,
    { openid: userA }
  );
  for (const slot of refundChoice.slots) {
    assert.equal(heldSlots.find((item) => item.startTime === slot.startTime).status, "held");
  }

  const paid = await api(`/api/orders/${order.id}/pay-mock`, {
    method: "POST",
    openid: userA,
    body: {},
  });
  assert.equal(paid.status, "paid");

  const refunding = await api(`/api/orders/${order.id}/refund`, {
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

  const adminPitches = await api("/api/admin/pitches", { token: adminSession.token });
  const editablePitch = adminPitches[0];
  const optionalTypeSaved = await api(`/api/admin/pitches/${editablePitch.id}`, {
    method: "PATCH",
    token: adminSession.token,
    body: { ...editablePitch, type: "" },
  });
  assert.equal(optionalTypeSaved.type, null);
  await api(`/api/admin/pitches/${editablePitch.id}`, {
    method: "PATCH",
    token: adminSession.token,
    body: editablePitch,
  });

  const dashboard = await api("/api/admin/dashboard", { token: adminSession.token });
  assert.equal(typeof dashboard.occupancy, "number");
  const users = await api("/api/admin/users", { token: adminSession.token });
  assert.ok(users.some((user) => user.nickname));

  const refunded = await api(`/api/admin/refunds/${order.id}/approve`, {
    method: "POST",
    token: adminSession.token,
    body: {},
  });
  assert.equal(refunded.status, "refunded");

  const releasedSlots = await api(
    `/api/public/slots?date=${refundDate}&pitchId=${refundChoice.pitch.id}`,
    { openid: userA }
  );
  for (const slot of refundChoice.slots) {
    assert.equal(releasedSlots.find((item) => item.startTime === slot.startTime).status, "available");
  }

  const raceDate = dates[4].date;
  const raceChoice = await findAvailable(raceDate, userA, 1);
  assert.ok(raceChoice, "Expected a slot for concurrency test");
  const raceBody = {
    date: raceDate,
    pitchId: raceChoice.pitch.id,
    times: [raceChoice.slots[0].startTime],
    customerName: "并发测试",
    customerPhone: "13800138000",
  };
  const [raceA, raceB] = await Promise.all([
    raw("/api/orders", { method: "POST", openid: userA, body: raceBody }),
    raw("/api/orders", { method: "POST", openid: userB, body: raceBody }),
  ]);
  assert.deepEqual(
    [raceA.status, raceB.status].sort((left, right) => left - right),
    [201, 409]
  );

  console.log(
    JSON.stringify(
      {
        status: "passed",
        orderId: order.id,
        refundStatus: refunded.status,
        concurrencyStatuses: [raceA.status, raceB.status],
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
