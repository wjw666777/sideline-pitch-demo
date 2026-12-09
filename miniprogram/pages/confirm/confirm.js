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
    beverages: [],
    beverageLines: [],
    beverageSelectedCount: 0,
    beverageTotal: 0,
    beverageTotalText: "¥0",
    grandTotal: 0,
    grandTotalText: "¥0",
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
      grandTotal: Number(draft.amount),
      grandTotalText: util.money(draft.amount),
    });
    try {
      const [me, settings, beverages] = await Promise.all([
        api.get("/me"),
        api.get("/public/settings"),
        api.get("/public/beverages"),
      ]);
      const decoratedBeverages = beverages.map((beverage) => ({
        ...beverage,
        bottleQty: 0,
        boxQty: 0,
        bottlePriceText: util.money(beverage.bottlePrice),
        boxPriceText: util.money(beverage.boxPrice),
      }));
      const grandTotal = Number(draft.amount);
      this.setData({
        name: me.nickname || "",
        phone: me.phone || "",
        settings,
        beverages: decoratedBeverages,
        grandTotal,
        grandTotalText: util.money(grandTotal),
      });
    } catch (error) {
      util.toast(error.message || "加载失败", "error");
    }
  },

  input(event) {
    this.setData({ [event.currentTarget.dataset.field]: event.detail.value });
  },

  changeBeverage(event) {
    const index = Number(event.currentTarget.dataset.index);
    const unit = event.currentTarget.dataset.unit;
    const delta = Number(event.currentTarget.dataset.delta);
    const beverage = this.data.beverages[index];
    if (!beverage) return;
    const field = unit === "bottle" ? "bottleQty" : "boxQty";
    const current = Number(beverage[field] || 0);
    const next = Math.max(current + delta, 0);
    const otherBottles =
      Number(unit === "bottle" ? beverage.boxQty : beverage.bottleQty) *
      (unit === "bottle" ? beverage.unitsPerBox : 1);
    const nextBottles = next * (unit === "box" ? beverage.unitsPerBox : 1);
    if (delta > 0 && otherBottles + nextBottles > beverage.stock) {
      util.toast(`${beverage.name}库存不足`);
      return;
    }
    this.setData({ [`beverages[${index}].${field}`]: next });
    this.recalculateBeverages();
  },

  recalculateBeverages() {
    const lines = [];
    let amount = 0;
    this.data.beverages.forEach((beverage) => {
      if (beverage.bottleQty > 0) {
        lines.push({
          beverageId: beverage.id,
          unit: "bottle",
          quantity: beverage.bottleQty,
        });
        amount += beverage.bottleQty * beverage.bottlePrice;
      }
      if (beverage.boxQty > 0) {
        lines.push({
          beverageId: beverage.id,
          unit: "box",
          quantity: beverage.boxQty,
        });
        amount += beverage.boxQty * beverage.boxPrice;
      }
    });
    const grandTotal = Number(this.data.draft.amount) + amount;
    this.setData({
      beverageLines: lines,
      beverageSelectedCount: lines.length,
      beverageTotal: amount,
      beverageTotalText: util.money(amount),
      grandTotal,
      grandTotalText: util.money(grandTotal),
    });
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
        beverages: this.data.beverageLines,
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
