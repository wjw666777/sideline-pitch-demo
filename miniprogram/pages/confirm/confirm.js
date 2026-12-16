const api = require("../../utils/api");
const util = require("../../utils/util");

Page({
  data: {
    draft: null,
    joinedHalf: false,
    mode: "half",
    modeText: "半场",
    endTime: "",
    amountText: "¥0",
    courtAmount: 0,
    form: {
      name: "",
      phone: "",
      team: "",
      teamLevel: "中等",
      jerseyColor: "白色",
      playerCount: "",
      team2: "",
      team2Level: "中等",
      team2JerseyColor: "白色",
      team2PlayerCount: "",
      team2ContactName: "",
      team2ContactPhone: "",
      note: "",
    },
    teamLevels: [
      { value: "娱乐", hint: "轻松约球" },
      { value: "中等", hint: "稳定配合" },
      { value: "强队", hint: "对抗强度高" },
    ],
    jerseyOptions: [
      { value: "白色", tone: "#f8f7f0" },
      { value: "黑色", tone: "#1b2520" },
      { value: "绿色", tone: "#2f7d56" },
      { value: "红色", tone: "#d94b43" },
      { value: "蓝色", tone: "#3f6fba" },
      { value: "黄色", tone: "#e9c447" },
    ],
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
    const mode = draft.mode === "full" ? "full" : "half";
    draft.mode = mode;
    draft.amount =
      mode === "full" ? Number(draft.fullPrice) : Number(draft.halfPrice);
    this.setData({
      draft,
      joinedHalf: Boolean(draft.joinedHalf),
      mode,
      modeText: util.modeLabel(mode),
      endTime: draft.endTime || "",
      amountText: util.money(draft.amount),
      courtAmount: Number(draft.amount),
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
        boxQty: 0,
        boxPriceText: util.money(beverage.boxPrice),
        image:
          beverage.image ||
          (beverage.id === "BEV-WATER" ? "/assets/images/water-box.png" : ""),
      }));
      this.setData({
        settings,
        beverages: decoratedBeverages,
        "form.name": me.nickname && me.nickname !== "微信球友" ? me.nickname : "",
        "form.phone": me.phone || "",
        "form.playerCount": String(draft.pitchCapacity || ""),
        "form.team2PlayerCount": String(draft.pitchCapacity || ""),
      });
      this.recalculateTotals();
    } catch (error) {
      util.toast(error.message || "加载失败", "error");
    }
  },

  input(event) {
    const field = event.currentTarget.dataset.field;
    this.setData({ [`form.${field}`]: event.detail.value });
  },

  switchMode(event) {
    if (this.data.joinedHalf || !this.data.draft) return;
    const mode = event.currentTarget.dataset.mode === "full" ? "full" : "half";
    if (mode === this.data.mode) return;
    const draft = {
      ...this.data.draft,
      mode,
      amount:
        mode === "full"
          ? Number(this.data.draft.fullPrice)
          : Number(this.data.draft.halfPrice),
    };
    util.writeDraft(draft);
    this.setData({
      draft,
      mode,
      modeText: util.modeLabel(mode),
      amountText: util.money(draft.amount),
      courtAmount: Number(draft.amount),
    });
    this.recalculateTotals();
  },

  chooseLevel(event) {
    const team = event.currentTarget.dataset.team;
    const value = event.currentTarget.dataset.value;
    this.setData({ [`form.${team}Level`]: value });
  },

  chooseJersey(event) {
    const team = event.currentTarget.dataset.team;
    const value = event.currentTarget.dataset.value;
    const field = team === "team" ? "jerseyColor" : `${team}JerseyColor`;
    this.setData({ [`form.${field}`]: value });
  },

  changeBeverage(event) {
    const index = Number(event.currentTarget.dataset.index);
    const delta = Number(event.currentTarget.dataset.delta);
    const beverage = this.data.beverages[index];
    if (!beverage) return;
    const next = Math.max(Number(beverage.boxQty || 0) + delta, 0);
    if (
      delta > 0 &&
      next * Number(beverage.unitsPerBox) > Number(beverage.stock || 0)
    ) {
      util.toast(`${beverage.name}库存不足`);
      return;
    }
    this.setData({ [`beverages[${index}].boxQty`]: next });
    this.recalculateBeverages();
  },

  recalculateBeverages() {
    const lines = [];
    let amount = 0;
    this.data.beverages.forEach((beverage) => {
      const quantity = Number(beverage.boxQty || 0);
      if (quantity > 0) {
        lines.push({ beverageId: beverage.id, unit: "box", quantity });
        amount += quantity * Number(beverage.boxPrice);
      }
    });
    this.setData({
      beverageLines: lines,
      beverageSelectedCount: lines.length,
      beverageTotal: amount,
      beverageTotalText: util.money(amount),
    });
    this.recalculateTotals(amount);
  },

  recalculateTotals(beverageTotal = this.data.beverageTotal) {
    const grandTotal = Number(this.data.draft ? this.data.draft.amount : 0) + beverageTotal;
    this.setData({
      grandTotal,
      grandTotalText: util.money(grandTotal),
    });
  },

  validate() {
    const form = this.data.form;
    if (!form.name.trim()) return "请输入联系人";
    if (!/^1[3-9][0-9]{9}$/.test(form.phone)) return "请输入有效手机号";
    if (!form.team.trim()) return "请填写球队名称";
    if (this.data.mode === "full") {
      if (!form.team2.trim()) return "请填写客队名称";
      if (form.team.trim() === form.team2.trim()) return "主队和客队名称不能相同";
      if (form.team2ContactPhone && !/^1[3-9][0-9]{9}$/.test(form.team2ContactPhone)) {
        return "请输入有效的客队联系人手机号";
      }
    }
    return "";
  },

  async submit() {
    if (this.data.submitting || !this.data.draft) return;
    const error = this.validate();
    if (error) {
      util.toast(error, "error");
      return;
    }
    const draft = this.data.draft;
    const form = this.data.form;
    const mode = draft.mode === "full" ? "full" : "half";
    const payload = {
      date: draft.date,
      pitchId: draft.pitchId,
      time: draft.time || draft.times[0],
      times: [draft.time || draft.times[0]],
      mode,
      customerName: form.name.trim(),
      customerPhone: form.phone,
      team: form.team.trim(),
      teamLevel: form.teamLevel,
      jerseyColor: form.jerseyColor,
      playerCount: Number(form.playerCount || 0),
      note: form.note.trim(),
      beverages: this.data.beverageLines,
    };
    if (mode === "full") {
      Object.assign(payload, {
        team2: form.team2.trim(),
        team2Level: form.team2Level,
        team2JerseyColor: form.team2JerseyColor,
        team2PlayerCount: Number(form.team2PlayerCount || 0),
        team2ContactName: form.team2ContactName.trim(),
        team2ContactPhone: form.team2ContactPhone.trim(),
      });
    }
    this.setData({ submitting: true });
    util.loading("正在锁定时段");
    try {
      const order = await api.post("/orders", payload);
      util.clearDraft();
      util.saveActiveOrder(order.id);
      util.redirect("pages/payment/payment", { id: order.id });
    } catch (failure) {
      util.toast(failure.message || "提交失败", "error");
    } finally {
      util.hideLoading();
      this.setData({ submitting: false });
    }
  },
});
