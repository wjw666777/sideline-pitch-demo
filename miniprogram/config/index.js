module.exports = {
  // apiMode: "cloud" 走微信云托管 callContainer；"http" 走自建服务器 HTTP/HTTPS API。
  apiMode: "http",
  cloudEnvId: "sideline-prod-d9gu3nsl1faeb0f9e",
  serviceName: "sideline-booking-api",
  // 自建服务器 API 基地址（若配置项留空则回退 localBaseUrl）
  // 备案审核期间临时指向服务器 IP；备案通过后改回 https://deyufc.com
  apiBaseUrl: "https://49.232.32.118",
  localBaseUrl: "http://127.0.0.1:3100",
  debugOpenid: "wx-debug-user-001",
  // 自建服务器模式下用 wx.login 换取用户 JWT；仅本地调试 ALLOW_DEBUG_AUTH=true 时可设为 false
  wxLogin: true,
  paymentMode: "mock",
  venueLatitude: 19.9805601,
  venueLongitude: 110.395066,
  venueNavigationAddress: "海南省海口市琼山区滨江路滨江足球馆",
};
