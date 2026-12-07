const api = require("../../utils/api");
const util = require("../../utils/util");

Page({
  data: {
    form: null,
    loading: true,
    saving: false,
  },

  onLoad() {
    this.loadVenue();
  },

  async loadVenue() {
    try {
      const venue = await api.get("/admin/venue", {}, { admin: true });
      this.setData({
        loading: false,
        form: {
          name: venue.name,
          slogan: venue.slogan,
          address: venue.address,
          phone: venue.phone,
          openTime: venue.openTime,
          closeTime: venue.closeTime,
          description: venue.description,
        },
      });
    } catch (error) {
      this.setData({ loading: false });
      this.handleError(error);
    }
  },

  input(event) {
    this.setData({ [`form.${event.currentTarget.dataset.field}`]: event.detail.value });
  },

  async save() {
    this.setData({ saving: true });
    try {
      await api.patch("/admin/venue", this.data.form, { admin: true });
      util.toast("场馆信息已保存");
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
