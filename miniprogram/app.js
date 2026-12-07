const store = require("./utils/store");

App({
  onLaunch() {
    // 初始化演示数据、补齐排期、清理超时未支付的订单
    store.load();
  },
  globalData: {
    bookingSelection: { date: "", pitchId: "", times: [] },
    homeDate: "",
  },
});
