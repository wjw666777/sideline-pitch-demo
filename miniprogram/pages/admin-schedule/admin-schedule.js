const api = require("../../utils/api");
const util = require("../../utils/util");

Page({
  data: {
    dates: [],
    selectedDate: "",
    pitches: [],
    loading: true,
  },

  onLoad() {
    const dates = Array.from({ length: 7 }, (_, index) => {
      const date = util.dateKey(util.addDays(new Date(), index));
      return { date, ...util.dateParts(date) };
    });
    this.setData({ dates, selectedDate: dates[0].date });
    this.loadSchedule();
  },

  async loadSchedule() {
    this.setData({ loading: true });
    try {
      const result = await api.get(
        "/admin/schedule",
        { date: this.data.selectedDate },
        { admin: true }
      );
      const pitchMap = result.pitches.map((pitch) => ({
        ...pitch,
        slots: result.slots
          .filter((slot) => slot.pitchId === pitch.id)
          .map((slot) => ({
            ...slot,
            statusText:
              slot.status === "booked"
                ? "已订"
                : slot.status === "held"
                  ? "待支付"
                  : slot.status === "closed"
                    ? "关闭"
                    : util.money(slot.price),
          })),
      }));
      this.setData({ loading: false, pitches: pitchMap });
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

  chooseDate(event) {
    this.setData({ selectedDate: event.currentTarget.dataset.date });
    this.loadSchedule();
  },

  async toggle(event) {
    const { pitchId, time } = event.currentTarget.dataset;
    try {
      await api.post(
        "/admin/slots/toggle",
        {
          date: this.data.selectedDate,
          pitchId,
          startTime: time,
        },
        { admin: true }
      );
      util.toast("排期状态已更新");
      this.loadSchedule();
    } catch (error) {
      this.handleError(error);
    }
  },
});
