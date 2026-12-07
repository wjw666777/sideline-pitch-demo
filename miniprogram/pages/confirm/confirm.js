const api = require("../../utils/api");
const util = require("../../utils/util");

Page({
  data: {
    draft: null,
    name: "",
    phone: "",
    team: "",
    note: "",
    amountText: "",
    endTime: "",
    settings: {},
    submitting: false,
  },

  async onLoad() {
    const draft = util.readDraft();
    if (!draft) {
      util.toast("请先选择预约时段", "error");
      setTimeout(() => util.tab("pages/booking/booking"), 500);
      return;
    }
    const start = draft.times[0];
    const end = `${String(Number(start.slice(0, 2)) + draft.times.length).padStart(2, "0")}:00`;
    this.setData({
      draft,
      endTime: end,
      amountText: util.money(draft.amount),
    });
    try {
      const [me, settings] = await Promise.all([
        api.get("/me"),
        api.get("/public/settings"),
      ]);
      this.setData({
        name: me.nickname || "",
        phone: me.phone || "",
        settings,
      });
    } catch (error) {
      util.toast(error.message || "加载失败", "error");
    }
  },

  input(event) {
    this.setData({ [event.currentTarget.dataset.field]: event.detail.value });
  },

  async submit() {
    if (this.data.submitting) return;
    if (!this.data.name.trim()) return util.toast("请输入联系人", "error");
    if (!/^1[3-9][0-9]{9}$/.test(this.data.phone)) {
      return util.toast("请输入有效手机号", "error");
    }
    this.setData({ submitting: true });
    util.loading("正在锁定时段");
    try {
      const order = await api.post("/orders", {
        date: this.data.draft.date,
        pitchId: this.data.draft.pitchId,
        times: this.data.draft.times,
        customerName: this.data.name,
        customerPhone: this.data.phone,
        teamName: this.data.team,
        note: this.data.note,
      });
      util.clearDraft();
      util.saveActiveOrder(order.id);
      util.redirect("pages/payment/payment", { id: order.id });
    } catch (error) {
      util.toast(error.message || "提交失败", "error");
    } finally {
      util.hideLoading();
      this.setData({ submitting: false });
    }
  },
});
