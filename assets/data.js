(function () {
  const STORAGE_KEY = "sideline_pitch_demo_v1";
  const VERSION = 7;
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
        "海口琼山滨江灯光球场，11 片场地全年开放。标准缓冲层草皮、专业照明和独立更衣区，让每周约球更省心。",
    };

    const pitchDefinitions = [
      ["A1", "A", "1-1", "vertical"],
      ["A2", "A", "1-2", "vertical"],
      ["A3", "A", "1-3", "vertical"],
      ["A4", "A", "1-4", "vertical"],
      ["B1", "B", "2号场", "horizontal"],
      ["B2", "B", "3号场", "horizontal"],
      ["B3", "B", "4号场", "horizontal"],
      ["C1", "C", "5-1", "horizontal"],
      ["C2", "C", "5-2", "horizontal"],
      ["C3", "C", "5-3", "horizontal"],
      ["C4", "C", "5-4", "horizontal"],
    ];
    const pitches = pitchDefinitions.map(([id, zone, sourceLabel, orientation]) => ({
      id,
      name: `${id} · 七人制`,
      shortName: id,
      type: "7人制",
      surface: "FIFA认证人造草",
      basePrice: 420,
      capacity: 14,
      status: "active",
      area: "50m × 30m",
      feature: `${sourceLabel}${orientation === "vertical" ? "竖放" : "横放"}`,
      zone,
      sourceLabel,
      orientation,
    }));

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

    const beverages = [
      {
        id: "BEV-WATER",
        name: "矿泉水",
        category: "饮用水",
        mark: "水",
        bottlePrice: 3,
        boxPrice: 60,
        unitsPerBox: 24,
        stock: 480,
        active: true,
        pinned: true,
      },
      {
        id: "BEV-SPORT",
        name: "运动饮料",
        category: "功能饮料",
        mark: "能",
        bottlePrice: 6,
        boxPrice: 132,
        unitsPerBox: 24,
        stock: 288,
        active: true,
        pinned: true,
      },
      {
        id: "BEV-COLA",
        name: "可乐",
        category: "碳酸饮料",
        mark: "乐",
        bottlePrice: 4,
        boxPrice: 90,
        unitsPerBox: 24,
        stock: 240,
        active: true,
        pinned: true,
      },
      {
        id: "BEV-TEA",
        name: "冰红茶",
        category: "茶饮料",
        mark: "茶",
        bottlePrice: 4,
        boxPrice: 84,
        unitsPerBox: 24,
        stock: 192,
        active: true,
        pinned: false,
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
      beverages,
      settings: {
        minDuration: 1,
        maxDuration: 3,
        refundHours: 12,
        autoCancelMinutes: 15,
        allowMultipleHours: true,
        maxPinnedBeverages: 3,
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
        restoreOrderBeverages(state, order);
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

  function findBeverage(state, beverageId) {
    return (state.beverages || []).find((beverage) => beverage.id === beverageId);
  }

  function normalizeBeverageLines(state, selections = []) {
    const merged = new Map();
    selections.forEach((line) => {
      const quantity = Math.floor(Number(line.quantity || 0));
      if (!line.beverageId || !["bottle", "box"].includes(line.unit) || quantity <= 0) return;
      const key = `${line.beverageId}:${line.unit}`;
      merged.set(key, (merged.get(key) || 0) + quantity);
    });

    const requestedByBeverage = new Map();
    const lines = [];
    for (const [key, quantity] of merged.entries()) {
      const [beverageId, unit] = key.split(":");
      const beverage = findBeverage(state, beverageId);
      if (!beverage || !beverage.active) throw new Error("所选饮品已下架，请重新选择");
      const bottleCount = quantity * (unit === "box" ? Number(beverage.unitsPerBox) : 1);
      const totalRequested = (requestedByBeverage.get(beverageId) || 0) + bottleCount;
      if (totalRequested > Number(beverage.stock || 0)) {
        throw new Error(`${beverage.name} 库存不足，请调整数量`);
      }
      requestedByBeverage.set(beverageId, totalRequested);
      const unitPrice = Number(unit === "box" ? beverage.boxPrice : beverage.bottlePrice);
      lines.push({
        beverageId,
        name: beverage.name,
        mark: beverage.mark,
        unit,
        unitLabel: unit === "box" ? `箱（${beverage.unitsPerBox}瓶）` : "瓶",
        quantity,
        bottleCount,
        unitPrice,
        amount: unitPrice * quantity,
      });
    }
    return {
      lines,
      bottleCounts: requestedByBeverage,
      amount: lines.reduce((sum, line) => sum + line.amount, 0),
    };
  }

  function deductBeverageStock(state, beverageCart) {
    for (const [beverageId, bottleCount] of beverageCart.bottleCounts.entries()) {
      const beverage = findBeverage(state, beverageId);
      if (beverage) beverage.stock = Math.max(0, Number(beverage.stock) - bottleCount);
    }
  }

  function restoreOrderBeverages(state, order) {
    (order.beverages || []).forEach((line) => {
      const beverage = findBeverage(state, line.beverageId);
      if (beverage) beverage.stock = Number(beverage.stock || 0) + Number(line.bottleCount || 0);
    });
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
      const courtAmount = normalizedTimes.reduce(
        (sum, time) => sum + Number(slots[time].price || pitch.basePrice),
        0
      );
      const beverageCart = normalizeBeverageLines(state, payload.beverages || []);
      const amount = courtAmount + beverageCart.amount;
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
        courtAmount,
        beverageAmount: beverageCart.amount,
        beverages: beverageCart.lines,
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

      deductBeverageStock(state, beverageCart);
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
        restoreOrderBeverages(state, order);
      } else if (order.status === "paid" && actor === "admin") {
        order.status = "refunded";
        order.note = `${order.note ? `${order.note}；` : ""}运营人员取消并退款`;
        releaseOrderSlots(state, order);
        restoreOrderBeverages(state, order);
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
        restoreOrderBeverages(state, order);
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

  function createBeverage(payload) {
    return mutate((state) => {
      const name = String(payload.name || "").trim();
      if (!name) throw new Error("请输入饮品名称");
      const bottlePrice = Number(payload.bottlePrice);
      const boxPrice = Number(payload.boxPrice);
      const unitsPerBox = Math.floor(Number(payload.unitsPerBox));
      const stock = Math.floor(Number(payload.stock));
      if (!Number.isFinite(bottlePrice) || bottlePrice < 0) throw new Error("瓶装价格不正确");
      if (!Number.isFinite(boxPrice) || boxPrice < 0) throw new Error("箱装价格不正确");
      if (!Number.isFinite(unitsPerBox) || unitsPerBox <= 0) throw new Error("每箱数量不正确");
      if (!Number.isFinite(stock) || stock < 0) throw new Error("库存数量不正确");
      const beverage = {
        id: `BEV-${Date.now().toString(36).toUpperCase()}`,
        name,
        category: String(payload.category || "其他饮品").trim(),
        mark: String(payload.mark || name.slice(0, 1)).trim().slice(0, 1),
        bottlePrice,
        boxPrice,
        unitsPerBox,
        stock,
        active: true,
      };
      state.beverages = state.beverages || [];
      state.beverages.push(beverage);
      return clone(beverage);
    });
  }

  function updateBeverage(id, payload) {
    return mutate((state) => {
      const beverage = findBeverage(state, id);
      if (!beverage) throw new Error("饮品不存在");
      const name = String(payload.name || "").trim();
      if (!name) throw new Error("请输入饮品名称");
      Object.assign(beverage, {
        name,
        category: String(payload.category || "其他饮品").trim(),
        mark: String(payload.mark || name.slice(0, 1)).trim().slice(0, 1),
        bottlePrice: Math.max(Number(payload.bottlePrice || 0), 0),
        boxPrice: Math.max(Number(payload.boxPrice || 0), 0),
        unitsPerBox: Math.max(Math.floor(Number(payload.unitsPerBox || 1)), 1),
        stock: Math.max(Math.floor(Number(payload.stock || 0)), 0),
      });
      return clone(beverage);
    });
  }

  function toggleBeverage(id) {
    return mutate((state) => {
      const beverage = findBeverage(state, id);
      if (!beverage) throw new Error("饮品不存在");
      beverage.active = !beverage.active;
      return clone(beverage);
    });
  }

  function toggleBeveragePin(id) {
    return mutate((state) => {
      const beverage = findBeverage(state, id);
      if (!beverage) throw new Error("饮品不存在");
      if (!beverage.active) throw new Error("请先上架饮品后再置顶");
      const pinnedCount = (state.beverages || []).filter(
        (item) => item.active && item.pinned
      ).length;
      const limit = Math.max(Number(state.settings?.maxPinnedBeverages || 3), 1);
      if (!beverage.pinned && pinnedCount >= limit) {
        throw new Error(`最多只能置顶 ${limit} 种饮品`);
      }
      beverage.pinned = !beverage.pinned;
      return clone(beverage);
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
      if (Object.prototype.hasOwnProperty.call(patch, "maxPinnedBeverages")) {
        const limit = Math.max(Number(state.settings.maxPinnedBeverages || 3), 1);
        (state.beverages || [])
          .filter((beverage) => beverage.active && beverage.pinned)
          .slice(limit)
          .forEach((beverage) => {
            beverage.pinned = false;
          });
      }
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
    createBeverage,
    updateBeverage,
    toggleBeverage,
    toggleBeveragePin,
    getTodayStats,
    getWeekTrend,
  };
})();
