const api = require("../../utils/api");
const util = require("../../utils/util");

Page({
  data: {
    me: null,
    spendText: "¥0",
    initial: "球",
  },

  onShow() {
    util.setTabBar(this, 3);
    this.loadMe();
  },

  async loadMe() {
    try {
      const me = await api.get("/me");
      this.setData({
        me,
        spendText: util.money(me.spend),
        initial: (me.nickname || "球").slice(0, 1),
      });
    } catch (error) {
      util.toast(error.message || "用户信息加载失败", "error");
    }
  },

  openOrders() {
    util.tab("pages/orders/orders");
  },

  openProfile() {
    util.go("pages/login/login");
  },

  contact() {
    wx.showModal({
      title: "联系边线足球公园",
      content: "0571-8800 1888\n杭州市滨江区江虹路 188 号",
      showCancel: false,
    });
  },

  openAdmin() {
    util.go("pages/admin-login/admin-login");
  },
});
