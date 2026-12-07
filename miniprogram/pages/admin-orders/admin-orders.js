const api = require("../../utils/api");
const util = require("../../utils/util");

Page({
  data: {
    tabs: [
      { key: "all", label: "全部" },
      { key: "pending", label: "待支付" },
      { key: "paid", label: "待使用" },
      { key: "refunding", label: "退款中" },
      { key: "completed", label: "已完成" },
    ],
    activeTab: "all",
    search: "",
    orders: [],
    total: 0,
    loading: true,
  },

  onLoad() {
    this.loadOrders();
  },

  async loadOrders() {
    this.setData({ loading: true });
    try {
      const result = await api.get(
        "/admin/orders",
        { status: this.data.activeTab, search: this.data.search, limit: 50 },
        { admin: true }
      );
      this.setData({
        loading: false,
        total: result.total,
        orders: result.items.map(util.orderView),
      });
    } catch (error) {
      this.setData({ loading: false });
      this.handleError(error);
    }
  },

  handleError(error) {
    util.toast(error.message || "加载失败", "error");
    if (error.statusCode === 401) {
      api.clearAdminSession();
      setTimeout(() => util.redirect("pages/admin-login/admin-login"), 600);
    }
  },

  changeTab(event) {
    this.setData({ activeTab: event.currentTarget.dataset.key });
    this.loadOrders();
  },

  searchInput(event) {
    this.setData({ search: event.detail.value });
  },

  search() {
    this.loadOrders();
  },

  async confirmPayment(event) {
    if (!(await util.confirm("确认已收到该订单款项？", "确认支付"))) return;
    try {
      await api.post(`/admin/orders/${event.currentTarget.dataset.id}/confirm-payment`, {}, { admin: true });
      util.toast("订单已确认支付");
      this.loadOrders();
    } catch (error) {
      this.handleError(error);
    }
  },

  async complete(event) {
    if (!(await util.confirm("核销后订单将变为已完成。", "完成核销"))) return;
    try {
      await api.post(`/admin/orders/${event.currentTarget.dataset.id}/complete`, {}, { admin: true });
      util.toast("订单已核销");
      this.loadOrders();
    } catch (error) {
      this.handleError(error);
    }
  },

  async approveRefund(event) {
    if (!(await util.confirm("同意退款后会释放对应预约时段。", "同意退款"))) return;
    try {
      await api.post(`/admin/refunds/${event.currentTarget.dataset.id}/approve`, {}, { admin: true });
      util.toast("退款已通过");
      this.loadOrders();
    } catch (error) {
      this.handleError(error);
    }
  },

  async rejectRefund(event) {
    if (!(await util.confirm("拒绝后订单恢复为待使用。", "拒绝退款"))) return;
    try {
      await api.post(`/admin/refunds/${event.currentTarget.dataset.id}/reject`, {}, { admin: true });
      util.toast("已拒绝退款");
      this.loadOrders();
    } catch (error) {
      this.handleError(error);
    }
  },

  viewVoucher(event) {
    util.go("pages/order-detail/order-detail", { id: event.currentTarget.dataset.id });
  },
});
