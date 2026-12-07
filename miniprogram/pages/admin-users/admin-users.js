const api = require("../../utils/api");
const util = require("../../utils/util");

Page({
  data: {
    users: [],
    search: "",
    loading: true,
  },

  onLoad() {
    this.loadUsers();
  },

  async loadUsers() {
    try {
      const users = await api.get(
        "/admin/users",
        { search: this.data.search },
        { admin: true }
      );
      this.setData({
        loading: false,
        users: users.map((user) => ({
          ...user,
          initial: (user.nickname || "球").slice(0, 1),
          spendText: util.money(user.spend),
          joinedText: util.formatDateTime(user.joinedAt),
        })),
      });
    } catch (error) {
      this.setData({ loading: false });
      this.handleError(error);
    }
  },

  searchInput(event) {
    this.setData({ search: event.detail.value });
  },

  search() {
    this.loadUsers();
  },

  handleError(error) {
    util.toast(error.message || "加载失败", "error");
    if (error.statusCode === 401) {
      api.clearAdminSession();
      setTimeout(() => util.redirect("pages/admin-login/admin-login"), 600);
    }
  },
});
