const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const baseUrl = process.env.BASE_URL || "http://127.0.0.1:4173";
const screenshotDir = "/tmp/sideline-demo-screens";
fs.mkdirSync(screenshotDir, { recursive: true });

async function expectText(page, text, options = {}) {
  await page.getByText(text, options).first().waitFor({ state: "visible" });
}

(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  });
  const context = await browser.newContext({ locale: "zh-CN" });
  const errors = [];

  const watchErrors = (scope, page) => {
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(`${scope} console: ${message.text()}`);
    });
    page.on("pageerror", (error) => errors.push(`${scope} pageerror: ${error.message}`));
  };

  const launchPage = await context.newPage();
  watchErrors("launch", launchPage);
  await launchPage.setViewportSize({ width: 1440, height: 1000 });
  await launchPage.goto(baseUrl, { waitUntil: "domcontentloaded" });
  assert.equal(await launchPage.title(), "边线球场 · 订场 Demo");
  await launchPage.getByRole("link", { name: "进入用户端" }).waitFor();
  await launchPage.getByRole("link", { name: "进入运营后台" }).waitFor();
  await launchPage.screenshot({
    path: path.join(screenshotDir, "01-launch.png"),
    fullPage: true,
  });

  const userPage = await context.newPage();
  watchErrors("user", userPage);
  await userPage.setViewportSize({ width: 390, height: 844 });
  await userPage.goto(`${baseUrl}/user/index.html`, { waitUntil: "domcontentloaded" });
  await expectText(userPage, "边线·足球公园", { exact: true });
  await expectText(userPage, "查看空场", { exact: true });
  await expectText(userPage, "海口市琼山区滨江足球场", { exact: true });
  assert.equal(await userPage.getByText("按赛制找场", { exact: true }).count(), 0);
  const mapPopupPromise = userPage.waitForEvent("popup");
  await userPage.getByRole("button", { name: /海口市琼山区滨江足球场/ }).click();
  const mapPopup = await mapPopupPromise;
  assert.match(mapPopup.url(), /(uri\.amap\.com|ditu\.amap\.com)\/search/);
  await mapPopup.close();
  await userPage.mouse.move(190, 500);
  await userPage.mouse.wheel(0, 520);
  await userPage.waitForTimeout(180);
  const scrollAfterWheel = await userPage.locator("#app-screen").evaluate((node) => node.scrollTop);
  await userPage.waitForTimeout(300);
  const stableScroll = await userPage.locator("#app-screen").evaluate((node) => node.scrollTop);
  const windowScroll = await userPage.evaluate(() => window.scrollY);
  assert.ok(scrollAfterWheel > 0);
  assert.ok(Math.abs(stableScroll - scrollAfterWheel) <= 1);
  assert.equal(windowScroll, 0);
  await userPage.screenshot({
    path: path.join(screenshotDir, "02-user-home.png"),
    fullPage: true,
  });

  await userPage.getByRole("button", { name: "查看空场" }).click();
  await expectText(userPage, "选择时间段");
  await userPage.locator(".booking-date").nth(1).click();
  await expectText(userPage, "选择时间段");
  assert.equal(await userPage.locator(".filter-chip").count(), 0);
  assert.equal(await userPage.locator(".field-choice-card").count(), 11);
  assert.ok((await userPage.locator(".field-choice-card.is-join").count()) > 0);
  assert.ok((await userPage.locator(".field-choice-card.is-full").count()) > 0);
  await userPage.screenshot({
    path: path.join(screenshotDir, "03-user-booking.png"),
    fullPage: true,
  });
  await userPage.locator(".field-choice-card.is-join button[data-action='prebook-session']").first().click();
  await expectText(userPage, "该时段已有球队，剩余半场可加入");
  assert.equal(await userPage.locator(".confirm-mode-choice").count(), 0);
  assert.equal(await userPage.locator(".confirm-fixed-price").count(), 1);
  assert.equal(await userPage.locator('input[name="team2"]').count(), 0);
  await userPage.getByRole("button", { name: "返回" }).click();
  await expectText(userPage, "选择时间段");
  await userPage.locator(".field-choice-card.is-open button").first().click();
  await expectText(userPage, "预订人信息");
  await userPage.locator('input[name="team"]').fill("自动验收 FC");
  assert.equal(await userPage.locator(".addon-item").count(), 1);
  assert.equal(await userPage.getByText("冰红茶", { exact: true }).count(), 0);
  assert.equal(await userPage.getByRole("button", { name: /减少矿泉水瓶装数量/ }).count(), 0);
  const fullMode = userPage.locator('.confirm-mode-choice button[data-mode="full"]');
  const fullPrice = Number((await fullMode.locator("strong").innerText()).replace(/[^\d]/g, ""));
  assert.ok(fullPrice === 600 || fullPrice === 700);
  await fullMode.click();
  await userPage.locator('input[name="team2"]').fill("自动验收客队");
  const primaryTeam = userPage.locator(".team-profile-section").filter({ hasText: "主队信息" });
  const awayTeam = userPage.locator(".team-profile-section--away");
  await primaryTeam.getByText("强队", { exact: true }).click();
  await primaryTeam.getByText("蓝色", { exact: true }).click();
  await awayTeam.getByText("中等", { exact: true }).click();
  await awayTeam.getByText("红色", { exact: true }).click();
  await userPage.locator('textarea[name="note"]').fill("确认双端数据同步");
  await userPage
    .locator('[data-action="beverage-inc"][data-id="BEV-WATER"][data-unit="box"]')
    .click();
  const updatedTotal = await userPage.locator("#confirm-grand-total").innerText();
  assert.equal(updatedTotal, `¥${fullPrice + 20}`);
  await userPage.screenshot({
    path: path.join(screenshotDir, "04-user-confirm.png"),
    fullPage: true,
  });
  await userPage.locator('button[form="booking-confirm-form"]').click();
  await expectText(userPage, "确认支付");
  await userPage.getByRole("button", { name: /微信支付/ }).click();
  await expectText(userPage, "预订成功");
  await userPage.screenshot({
    path: path.join(screenshotDir, "05-user-success.png"),
    fullPage: true,
  });

  await userPage.getByRole("button", { name: /查看凭证/ }).click();
  await expectText(userPage, "订单信息");
  await expectText(userPage, "饮品加购", { exact: true });
  await expectText(userPage, "矿泉水 · 1箱（24瓶）", { exact: true });
  await expectText(userPage, "全场 · 2 支球队", { exact: true });
  await expectText(userPage, "自动验收 FC · 强队 · 蓝色球衣");
  await expectText(userPage, "自动验收客队 · 中等 · 红色球衣");
  const orderNo = await userPage
    .locator(".voucher-info")
    .nth(1)
    .locator("strong")
    .innerText();
  assert.match(orderNo, /^SID/);
  await userPage.screenshot({
    path: path.join(screenshotDir, "06-user-voucher.png"),
    fullPage: true,
  });
  await userPage.evaluate(() => {
    location.hash = "orders";
  });
  await expectText(userPage, "我的订单", { exact: true });
  await userPage.locator(".order-card").first().waitFor();
  await userPage.evaluate(() => {
    location.hash = "profile";
  });
  await expectText(userPage, "累计订场", { exact: true });
  await userPage.screenshot({
    path: path.join(screenshotDir, "12-user-profile.png"),
    fullPage: true,
  });
  await userPage.getByRole("button", { name: /我的订单/ }).click();
  await expectText(userPage, "我的订单", { exact: true });
  await userPage.locator(".order-card").first().waitFor();
  await userPage.evaluate(() => {
    location.hash = "login";
  });
  await expectText(userPage, "登录边线球场", { exact: true });

  const adminPage = await context.newPage();
  watchErrors("admin", adminPage);
  await adminPage.setViewportSize({ width: 1440, height: 1000 });
  await adminPage.goto(`${baseUrl}/admin/index.html`, { waitUntil: "domcontentloaded" });
  await expectText(adminPage, "欢迎回来", { exact: true });
  await adminPage.screenshot({
    path: path.join(screenshotDir, "07-admin-login.png"),
    fullPage: true,
  });
  await adminPage.getByRole("button", { name: /进入运营台/ }).click();
  await expectText(adminPage, "下午好，周教练");
  await adminPage.screenshot({
    path: path.join(screenshotDir, "08-admin-overview.png"),
    fullPage: true,
  });

  await adminPage.getByRole("button", { name: "订单管理" }).click();
  await expectText(adminPage, "订单管理", { exact: true });
  await adminPage.locator("#order-search").fill(orderNo);
  await expectText(adminPage, orderNo, { exact: true });
  await adminPage.screenshot({
    path: path.join(screenshotDir, "09-admin-orders.png"),
    fullPage: true,
  });

  await adminPage.getByRole("button", { name: "排期管理" }).click();
  await expectText(adminPage, "排期管理", { exact: true });
  await adminPage.screenshot({
    path: path.join(screenshotDir, "10-admin-schedule.png"),
    fullPage: true,
  });
  const availableSlot = adminPage.locator(".slot-cell.is-available").first();
  const changedSlot = await availableSlot.evaluate((element) => ({ ...element.dataset }));
  await availableSlot.click();
  await adminPage.locator(".toast").first().waitFor();
  await userPage.evaluate(({ date, pitch, time }) => {
    location.hash = `booking?date=${date}&pitch=${pitch}&time=${time}`;
    location.reload();
  }, changedSlot);
  const syncedSlot = userPage.locator(
    `.field-choice-card[data-date="${changedSlot.date}"][data-pitch="${changedSlot.pitch}"][data-time="${changedSlot.time}"]`
  );
  await syncedSlot.waitFor();
  assert.match(await syncedSlot.innerText(), /关闭/);

  await adminPage.getByRole("button", { name: "订单管理" }).click();
  await adminPage.locator("#order-search").fill("");
  await adminPage.getByRole("button", { name: /退款中/ }).click();
  const refundAction = adminPage.getByRole("button", { name: "处理退款" }).first();
  assert.ok((await refundAction.count()) > 0, "Expected at least one seeded refund order");
  await refundAction.click();
  await adminPage.getByRole("button", { name: "同意并退款" }).click();
  await adminPage.locator(".toast").first().waitFor();

  await adminPage.getByRole("button", { name: "预约设置" }).click();
  await expectText(adminPage, "预约设置", { exact: true });
  await adminPage.screenshot({
    path: path.join(screenshotDir, "11-admin-settings.png"),
    fullPage: true,
  });
  await adminPage.getByRole("button", { name: "场地管理" }).click();
  await expectText(adminPage, "场地管理", { exact: true });
  await adminPage.getByRole("button", { name: /编辑/ }).first().click();
  await expectText(adminPage, "编辑 A1", { exact: true });
  await adminPage.getByRole("button", { name: "保存场地" }).click();
  await adminPage.locator(".toast").first().waitFor();
  await adminPage.getByRole("button", { name: "场馆信息" }).click();
  await expectText(adminPage, "基础资料", { exact: true });
  await adminPage.getByRole("button", { name: "保存场馆信息" }).click();
  await adminPage.locator(".toast").first().waitFor();
  await adminPage.getByRole("button", { name: "用户管理" }).click();
  await expectText(adminPage, "用户管理", { exact: true });
  await adminPage.locator(".data-table tbody tr").first().waitFor();
  await adminPage.getByRole("button", { name: "饮品管理" }).click();
  await expectText(adminPage, "新增饮品", { exact: true });
  assert.equal(await adminPage.locator('tr').filter({ hasText: "矿泉水" }).count(), 1);
  await adminPage.getByRole("button", { name: /新增饮品/ }).click();
  await adminPage.locator('#beverage-form input[name="imageFile"]').waitFor();
  await adminPage.locator('#beverage-form input[name="name"]').fill("测试果汁");
  await adminPage.locator('#beverage-form input[name="category"]').fill("果汁");
  await adminPage.locator('#beverage-form input[name="stock"]').fill("96");
  await adminPage.locator('#beverage-form input[name="mark"]').fill("果");
  await adminPage.getByRole("button", { name: "保存饮品" }).click();
  await expectText(adminPage, "测试果汁", { exact: true });
  const juiceRow = adminPage.locator("tr").filter({ hasText: "测试果汁" }).first();
  await juiceRow.getByRole("button", { name: "置顶" }).click();
  await expectText(adminPage, "最多只能置顶 1 种饮品", { exact: true });
  await adminPage.getByRole("button", { name: "预约设置" }).click();
  await adminPage.locator('input[name="maxPinnedBeverages"]').fill("2");
  await adminPage.waitForTimeout(120);
  await adminPage.getByRole("button", { name: "保存预约规则" }).click();
  await adminPage.getByRole("button", { name: "饮品管理" }).click();
  const juiceRowAfterUpdate = adminPage.locator("tr").filter({ hasText: "测试果汁" }).first();
  await juiceRowAfterUpdate.getByRole("button", { name: "置顶" }).click();
  await juiceRowAfterUpdate.getByRole("button", { name: "取消置顶" }).waitFor();

  assert.deepEqual(errors, [], errors.join("\n"));
  await browser.close();
  console.log("Smoke test passed");
  console.log(`Screenshots: ${screenshotDir}`);
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
