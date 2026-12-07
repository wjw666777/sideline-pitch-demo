const api = require("../../utils/api");
const util = require("../../utils/util");

Page({
  data: {
    loading: true,
    dashboard: null,
    revenueText: "¥0",
    trend: [],
    admin: null,
  },

  async onLoad() {
    this.setData({ admin: api.adminProfile() });
    await this.loadData();
  },

  async loadData() {
    try {
      const dashboard = await api.get("/admin/dashboard", {}, { admin: true });
      this.setData({
        loading: false,
        dashboard,
        revenueText: util.money(dashboard.revenue),
        trend: dashboard.trend.map((item) => ({
          ...item,
          label: util.weekday(item.date).replace("周", ""),
          height: Math.max(Math.round((item.revenue / Math.max(dashboard.revenue, 1)) * 120), 4),
        })),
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

  logout() {
    api.clearAdminSession();
    util.redirect("pages/admin-login/admin-login");
  },
});
