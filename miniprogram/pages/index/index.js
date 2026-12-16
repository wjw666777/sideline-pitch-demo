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
    statusBarHeight: 20,
    navBarHeight: 44,
    headerHeight: 64,
    capsuleInset: 96,
    facilities: [
      { icon: "/assets/icons/facility-light.png", label: "夜间灯光" },
      { icon: "/assets/icons/facility-car.png", label: "免费停车" },
      { icon: "/assets/icons/facility-shower.png", label: "更衣淋浴" },
      { icon: "/assets/icons/facility-ball.png", label: "器材租赁" },
    ],
  },

  onLoad() {
    this.initNavigation();
    this.loadData();
  },

  onShow() {
    util.setTabBar(this, 0);
    if (this.loaded) this.loadData();
  },

  onPullDownRefresh() {
    this.loadData().finally(() => wx.stopPullDownRefresh());
  },

  initNavigation() {
    try {
      const windowInfo = wx.getWindowInfo
        ? wx.getWindowInfo()
        : wx.getSystemInfoSync();
      const menu = wx.getMenuButtonBoundingClientRect();
      const statusBarHeight = Number(windowInfo.statusBarHeight || 20);
      const navBarHeight = Math.max(
        (Number(menu.top) - statusBarHeight) * 2 + Number(menu.height),
        40
      );
      this.setData({
        statusBarHeight,
        navBarHeight,
        headerHeight: statusBarHeight + navBarHeight,
        capsuleInset: Math.max(
          Number(windowInfo.windowWidth) - Number(menu.left) + 8,
          88
        ),
      });
    } catch (error) {
      this.setData({ statusBarHeight: 20, navBarHeight: 44, headerHeight: 64, capsuleInset: 96 });
    }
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
