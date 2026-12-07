const api = require("../../utils/api");
const util = require("../../utils/util");

Page({
  data: { order: null },

  async onLoad(options) {
    const id = options.id || util.activeOrderId();
    try {
      const order = await api.get(`/orders/${id}`);
      this.orderId = id;
      this.setData({ order: util.orderView(order) });
    } catch (error) {
      util.toast(error.message || "订单加载失败", "error");
    }
  },

  home() {
    util.tab("pages/index/index");
  },

  voucher() {
    util.redirect("pages/order-detail/order-detail", { id: this.orderId });
  },
});
