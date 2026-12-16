const api = require("../../utils/api");
const util = require("../../utils/util");

Page({
  data: {
    tabs: [
      { key: "all", label: "全部" },
      { key: "pending", label: "待支付" },
      { key: "paid", label: "待使用" },
      { key: "completed", label: "已完成" },
      { key: "closed", label: "退款/取消" },
    ],
    activeTab: "all",
    orders: [],
    loading: true,
  },

  onShow() {
    util.setTabBar(this, 2);
    this.loadOrders();
  },

  onPullDownRefresh() {
    this.loadOrders().finally(() => wx.stopPullDownRefresh());
  },

  async loadOrders() {
    this.setData({ loading: true });
    try {
      const rows = await api.get("/orders", { status: this.data.activeTab });
      this.setData({
        loading: false,
        orders: rows.map(util.orderView),
      });
    } catch (error) {
      this.setData({ loading: false });
      util.toast(error.message || "订单加载失败", "error");
    }
  },

  changeTab(event) {
    this.setData({ activeTab: event.currentTarget.dataset.key });
    this.loadOrders();
  },

  viewOrder(event) {
    util.go("pages/order-detail/order-detail", { id: event.currentTarget.dataset.id });
  },

  goBooking() {
    util.tab("pages/booking/booking");
  },

  pay(event) {
    util.go("pages/payment/payment", { id: event.currentTarget.dataset.id });
  },

  async cancel(event) {
    const accepted = await util.confirm("取消后所选时段会立即释放。", "取消订单？");
    if (!accepted) return;
    try {
      await api.post(`/orders/${event.currentTarget.dataset.id}/cancel`);
      util.toast("订单已取消");
      this.loadOrders();
    } catch (error) {
      util.toast(error.message || "取消失败", "error");
    }
  },

  async refund(event) {
    const accepted = await util.confirm("提交后由场馆运营人员审核。", "申请退款？");
    if (!accepted) return;
    try {
      await api.post(`/orders/${event.currentTarget.dataset.id}/refund`, {
        reason: "用户在小程序中申请退款",
      });
      util.toast("退款申请已提交");
      this.loadOrders();
    } catch (error) {
      util.toast(error.message || "申请失败", "error");
    }
  },

  bookAgain(event) {
    const id = event.currentTarget.dataset.id;
    const order = this.data.orders.find((item) => item.id === id);
    if (!order) return;
    getApp().globalData.bookingSelection = {
      date: order.date,
      time: order.startTime,
      pitchId: order.pitchId,
      times: [],
    };
    getApp().globalData.bookingPreferredTime = order.startTime;
    util.tab("pages/booking/booking");
  },
});
