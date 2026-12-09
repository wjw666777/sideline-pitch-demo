(function () {
  const STORAGE_KEY = "sideline_pitch_demo_v1";
  const VERSION = 2;
  const HOURS = [
    "08:00",
    "09:00",
    "10:00",
    "11:00",
    "12:00",
    "13:00",
    "14:00",
    "15:00",
    "16:00",
    "17:00",
    "18:00",
    "19:00",
    "20:00",
    "21:00",
  ];

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function dateKey(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function parseDate(key) {
    const [year, month, day] = key.split("-").map(Number);
    return new Date(year, month - 1, day);
  }

  function addDays(date, amount) {
    const next = new Date(date);
    next.setDate(next.getDate() + amount);
    return next;
  }

  function minutesFromTime(time) {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  }

  function endTimeFor(start, slots) {
    const end = minutesFromTime(start) + slots * 60;
    return `${pad(Math.floor(end / 60))}:${pad(end % 60)}`;
  }

  function money(value) {
    return `¥${Number(value || 0).toLocaleString("zh-CN")}`;
  }

  function shortDate(key) {
    const date = parseDate(key);
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  }

  function weekday(key) {
    return ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][parseDate(key).getDay()];
  }

  function relativeDate(key) {
    const today = dateKey(new Date());
    const tomorrow = dateKey(addDays(new Date(), 1));
    if (key === today) return "今天";
    if (key === tomorrow) return "明天";
    return weekday(key);
  }

  function formatDateTime(iso) {
    const date = new Date(iso);
    return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function buildSchedule(pitches) {
    const schedule = {};
    const start = addDays(new Date(), -2);

    for (let dayIndex = 0; dayIndex < 15; dayIndex += 1) {
      const current = addDays(start, dayIndex);
      const key = dateKey(current);
      schedule[key] = {};
      const weekend = current.getDay() === 0 || current.getDay() === 6;

      pitches.forEach((pitch, pitchIndex) => {
        schedule[key][pitch.id] = {};
        HOURS.forEach((time, timeIndex) => {
          const hour = Number(time.slice(0, 2));
          const evening = hour >= 18;
          const seed = (dayIndex * 17 + pitchIndex * 11 + timeIndex * 7) % 13;
          let status = "available";
          if (seed === 0 && dayIndex > 1) status = "closed";
          if (seed === 2 || seed === 5 || seed === 8) status = "booked";
          const price = pitch.basePrice + (evening ? 100 : 0) + (weekend ? 40 : 0);

          schedule[key][pitch.id][time] = {
            status,
            price,
            orderId: null,
            note: status === "closed" ? "场地维护" : "",
          };
        });
      });
    }

    return schedule;
  }

  function createSeedState() {
    const venue = {
      name: "边线·足球公园",
      shortName: "边线球场",
      slogan: "灯光亮起，马上开球",
      address: "海口市琼山区滨江足球场",
      navigationAddress: "海南省海口市琼山区滨江路滨江足球馆",
      latitude: 19.9805601,
      longitude: 110.395066,
      distance: "距你 1.8km",
      phone: "0898-6680 1888",
      openTime: "08:00",
      closeTime: "23:00",
      rating: 4.9,
      reviewCount: 326,
      image: "../assets/images/pitch-hero.jpg",
      detailImage: "../assets/images/pitch-detail.jpg",
      nightImage: "../assets/images/stadium.jpg",
      tags: ["FIFA认证草", "夜间灯光", "免费停车", "更衣淋浴"],
      description:
        "海口琼山滨江灯光球场，6 片场地全年开放。标准缓冲层草皮、专业照明和独立更衣区，让每周约球更省心。",
    };

    const pitches = [
      {
        id: "A1",
        name: "A1 · 七人制",
        shortName: "A1",
        type: "7人制",
        surface: "FIFA认证人造草",
        basePrice: 420,
        capacity: 14,
        status: "active",
        area: "60 × 40m",
        feature: "边线灯光场",
      },
      {
        id: "A2",
        name: "A2 · 七人制",
        shortName: "A2",
        type: "7人制",
        surface: "FIFA认证人造草",
        basePrice: 420,
        capacity: 14,
        status: "active",
        area: "60 × 40m",
        feature: "近更衣区",
      },
      {
        id: "B1",
        name: "B1 · 五人制",
        shortName: "B1",
        type: "5人制",
        surface: "高弹人造草",
        basePrice: 280,
        capacity: 10,
        status: "active",
        area: "40 × 20m",
        feature: "围网场地",
      },
      {
        id: "B2",
        name: "B2 · 五人制",
        shortName: "B2",
        type: "5人制",
        surface: "高弹人造草",
        basePrice: 280,
        capacity: 10,
        status: "active",
        area: "40 × 20m",
        feature: "适合夜场",
      },
      {
        id: "C1",
        name: "C1 · 十一人制",
        shortName: "C1",
        type: "11人制",
        surface: "双色人造草",
        basePrice: 780,
        capacity: 22,
        status: "active",
        area: "100 × 64m",
        feature: "标准比赛场",
      },
      {
        id: "C2",
        name: "C2 · 十一人制",
        shortName: "C2",
        type: "11人制",
        surface: "双色人造草",
        basePrice: 780,
        capacity: 22,
        status: "maintenance",
        area: "100 × 64m",
        feature: "本周维护",
      },
    ];

    const schedule = buildSchedule(pitches);
    const today = dateKey(new Date());
    const tomorrow = dateKey(addDays(new Date(), 1));
    const dayAfter = dateKey(addDays(new Date(), 2));
    const threeDays = dateKey(addDays(new Date(), 3));
    const yesterday = dateKey(addDays(new Date(), -1));

    const users = [
      {
        id: "U1001",
        name: "方洲",
        phone: "13800138000",
        initials: "方",
        orders: 12,
        spend: 4680,
        joined: "2025-08-18",
        status: "正常",
      },
      {
        id: "U1002",
        name: "林向北",
        phone: "13788990021",
        initials: "林",
        orders: 8,
        spend: 3280,
        joined: "2025-09-02",
        status: "正常",
      },
      {
        id: "U1003",
        name: "陈子昂",
        phone: "13611882205",
        initials: "陈",
        orders: 21,
        spend: 8960,
        joined: "2025-06-11",
        status: "正常",
      },
      {
        id: "U1004",
        name: "许清和",
        phone: "13957683412",
        initials: "许",
        orders: 3,
        spend: 1120,
        joined: "2026-01-14",
        status: "正常",
      },
      {
        id: "U1005",
        name: "高远",
        phone: "18868452019",
        initials: "高",
        orders: 6,
        spend: 2460,
        joined: "2025-11-23",
        status: "正常",
      },
    ];

    function seedOrder(config, index) {
      const pitch = pitches.find((item) => item.id === config.pitchId);
      const slots = schedule[config.date]?.[config.pitchId];
      if (!pitch || !slots) return null;

      const reserved = config.reserve !== false;
      if (reserved) {
        config.times.forEach((time) => {
          if (slots[time]) {
            slots[time].status = config.status === "refunded" ? "available" : "booked";
            slots[time].orderId = `D${config.date.replaceAll("-", "")}${index + 1}`;
          }
        });
      }

      const amount = config.times.reduce((sum, time) => sum + (slots[time]?.price || pitch.basePrice), 0);
      return {
        id: `D${config.date.replaceAll("-", "")}${pad(index + 1)}`,
        orderNo: `SID${config.date.replaceAll("-", "")}${String(2601 + index)}`,
        venueName: venue.name,
        pitchId: pitch.id,
        pitchName: pitch.name,
        date: config.date,
        times: config.times,
        startTime: config.times[0],
        endTime: endTimeFor(config.times[0], config.times.length),
        amount,
        status: config.status,
        customer: {
          name: config.name,
          phone: config.phone,
          team: config.team,
        },
        paymentMethod: "微信支付",
        createdAt: config.createdAt || new Date().toISOString(),
        paidAt: ["paid", "refunding", "completed", "refunded"].includes(config.status)
          ? new Date().toISOString()
          : null,
        note: config.note || "",
        source: config.source || "小程序",
      };
    }

    const seededOrders = [
      {
        date: tomorrow,
        pitchId: "A1",
        times: ["18:00", "19:00"],
        status: "paid",
        name: "陈子昂",
        phone: "13611882205",
        team: "滨江星期六",
        note: "需要两套训练背心",
        createdAt: new Date(Date.now() - 23 * 60 * 1000).toISOString(),
      },
      {
        date: tomorrow,
        pitchId: "B2",
        times: ["20:00"],
        status: "pending",
        name: "许清和",
        phone: "13957683412",
        team: "运河联队",
        createdAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
      },
      {
        date: dayAfter,
        pitchId: "C1",
        times: ["19:00", "20:00"],
        status: "paid",
        name: "方洲",
        phone: "13800138000",
        team: "白鹭 FC",
        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      },
      {
        date: today,
        pitchId: "A2",
        times: ["17:00"],
        status: "paid",
        name: "林向北",
        phone: "13788990021",
        team: "向北队",
        createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
      },
      {
        date: threeDays,
        pitchId: "B1",
        times: ["21:00"],
        status: "refunding",
        name: "方洲",
        phone: "13800138000",
        team: "白鹭 FC",
        note: "队员临时出差，申请退款",
        createdAt: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString(),
      },
      {
        date: yesterday,
        pitchId: "C1",
        times: ["18:00", "19:00"],
        status: "completed",
        name: "方洲",
        phone: "13800138000",
        team: "白鹭 FC",
        createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
      },
      {
        date: yesterday,
        pitchId: "A1",
        times: ["20:00"],
        status: "cancelled",
        name: "方洲",
        phone: "13800138000",
        team: "白鹭 FC",
        reserve: false,
        createdAt: new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString(),
      },
    ]
      .map(seedOrder)
      .filter(Boolean);

    return {
      version: VERSION,
      updatedAt: new Date().toISOString(),
      venue,
      pitches,
      schedule,
      orders: seededOrders,
      users,
      settings: {
        minDuration: 1,
        maxDuration: 3,
        refundHours: 12,
        autoCancelMinutes: 15,
        allowMultipleHours: true,
        servicePhone: "0898-6680 1888",
        announcement: "雨天取消可全额退款，开赛前 12 小时可申请退款。",
      },
    };
  }

  let memoryState = null;

  function readStorage() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return memoryState;
    }
  }

  function writeStorage(state) {
    memoryState = clone(state);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      memoryState = clone(state);
    }
  }

  function notify(state) {
    window.dispatchEvent(new CustomEvent("pitch-store-change", { detail: clone(state) }));
  }

  function ensureFreshSchedule(state) {
    const today = new Date();
    const lastKey = dateKey(addDays(today, 12));
    if (!state.schedule[lastKey]) {
      const rebuilt = buildSchedule(state.pitches);
      Object.keys(rebuilt).forEach((key) => {
        if (!state.schedule[key]) state.schedule[key] = rebuilt[key];
      });
    }
  }

  function expirePendingOrders(state) {
    const limit = Number(state.settings?.autoCancelMinutes || 15);
    const cutoff = Date.now() - limit * 60 * 1000;
    let changed = false;
    state.orders.forEach((order) => {
      if (order.status === "pending" && new Date(order.createdAt).getTime() < cutoff) {
        order.status = "cancelled";
        order.note = `${order.note ? `${order.note}；` : ""}超时未支付，系统自动取消`;
        releaseOrderSlots(state, order);
        changed = true;
      }
    });
    return changed;
  }

  function load() {
    let state = readStorage();
    if (!state || state.version !== VERSION) {
      state = createSeedState();
      writeStorage(state);
      return clone(state);
    }
    ensureFreshSchedule(state);
    if (expirePendingOrders(state)) writeStorage(state);
    return clone(state);
  }

  function save(state, shouldNotify = true) {
    state.updatedAt = new Date().toISOString();
    writeStorage(state);
    if (shouldNotify) notify(state);
    return clone(state);
  }

  function mutate(callback) {
    const state = load();
    const result = callback(state);
    save(state);
    return result;
  }

  function orderId() {
    const timestamp = String(Date.now()).slice(-8);
    const random = String(Math.floor(Math.random() * 90) + 10);
    return `D${timestamp}${random}`;
  }

  function findPitch(state, pitchId) {
    return state.pitches.find((pitch) => pitch.id === pitchId);
  }

  function releaseOrderSlots(state, order) {
    order.times.forEach((time) => {
      const slot = state.schedule[order.date]?.[order.pitchId]?.[time];
      if (slot && (!slot.orderId || slot.orderId === order.id)) {
        slot.status = "available";
        slot.orderId = null;
      }
    });
  }

  function reserveSlots(state, order) {
    order.times.forEach((time) => {
      const slot = state.schedule[order.date]?.[order.pitchId]?.[time];
      if (slot) {
        slot.status = order.status === "pending" ? "held" : "booked";
        slot.orderId = order.id;
      }
    });
  }

  function getSlots(date, pitchId) {
    const state = load();
    return state.schedule[date]?.[pitchId] || {};
  }

  function getAvailability(date, pitchId) {
    const slots = getSlots(date, pitchId);
    const active = Object.entries(slots).filter(([time]) => {
      const current = new Date();
      const selected = parseDate(date);
      selected.setHours(Number(time.slice(0, 2)), Number(time.slice(3, 5)), 0, 0);
      return selected > current;
    });
    return {
      available: active.filter(([, slot]) => slot.status === "available").length,
      total: active.length,
    };
  }

  function createOrder(payload) {
    return mutate((state) => {
      const pitch = findPitch(state, payload.pitchId);
      if (!pitch) throw new Error("没有找到所选场地");

      const normalizedTimes = [...new Set(payload.times)].sort();
      if (!normalizedTimes.length) throw new Error("请先选择预约时段");
      if (normalizedTimes.length > state.settings.maxDuration) {
        throw new Error(`单次最多预约 ${state.settings.maxDuration} 小时`);
      }

      const slots = state.schedule[payload.date]?.[payload.pitchId] || {};
      const unavailable = normalizedTimes.find((time) => slots[time]?.status !== "available");
      if (unavailable) throw new Error(`${unavailable} 场次刚刚被预订，请重新选择`);

      const id = orderId();
      const amount = normalizedTimes.reduce((sum, time) => sum + Number(slots[time].price || pitch.basePrice), 0);
      const order = {
        id,
        orderNo: `SID${id.slice(1)}`,
        venueName: state.venue.name,
        pitchId: pitch.id,
        pitchName: pitch.name,
        date: payload.date,
        times: normalizedTimes,
        startTime: normalizedTimes[0],
        endTime: endTimeFor(normalizedTimes[0], normalizedTimes.length),
        amount,
        status: "pending",
        customer: {
          name: String(payload.name || "").trim(),
          phone: String(payload.phone || "").trim(),
          team: String(payload.team || "").trim(),
        },
        paymentMethod: "微信支付",
        createdAt: new Date().toISOString(),
        paidAt: null,
        note: String(payload.note || "").trim(),
        source: "小程序",
      };

      reserveSlots(state, order);
      state.orders.unshift(order);
      return clone(order);
    });
  }

  function payOrder(id) {
    return mutate((state) => {
      const order = state.orders.find((item) => item.id === id);
      if (!order || order.status !== "pending") throw new Error("订单当前无法支付");
      order.status = "paid";
      order.paidAt = new Date().toISOString();
      reserveSlots(state, order);
      return clone(order);
    });
  }

  function cancelOrder(id, actor = "user") {
    return mutate((state) => {
      const order = state.orders.find((item) => item.id === id);
      if (!order) throw new Error("订单不存在");
      if (order.status === "pending") {
        order.status = "cancelled";
        releaseOrderSlots(state, order);
      } else if (order.status === "paid" && actor === "admin") {
        order.status = "refunded";
        order.note = `${order.note ? `${order.note}；` : ""}运营人员取消并退款`;
        releaseOrderSlots(state, order);
      } else {
        throw new Error("该订单需要走退款流程");
      }
      return clone(order);
    });
  }

  function requestRefund(id) {
    return mutate((state) => {
      const order = state.orders.find((item) => item.id === id);
      if (!order || order.status !== "paid") throw new Error("该订单当前无法申请退款");
      order.status = "refunding";
      return clone(order);
    });
  }

  function resolveRefund(id, approve) {
    return mutate((state) => {
      const order = state.orders.find((item) => item.id === id);
      if (!order || order.status !== "refunding") throw new Error("订单不在退款处理中");
      if (approve) {
        order.status = "refunded";
        releaseOrderSlots(state, order);
      } else {
        order.status = "paid";
      }
      return clone(order);
    });
  }

  function completeOrder(id) {
    return mutate((state) => {
      const order = state.orders.find((item) => item.id === id);
      if (!order || order.status !== "paid") throw new Error("只有待使用订单可以核销");
      order.status = "completed";
      return clone(order);
    });
  }

  function toggleSlot(date, pitchId, time) {
    return mutate((state) => {
      const slot = state.schedule[date]?.[pitchId]?.[time];
      if (!slot) throw new Error("排期不存在");
      if (slot.status === "booked" || slot.status === "held") {
        throw new Error("已被预订的时段不能关闭");
      }
      if (slot.status === "closed") {
        slot.status = "available";
        slot.note = "";
      } else {
        slot.status = "closed";
        slot.note = "后台关闭";
      }
      return clone(slot);
    });
  }

  function updatePitch(id, patch) {
    return mutate((state) => {
      const pitch = findPitch(state, id);
      if (!pitch) throw new Error("场地不存在");
      Object.assign(pitch, patch);

      Object.keys(state.schedule).forEach((date) => {
        Object.entries(state.schedule[date][id] || {}).forEach(([time, slot]) => {
          const hour = Number(time.slice(0, 2));
          const weekend = [0, 6].includes(parseDate(date).getDay());
          if (slot.status === "available") {
            slot.price = Number(pitch.basePrice) + (hour >= 18 ? 100 : 0) + (weekend ? 40 : 0);
          }
        });
      });

      return clone(pitch);
    });
  }

  function updateVenue(patch) {
    return mutate((state) => {
      Object.assign(state.venue, patch);
      return clone(state.venue);
    });
  }

  function updateSettings(patch) {
    return mutate((state) => {
      Object.assign(state.settings, patch);
      return clone(state.settings);
    });
  }

  function reset() {
    const state = createSeedState();
    save(state);
    return clone(state);
  }

  function getTodayStats(state = load()) {
    const today = dateKey(new Date());
    const todayOrders = state.orders.filter((order) => order.date === today);
    const paidOrders = state.orders.filter((order) =>
      ["paid", "refunding", "completed"].includes(order.status)
    );
    const revenue = paidOrders.reduce((sum, order) => sum + order.amount, 0);
    let used = 0;
    let total = 0;
    Object.values(state.schedule[today] || {}).forEach((slots) => {
      Object.values(slots).forEach((slot) => {
        total += 1;
        if (["booked", "held"].includes(slot.status)) used += 1;
      });
    });
    return {
      todayOrders: todayOrders.length,
      revenue,
      occupancy: total ? Math.round((used / total) * 100) : 0,
      newUsers: 4,
      refunding: state.orders.filter((order) => order.status === "refunding").length,
    };
  }

  function getWeekTrend(state = load()) {
    return Array.from({ length: 7 }, (_, index) => {
      const day = addDays(new Date(), index - 6);
      const key = dateKey(day);
      const orders = state.orders.filter((order) => order.date === key);
      return {
        key,
        label: weekday(key).replace("周", ""),
        orders: orders.length,
        revenue: orders.reduce((sum, order) => sum + order.amount, 0),
      };
    });
  }

  window.PitchStore = {
    STORAGE_KEY,
    HOURS,
    dateKey,
    parseDate,
    addDays,
    endTimeFor,
    money,
    shortDate,
    weekday,
    relativeDate,
    formatDateTime,
    load,
    save,
    reset,
    getSlots,
    getAvailability,
    createOrder,
    payOrder,
    cancelOrder,
    requestRefund,
    resolveRefund,
    completeOrder,
    toggleSlot,
    updatePitch,
    updateVenue,
    updateSettings,
    getTodayStats,
    getWeekTrend,
  };
})();
