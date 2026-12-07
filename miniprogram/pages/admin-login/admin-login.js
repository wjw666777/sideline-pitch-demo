const api = require("../../utils/api");
const util = require("../../utils/util");

Page({
  data: {
    username: "admin",
    password: "",
    loading: false,
  },

  input(event) {
    this.setData({ [event.currentTarget.dataset.field]: event.detail.value });
  },

  async login() {
    if (!this.data.username || !this.data.password) {
      return util.toast("请输入账号和密码", "error");
    }
    this.setData({ loading: true });
    try {
      const session = await api.post("/admin/login", {
        username: this.data.username,
        password: this.data.password,
      });
      api.saveAdminSession(session);
      util.redirect("pages/admin-dashboard/admin-dashboard");
    } catch (error) {
      util.toast(error.message || "登录失败", "error");
    } finally {
      this.setData({ loading: false });
    }
  },
});
