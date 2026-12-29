(function () {
  const config = window.SIDELINE_ADMIN_CONFIG || {};
  const API_BASE = String(config.apiBase || "").replace(/\/+$/, "");
  const TOKEN_KEY = "sideline_admin_token";
  const ADMIN_KEY = "sideline_admin_profile";

  class AdminApiError extends Error {
    constructor(message, code = "", status = 0) {
      super(message);
      this.name = "AdminApiError";
      this.code = code;
      this.status = status;
    }
  }

  function token() {
    return sessionStorage.getItem(TOKEN_KEY) || "";
  }

  function adminProfile() {
    try {
      const raw = sessionStorage.getItem(ADMIN_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function setSession(data) {
    sessionStorage.setItem(TOKEN_KEY, data.token);
    sessionStorage.setItem(ADMIN_KEY, JSON.stringify(data.admin || {}));
  }

  function clearSession() {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(ADMIN_KEY);
    sessionStorage.removeItem("sideline_admin_session");
  }

  async function request(path, options = {}) {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    const currentToken = token();
    if (currentToken) headers.Authorization = `Bearer ${currentToken}`;

    let response;
    try {
      response = await fetch(`${API_BASE}${path}`, {
        method: options.method || "GET",
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
      });
    } catch (error) {
      throw new AdminApiError("无法连接后端服务，请检查网络或 API 地址配置");
    }

    let payload = null;
    try {
      payload = await response.json();
    } catch (error) {
      payload = null;
    }

    const message =
      payload && payload.error && payload.error.message
        ? payload.error.message
        : `请求失败（${response.status}）`;
    if (response.status === 401) {
      clearSession();
      throw new AdminApiError(message || "登录已失效，请重新登录", "ADMIN_LOGIN_REQUIRED", 401);
    }
    if (!response.ok || !payload || payload.ok !== true) {
      throw new AdminApiError(
        message,
        payload && payload.error ? payload.error.code : "",
        response.status
      );
    }
    return payload.data;
  }

  function query(params) {
    const search = new URLSearchParams();
    Object.entries(params || {}).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        search.set(key, String(value));
      }
    });
    const text = search.toString();
    return text ? `?${text}` : "";
  }

  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function dateKey(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function weekdayOf(dateText) {
    const [year, month, day] = String(dateText).split("-").map(Number);
    return ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][
      new Date(year, month - 1, day).getDay()
    ];
  }

  function formatDateTime(value) {
    if (!value) return "-";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  // 后端排期只返回占用状态，这里转换成后台排期组件使用的 bookings/occupiedUnits 结构。
  function adaptSlot(slot) {
    const units = slot.status === "booked" ? 2 : slot.status === "held" ? 1 : 0;
    const bookings = Array.from({ length: units }, () => ({
      orderId: slot.orderId,
      mode: "half",
      status: slot.status === "held" ? "held" : "booked",
    }));
    return {
      status: slot.status === "held" ? "partial" : slot.status,
      rawStatus: slot.status,
      price: Number(slot.price || 0),
      fullPrice: Number(slot.fullPrice || slot.price || 0),
      halfPrice: Number(slot.halfPrice || 0),
      startTime: slot.startTime,
      note: slot.note || "",
      orderId: slot.orderId || null,
      bookings,
    };
  }

  function adaptOrder(order) {
    const customer = order.customer || {};
    return {
      ...order,
      times: [order.startTime],
      customer: {
        ...customer,
        name: customer.name || "微信球友",
        phone: customer.phone || "",
      },
    };
  }

  function adaptVenue(venue) {
    return {
      ...venue,
      openTime: venue.openTime || venue.open_time || "08:00",
      closeTime: venue.closeTime || venue.close_time || "23:00",
      rating: Number(venue.rating || 4.9),
      distance: "距你 1.8km",
      description: venue.description || "",
    };
  }

  function adaptUsers(rows) {
    return (rows || []).map((user) => {
      const name = user.nickname || "微信球友";
      return {
        id: user.id,
        name,
        phone: user.phone || "未绑定",
        initials: name.slice(0, 1),
        orders: Number(user.orderCount || 0),
        spend: Number(user.spend || 0),
        joined: formatDateTime(user.joinedAt),
        status: "正常",
      };
    });
  }

  function adaptSettings(settings) {
    return {
      minDuration: Number(settings.minDuration || 1),
      maxDuration: Number(settings.maxDuration || 1),
      refundHours: Number(settings.refundHours ?? 12),
      autoCancelMinutes: Number(settings.autoCancelMinutes || 15),
      allowMultipleHours: Boolean(settings.allowMultipleHours),
      maxPinnedBeverages: Math.max(Number(settings.maxPinnedBeverages || 1), 1),
      announcement: settings.announcement || "",
      servicePhone: settings.servicePhone || "",
    };
  }

  async function loadState(options = {}) {
    const scheduleDate = options.scheduleDate || dateKey(new Date());
    const today = dateKey(new Date());
    const scheduleDates = [...new Set([today, scheduleDate])];
    const ordersQuery = {
      status: options.orderStatus || "all",
      search: options.orderSearch || "",
      page: options.orderPage || 1,
      limit: options.orderLimit || 20,
    };
    const userSearch = options.userSearch || "";

    const [
      dashboard,
      recentOrders,
      ordersPageRaw,
      pitches,
      beverages,
      venue,
      users,
      settings,
      ...scheduleResults
    ] = await Promise.all([
      request("/api/admin/dashboard"),
      request("/api/admin/orders?status=all&page=1&limit=100"),
      request(`/api/admin/orders${query(ordersQuery)}`),
      request("/api/admin/pitches"),
      request("/api/admin/beverages"),
      request("/api/admin/venue"),
      request(`/api/admin/users${query({ search: userSearch })}`),
      request("/api/admin/settings"),
      ...scheduleDates.map((date) => request(`/api/admin/schedule${query({ date })}`)),
    ]);

    const schedule = {};
    scheduleResults.forEach((result) => {
      const day = { ...(schedule[result.date] || {}) };
      (result.pitches || []).forEach((pitch) => {
        day[pitch.id] = day[pitch.id] || {};
      });
      (result.slots || []).forEach((slot) => {
        if (!day[slot.pitchId]) day[slot.pitchId] = {};
        day[slot.pitchId][slot.startTime] = adaptSlot(slot);
      });
      schedule[result.date] = day;
    });

    const ordersPage = {
      items: (ordersPageRaw.items || []).map(adaptOrder),
      total: Number(ordersPageRaw.total || 0),
      page: Number(ordersPageRaw.page || 1),
      limit: Number(ordersPageRaw.limit || 20),
    };

    return {
      updatedAt: new Date().toISOString(),
      dashboard: {
        ...dashboard,
        trend: (dashboard.trend || []).map((item) => ({
          ...item,
          key: item.date,
          label: weekdayOf(item.date).replace("周", ""),
        })),
      },
      venue: adaptVenue(venue),
      pitches: (pitches || []).map((pitch) => ({
        ...pitch,
        type: pitch.type || "",
        feature: pitch.feature || "",
      })),
      schedule,
      orders: (recentOrders.items || []).map(adaptOrder),
      ordersPage,
      users: adaptUsers(users),
      beverages: (beverages || []).map((beverage) => ({
        ...beverage,
        bottlePrice: Number(beverage.bottlePrice || 0),
        boxPrice: Number(beverage.boxPrice || 0),
        unitsPerBox: Number(beverage.unitsPerBox || 1),
        stock: Number(beverage.stock || 0),
      })),
      settings: adaptSettings(settings),
    };
  }

  window.AdminAPI = {
    token,
    adminProfile,
    clearSession,
    request,
    login: async (username, password) => {
      const data = await request("/api/admin/login", {
        method: "POST",
        body: { username, password },
      });
      setSession(data);
      return data.admin;
    },
    getDashboard: () => request("/api/admin/dashboard"),
    getOrders: (params) => request(`/api/admin/orders${query(params)}`),
    getOrder: (id) => request(`/api/admin/orders/${encodeURIComponent(id)}`),
    confirmPayment: (id) =>
      request(`/api/admin/orders/${encodeURIComponent(id)}/confirm-payment`, { method: "POST" }),
    completeOrder: (id, payload) =>
      request(`/api/admin/orders/${encodeURIComponent(id)}/complete`, {
        method: "POST",
        body: payload || {},
      }),
    cancelOrder: (id) =>
      request(`/api/admin/orders/${encodeURIComponent(id)}/cancel`, { method: "POST" }),
    approveRefund: (orderId) =>
      request(`/api/admin/refunds/${encodeURIComponent(orderId)}/approve`, { method: "POST" }),
    rejectRefund: (orderId) =>
      request(`/api/admin/refunds/${encodeURIComponent(orderId)}/reject`, { method: "POST" }),
    toggleSlot: (payload) =>
      request("/api/admin/slots/toggle", { method: "POST", body: payload }),
    updatePitch: (id, payload) =>
      request(`/api/admin/pitches/${encodeURIComponent(id)}`, { method: "PATCH", body: payload }),
    createBeverage: (payload) =>
      request("/api/admin/beverages", { method: "POST", body: payload }),
    updateBeverage: (id, payload) =>
      request(`/api/admin/beverages/${encodeURIComponent(id)}`, { method: "PATCH", body: payload }),
    toggleBeverage: (id) =>
      request(`/api/admin/beverages/${encodeURIComponent(id)}/toggle-active`, { method: "POST" }),
    toggleBeveragePin: (id) =>
      request(`/api/admin/beverages/${encodeURIComponent(id)}/toggle-pin`, { method: "POST" }),
    updateVenue: (payload) => request("/api/admin/venue", { method: "PATCH", body: payload }),
    updateSettings: (payload) => request("/api/admin/settings", { method: "PATCH", body: payload }),
    getUsers: (search) => request(`/api/admin/users${query({ search })}`),
    changePassword: (payload) =>
      request("/api/admin/password", { method: "POST", body: payload }),
    loadState,
  };
})();
