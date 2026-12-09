const api = require("../../utils/api");
const util = require("../../utils/util");

Page({
  data: {
    order: null,
    qr: [],
  },

  async onLoad(options) {
    await this.loadOrder(options.id);
  },

  async onShow() {
    if (this.orderId && this.data.order) await this.loadOrder(this.orderId);
  },

  async loadOrder(id) {
    try {
      const order = await api.get(`/orders/${id}`);
      this.orderId = id;
      this.setData({
        order: util.orderView(order),
        qr: util.qrCells(order.orderNo),
      });
    } catch (error) {
      util.toast(error.message || "订单加载失败", "error");
    }
  },

  pay() {
    util.go("pages/payment/payment", { id: this.orderId });
  },

  async cancel() {
    if (!(await util.confirm("取消后所选时段会立即释放。", "取消订单？"))) return;
    try {
      await api.post(`/orders/${this.orderId}/cancel`);
      util.toast("订单已取消");
      await this.loadOrder(this.orderId);
    } catch (error) {
      util.toast(error.message || "取消失败", "error");
    }
  },

  async refund() {
    if (!(await util.confirm("提交后由场馆运营人员审核。", "申请退款？"))) return;
    try {
      await api.post(`/orders/${this.orderId}/refund`, {
        reason: "用户在小程序中申请退款",
      });
      util.toast("退款申请已提交");
      await this.loadOrder(this.orderId);
    } catch (error) {
      util.toast(error.message || "申请失败", "error");
    }
  },

  contact() {
    wx.showModal({
      title: "联系边线足球公园",
      content: "0898-6680 1888\n海南省海口市琼山区滨江路滨江足球馆\n请提前 10 分钟到场领取更衣柜钥匙。",
      showCancel: false,
    });
  },

  backOrders() {
    util.tab("pages/orders/orders");
  },
});
