const config = require("./config/index");

App({
  onLaunch() {
    if (config.apiMode === "cloud" && config.cloudEnvId) {
      wx.cloud.init({
        env: config.cloudEnvId,
        traceUser: true,
      });
    }
  },
  globalData: {
    bookingSelection: { date: "", pitchId: "", times: [] },
    homeDate: "",
  },
});
