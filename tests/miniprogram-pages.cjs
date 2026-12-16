const automator = require("miniprogram-automator");
const path = require("node:path");

const cliPath =
  process.env.WECHAT_DEVTOOLS_CLI ||
  "/Applications/wechatwebdevtools.app/Contents/MacOS/cli";
const projectPath = path.resolve(__dirname, "../miniprogram");
const pages = [
  "/pages/index/index",
  "/pages/booking/booking",
  "/pages/orders/orders",
  "/pages/profile/profile",
  "/pages/confirm/confirm",
  "/pages/payment/payment",
  "/pages/success/success",
  "/pages/order-detail/order-detail",
  "/pages/login/login",
];

(async () => {
  const miniProgram = await automator.launch({
    cliPath,
    projectPath,
    timeout: 90000,
  });
  try {
    for (const route of pages) {
      const page = await miniProgram.reLaunch(route);
      await page.waitFor(250);
      console.log(`loaded ${route} (current: ${page.path})`);
    }
  } finally {
    await miniProgram.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
