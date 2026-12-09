const api = require("../../utils/api");
const util = require("../../utils/util");
const config = require("../../config/index");

Page({
  data: {
    loading: true,
    venue: null,
    dates: [],
    selectedDate: "",
    selectedAvailability: 0,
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
      const [venue, dateRows, settings] = await Promise.all([
        api.get("/public/venue"),
        api.get("/public/dates", { days: 7 }),
        api.get("/public/settings"),
      ]);
      const dates = dateRows.map((item) => ({
        ...item,
        ...util.dateParts(item.date),
      }));
      const selectedDate =
        this.data.selectedDate && dates.some((item) => item.date === this.data.selectedDate)
          ? this.data.selectedDate
          : dates[0] && dates[0].date;
      this.setData({
        loading: false,
        venue,
        dates,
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

  openMap() {
    const venue = this.data.venue || {};
    wx.openLocation({
      latitude: Number(venue.latitude) || config.venueLatitude,
      longitude: Number(venue.longitude) || config.venueLongitude,
      name: venue.name || "滨江足球馆",
      address: venue.navigationAddress || config.venueNavigationAddress,
      scale: 17,
    });
  },
});
