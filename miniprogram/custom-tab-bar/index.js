Component({
  data: {
    active: 0,
    items: [
      { text: "首页", path: "/pages/index/index", icon: "home" },
      { text: "订场", path: "/pages/booking/booking", icon: "calendar" },
      { text: "订单", path: "/pages/orders/orders", icon: "orders" },
      { text: "我的", path: "/pages/profile/profile", icon: "profile" },
    ],
  },
  methods: {
    switchTab(event) {
      const { path, index } = event.currentTarget.dataset;
      if (index === this.data.active) return;
      wx.switchTab({ url: path });
    },
  },
});
