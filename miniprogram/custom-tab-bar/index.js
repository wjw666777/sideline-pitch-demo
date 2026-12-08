Component({
  data: {
    active: 0,
    items: [
      {
        text: "首页",
        path: "/pages/index/index",
        icon: "/assets/icons/tab-home.png",
        activeIcon: "/assets/icons/tab-home-active.png",
      },
      {
        text: "订场",
        path: "/pages/booking/booking",
        icon: "/assets/icons/tab-calendar.png",
        activeIcon: "/assets/icons/tab-calendar-active.png",
      },
      {
        text: "订单",
        path: "/pages/orders/orders",
        icon: "/assets/icons/tab-orders.png",
        activeIcon: "/assets/icons/tab-orders-active.png",
      },
      {
        text: "我的",
        path: "/pages/profile/profile",
        icon: "/assets/icons/tab-profile.png",
        activeIcon: "/assets/icons/tab-profile-active.png",
      },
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
