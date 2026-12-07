const api = require("../../utils/api");
const util = require("../../utils/util");

Page({
  data: {
    order: null,
    amountText: "",
    countdownText: "",
    paying: false,
  },

  async onLoad(options) {
    this.orderId = options.id || util.activeOrderId();
    await this.loadOrder();
    this.startCountdown();
  },

  onUnload() {
    if (this.timer) clearInterval(this.timer);
  },

  async loadOrder() {
    try {
      const [order, settings] = await Promise.all([
        api.get(`/orders/${this.orderId}`),
        api.get("/public/settings"),
      ]);
      this.setData({ order: util.orderView(order), amountText: util.money(order.amount) });
      this.cancelMinutes = settings.autoCancelMinutes || 15;
    } catch (error) {
      util.toast(error.message || "订单加载失败", "error");
    }
  },

  startCountdown() {
    this.timer = setInterval(() => {
      if (!this.data.order) return;
      const end = new Date(this.data.order.createdAt).getTime() + this.cancelMinutes * 60000;
      const remaining = Math.max(end - Date.now(), 0);
      const minutes = String(Math.floor(remaining / 60000)).padStart(2, "0");
      const seconds = String(Math.floor((remaining % 60000) / 1000)).padStart(2, "0");
      this.setData({
        countdownText: remaining ? `剩余 ${minutes}:${seconds}` : "支付时间已到",
      });
      if (!remaining) clearInterval(this.timer);
    }, 1000);
  },

  async pay() {
    if (this.data.paying || !this.data.order) return;
    this.setData({ paying: true });
    util.loading("正在支付");
    try {
      const order = await api.post(`/orders/${this.orderId}/pay-mock`);
      util.saveActiveOrder(order.id);
      util.redirect("pages/success/success", { id: order.id });
    } catch (error) {
      util.toast(error.message || "支付失败", "error");
    } finally {
      util.hideLoading();
      this.setData({ paying: false });
    }
  },

  later() {
    util.tab("pages/orders/orders");
  },
});
