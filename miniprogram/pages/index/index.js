const api = require("../../utils/api");
const util = require("../../utils/util");

Page({
  data: {
    loading: true,
    venue: null,
    dates: [],
    selectedDate: "",
    selectedAvailability: 0,
    types: [
      { type: "5人制", count: "5", label: "五人制灯光场", price: 0 },
      { type: "7人制", count: "7", label: "七人制灯光场", price: 0 },
      { type: "11人制", count: "11", label: "十一人标准场", price: 0 },
    ],
    facilities: ["夜间灯光", "免费停车", "更衣淋浴", "器材租赁"],
  },

  onLoad() {
    this.loadData();
  },

  onShow() {
    util.setTabBar(this, 0);
  },

  onPullDownRefresh() {
    this.loadData().finally(() => wx.stopPullDownRefresh());
  },

  async loadData() {
    this.setData({ loading: true });
    try {
      const [venue, dateRows, settings, pitches] = await Promise.all([
        api.get("/public/venue"),
        api.get("/public/dates", { days: 7 }),
        api.get("/public/settings"),
        api.get("/public/pitches", { date: util.dateKey(new Date()) }).catch(() => []),
      ]);
      const dates = dateRows.map((item) => ({
        ...item,
        ...util.dateParts(item.date),
      }));
      const selectedDate =
        this.data.selectedDate && dates.some((item) => item.date === this.data.selectedDate)
          ? this.data.selectedDate
          : dates[0] && dates[0].date;
      const minPrices = {};
      pitches.forEach((pitch) => {
        if (pitch.minPrice != null) {
          minPrices[pitch.type] =
            minPrices[pitch.type] == null ? pitch.minPrice : Math.min(minPrices[pitch.type], pitch.minPrice);
        }
      });
      const types = this.data.types.map((item) => ({
        ...item,
        price: minPrices[item.type] || 0,
      }));
      this.setData({
        loading: false,
        venue,
        dates,
        types,
        selectedDate,
        selectedAvailability:
          (dates.find((item) => item.date === selectedDate) || {}).available || 0,
        announcement: settings.announcement,
      });
    } catch (error) {
      this.setData({ loading: false });
      util.toast(error.message || "加载失败", "error");
    }
  },

  chooseDate(event) {
    const date = event.currentTarget.dataset.date;
    const selected = this.data.dates.find((item) => item.date === date);
    this.setData({
      selectedDate: date,
      selectedAvailability: selected ? selected.available : 0,
    });
  },

  openBooking() {
    const app = getApp();
    app.globalData.bookingSelection = {
      date: this.data.selectedDate,
      pitchId: "",
      times: [],
    };
    app.globalData.bookingType = "全部";
    util.tab("pages/booking/booking");
  },

  openType(event) {
    const app = getApp();
    app.globalData.bookingSelection = {
      date: this.data.selectedDate,
      pitchId: "",
      times: [],
    };
    app.globalData.bookingType = event.currentTarget.dataset.type;
    util.tab("pages/booking/booking");
  },
});
