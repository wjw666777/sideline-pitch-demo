const api = require("../../utils/api");
const util = require("../../utils/util");

Page({
  data: {
    pitches: [],
    loading: true,
  },

  onLoad() {
    this.loadPitches();
  },

  async loadPitches() {
    try {
      const pitches = await api.get("/admin/pitches", {}, { admin: true });
      this.setData({ loading: false, pitches });
    } catch (error) {
      this.setData({ loading: false });
      this.handleError(error);
    }
  },

  input(event) {
    const index = Number(event.currentTarget.dataset.index);
    const field = event.currentTarget.dataset.field;
    this.setData({ [`pitches[${index}].${field}`]: event.detail.value });
  },

  statusChange(event) {
    const index = Number(event.currentTarget.dataset.index);
    this.setData({
      [`pitches[${index}].status`]: event.detail.value ? "active" : "maintenance",
    });
  },

  async save(event) {
    const index = Number(event.currentTarget.dataset.index);
    const pitch = this.data.pitches[index];
    try {
      await api.patch(
        `/admin/pitches/${pitch.id}`,
        {
          ...pitch,
          basePrice: Number(pitch.basePrice),
          capacity: Number(pitch.capacity),
        },
        { admin: true }
      );
      util.toast("场地已保存");
      this.loadPitches();
    } catch (error) {
      this.handleError(error);
    }
  },

  handleError(error) {
    util.toast(error.message || "保存失败", "error");
    if (error.statusCode === 401) {
      api.clearAdminSession();
      setTimeout(() => util.redirect("pages/admin-login/admin-login"), 600);
    }
  },
});
