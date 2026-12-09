Component({
  properties: {
    active: { type: String, value: "dashboard" },
  },
  data: {
    items: [
      { key: "dashboard", label: "总览", path: "/pages/admin-dashboard/admin-dashboard" },
      { key: "orders", label: "订单", path: "/pages/admin-orders/admin-orders" },
      { key: "schedule", label: "排期", path: "/pages/admin-schedule/admin-schedule" },
      { key: "pitches", label: "场地", path: "/pages/admin-pitches/admin-pitches" },
      { key: "beverages", label: "饮品", path: "/pages/admin-beverages/admin-beverages" },
      { key: "venue", label: "场馆", path: "/pages/admin-venue/admin-venue" },
      { key: "users", label: "用户", path: "/pages/admin-users/admin-users" },
      { key: "settings", label: "规则", path: "/pages/admin-settings/admin-settings" },
    ],
  },
  methods: {
    navigate(event) {
      const item = this.data.items.find(
        (entry) => entry.key === event.currentTarget.dataset.key
      );
      if (item && item.key !== this.data.active) wx.redirectTo({ url: item.path });
    },
  },
});
