const api = require("../../utils/api");
const util = require("../../utils/util");

Page({
  data: {
    form: null,
    saving: false,
  },

  onLoad() {
    this.loadSettings();
  },

  async loadSettings() {
    try {
      const settings = await api.get("/admin/settings", {}, { admin: true });
      this.setData({ form: settings });
    } catch (error) {
      this.handleError(error);
    }
  },

  input(event) {
    const field = event.currentTarget.dataset.field;
    const numeric = event.currentTarget.dataset.numeric === "true";
    this.setData({ [`form.${field}`]: numeric ? Number(event.detail.value) : event.detail.value });
  },

  switchChange(event) {
    this.setData({ "form.allowMultipleHours": event.detail.value });
  },

  async save() {
    this.setData({ saving: true });
    try {
      await api.patch("/admin/settings", this.data.form, { admin: true });
      util.toast("规则已保存");
    } catch (error) {
      this.handleError(error);
    } finally {
      this.setData({ saving: false });
    }
  },

  handleError(error) {
    util.toast(error.message || "操作失败", "error");
    if (error.statusCode === 401) {
      api.clearAdminSession();
      setTimeout(() => util.redirect("pages/admin-login/admin-login"), 600);
    }
  },
});
