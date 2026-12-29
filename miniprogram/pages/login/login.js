const api = require("../../utils/api");
const util = require("../../utils/util");

Page({
  data: {
    nickname: "",
    phone: "",
    loading: true,
    saving: false,
  },

  async onLoad() {
    try {
      const me = await api.get("/me");
      this.setData({
        nickname: me.nickname,
        phone: me.phone,
        loading: false,
      });
    } catch (error) {
      this.setData({ loading: false });
      util.toast(error.message || "身份获取失败", "error");
    }
  },

  openAgreement() {
    util.go("pages/legal/legal", { type: "agreement" });
  },

  openPrivacy() {
    util.go("pages/legal/legal", { type: "privacy" });
  },

  input(event) {
    this.setData({ [event.currentTarget.dataset.field]: event.detail.value });
  },

  async save() {
    if (!this.data.nickname.trim()) return util.toast("请输入昵称", "error");
    if (this.data.phone && !/^1[3-9][0-9]{9}$/.test(this.data.phone)) {
      return util.toast("请输入有效手机号", "error");
    }
    this.setData({ saving: true });
    try {
      await api.patch("/me", {
        nickname: this.data.nickname,
        phone: this.data.phone,
      });
      util.toast("资料已保存");
      setTimeout(() => util.back(), 500);
    } catch (error) {
      util.toast(error.message || "保存失败", "error");
    } finally {
      this.setData({ saving: false });
    }
  },
});
