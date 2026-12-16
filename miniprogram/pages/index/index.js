const api = require("../../utils/api");
const util = require("../../utils/util");
const config = require("../../config/index");

Page({
  data: {
    loading: true,
    venue: null,
    availableCount: 0,
    today: "",
    announcement: "",
    phone: "",
    facilities: [
      { mark: "灯", label: "夜间灯光" },
      { mark: "停", label: "免费停车" },
      { mark: "浴", label: "更衣淋浴" },
      { mark: "球", label: "器材租赁" },
    ],
  },

  onLoad() {
    this.loadData();
  },

  onShow() {
    util.setTabBar(this, 0);
    if (this.loaded) this.loadData();
  },

  onPullDownRefresh() {
    this.loadData().finally(() => wx.stopPullDownRefresh());
  },

  async loadData() {
    if (!this.data.venue) this.setData({ loading: true });
    try {
      const [venue, dates, settings] = await Promise.all([
        api.get("/public/venue"),
        api.get("/public/dates", { days: 1 }),
        api.get("/public/settings"),
      ]);
      const today = (dates[0] && dates[0].date) || util.dateKey(new Date());
      this.loaded = true;
      this.setData({
        loading: false,
        venue,
        today,
        availableCount: Number((dates[0] && dates[0].available) || 0),
        announcement: settings.announcement || "",
        phone: venue.phone || settings.servicePhone || "",
      });
    } catch (error) {
      this.setData({ loading: false });
      util.toast(error.message || "加载失败", "error");
    }
  },

  openBooking() {
    const date = this.data.today || util.dateKey(new Date());
    getApp().globalData.bookingSelection = { date, time: "", pitchId: "", times: [] };
    getApp().globalData.bookingPreferredTime = "";
    util.tab("pages/booking/booking");
  },

  openEvening() {
    this.openBooking();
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

  callVenue() {
    util.dialPhone(this.data.phone);
  },
});
