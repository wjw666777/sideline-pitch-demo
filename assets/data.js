(function () {
  const STORAGE_KEY = "sideline_pitch_demo_v1";
  const VERSION = 14;
  const SESSIONS = {
    weekday: [
      { start: "17:00", end: "19:00", fullPrice: 600, halfPrice: 300 },
      { start: "19:00", end: "21:00", fullPrice: 700, halfPrice: 350 },
      { start: "21:00", end: "23:00", fullPrice: 600, halfPrice: 300 },
    ],
    weekend: [
      { start: "16:00", end: "18:00", fullPrice: 600, halfPrice: 300 },
      { start: "18:00", end: "20:00", fullPrice: 700, halfPrice: 350 },
      { start: "20:00", end: "22:00", fullPrice: 700, halfPrice: 350 },
    ],
  };
  const SESSION_STARTS = ["16:00", "17:00", "18:00", "19:00", "20:00", "21:00"];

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

  function sessionsForDate(key) {
    const day = parseDate(key).getDay();
    return clone([0, 6].includes(day) ? SESSIONS.weekend : SESSIONS.weekday);
  }

  function sessionForDate(key, start) {
    return sessionsForDate(key).find((session) => session.start === start) || null;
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
      const sessions = sessionsForDate(key);

      pitches.forEach((pitch, pitchIndex) => {
        schedule[key][pitch.id] = {};
        sessions.forEach((session, sessionIndex) => {
          const seed = (dayIndex * 17 + pitchIndex * 11 + sessionIndex * 7) % 13;
          let status = "available";
          if (seed === 0 && dayIndex > 1) status = "closed";

          schedule[key][pitch.id][session.start] = {
            status,
            price: session.fullPrice,
            fullPrice: session.fullPrice,
            halfPrice: session.halfPrice,
            startTime: session.start,
            endTime: session.end,
            durationHours: 2,
            bookings: [],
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
      ["A1", "A", "1-1", "horizontal"],
      ["A2", "A", "1-2", "horizontal"],
      ["A3", "A", "1-3", "horizontal"],
      ["A4", "A", "1-4", "horizontal"],
      ["B1", "B", "2号场", "horizontal"],
      ["B2", "B", "3号场", "horizontal"],
      ["B3", "B", "4号场", "horizontal"],
      ["C1", "C", "5-1", "vertical"],
      ["C2", "C", "5-2", "vertical"],
      ["C3", "C", "5-3", "vertical"],
      ["C4", "C", "5-4", "vertical"],
    ];
    const pitches = pitchDefinitions.map(([id, zone, sourceLabel, orientation]) => ({
      id,
      name: `${id} · 七人制`,
      shortName: id,
      type: "7人制",
      surface: "FIFA认证人造草",
      basePrice: 600,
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
        bottlePrice: 0,
        boxPrice: 20,
        unitsPerBox: 24,
        stock: 480,
        image: "../assets/images/water-box.svg",
        active: true,
        pinned: true,
      },
    ];

    function seedOrder(config, index) {
      const pitch = pitches.find((item) => item.id === config.pitchId);
      const session = sessionForDate(config.date, config.startTime);
      const slot = schedule[config.date]?.[config.pitchId]?.[config.startTime];
      if (!pitch || !session || !slot) return null;

      const mode = config.mode === "half" ? "half" : "full";
      const amount = mode === "half" ? session.halfPrice : session.fullPrice;
      const teams = [
        {
          name: config.team,
          level: config.teamLevel,
          jerseyColor: config.jerseyColor,
          playerCount: 14,
          contactName: config.name,
          contactPhone: config.phone,
        },
      ];
      if (mode === "full") {
        teams.push({
          name: config.team2 || "对手待定",
          level: config.team2Level || "中等",
          jerseyColor: config.team2JerseyColor || "白色",
          playerCount: 14,
          contactName: config.team2ContactName || "",
          contactPhone: config.team2ContactPhone || "",
        });
      }
      const order = {
        id: `D${config.date.replaceAll("-", "")}${pad(index + 1)}`,
        orderNo: `SID${config.date.replaceAll("-", "")}${String(2601 + index)}`,
        venueName: venue.name,
        pitchId: pitch.id,
        pitchName: pitch.name,
        date: config.date,
        times: [config.startTime],
        startTime: config.startTime,
        endTime: session.end,
        durationHours: 2,
        mode,
        courtAmount: amount,
        beverageAmount: 0,
        beverages: [],
        amount,
        status: config.status,
        teams,
        customer: {
          name: config.name,
          phone: config.phone,
          team: teams.map((team) => team.name).join(" & "),
          teamLevel: teams[0].level,
          jerseyColor: teams[0].jerseyColor,
        },
        paymentMethod: "微信支付",
        createdAt: config.createdAt || new Date().toISOString(),
        paidAt: ["paid", "refunding", "completed", "refunded"].includes(config.status)
          ? new Date().toISOString()
          : null,
        note: config.note || "",
        source: config.source || "小程序",
      };
      if (config.reserve !== false) {
        if (slot.status === "closed") slot.status = "available";
        reserveSlots({ schedule }, order);
      }
      return order;
    }

    const seededOrders = [
      {
        date: tomorrow,
        pitchId: "A1",
        startTime: sessionsForDate(tomorrow)[1].start,
        mode: "half",
        status: "paid",
        name: "陈子昂",
        phone: "13611882205",
        team: "滨江星期六",
        teamLevel: "中等",
        jerseyColor: "绿色",
        note: "需要两套训练背心",
        createdAt: new Date(Date.now() - 23 * 60 * 1000).toISOString(),
      },
      {
        date: tomorrow,
        pitchId: "B2",
        startTime: sessionsForDate(tomorrow)[2].start,
        mode: "full",
        status: "pending",
        name: "许清和",
        phone: "13957683412",
        team: "运河联队",
        team2: "海之星",
        teamLevel: "娱乐",
        team2Level: "强队",
        jerseyColor: "蓝色",
        team2JerseyColor: "白色",
        createdAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
      },
      {
        date: dayAfter,
        pitchId: "C1",
        startTime: sessionsForDate(dayAfter)[1].start,
        mode: "half",
        status: "paid",
        name: "方洲",
        phone: "13800138000",
        team: "白鹭 FC",
        teamLevel: "强队",
        jerseyColor: "白色",
        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      },
      {
        date: today,
        pitchId: "A2",
        startTime: sessionsForDate(today)[0].start,
        mode: "half",
        status: "paid",
        name: "林向北",
        phone: "13788990021",
        team: "向北队",
        teamLevel: "中等",
        jerseyColor: "红色",
        createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
      },
      {
        date: threeDays,
        pitchId: "B1",
        startTime: sessionsForDate(threeDays)[2].start,
        mode: "full",
        status: "refunding",
        name: "方洲",
        phone: "13800138000",
        team: "白鹭 FC",
        team2: "海之星",
        teamLevel: "强队",
        team2Level: "强队",
        jerseyColor: "白色",
        team2JerseyColor: "蓝色",
        note: "队员临时出差，申请退款",
        createdAt: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString(),
      },
      {
        date: yesterday,
        pitchId: "C1",
        startTime: sessionsForDate(yesterday)[1].start,
        mode: "half",
        status: "completed",
        name: "方洲",
        phone: "13800138000",
        team: "白鹭 FC",
        teamLevel: "强队",
        jerseyColor: "白色",
        createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
      },
      {
        date: yesterday,
        pitchId: "A1",
        startTime: sessionsForDate(yesterday)[2].start,
        mode: "half",
        status: "cancelled",
        name: "方洲",
        phone: "13800138000",
        team: "白鹭 FC",
        teamLevel: "强队",
        jerseyColor: "白色",
        reserve: false,
        createdAt: new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString(),
      },
    ]
      .map(seedOrder)
      .filter(Boolean);

    const demoTeams = [
      ["海之星", "强队", "蓝色"],
      ["德宁", "中等", "红色"],
      ["临高", "娱乐", "黄色"],
      ["猎豹", "中等", "黑色"],
      ["飓风", "强队", "白色"],
      ["烽火", "强队", "红色"],
      ["铁牛", "娱乐", "蓝色"],
      ["南星", "中等", "绿色"],
      ["老男孩", "娱乐", "白色"],
      ["飞鹰", "中等", "黑色"],
      ["城南联队", "中等", "黄色"],
      ["星河", "强队", "蓝色"],
      ["白鹭 FC", "强队", "白色"],
      ["琼山星期六", "中等", "绿色"],
    ];

    Object.entries(schedule).forEach(([key, pitchSchedule]) => {
      const daySeed = Number(key.slice(-2));
      Object.entries(pitchSchedule).forEach(([pitchId, slots]) => {
        const pitchIndex = pitches.findIndex((pitch) => pitch.id === pitchId);
        Object.values(slots).forEach((slot, sessionIndex) => {
          if (slot.status === "closed" || (slot.bookings || []).length) return;
          const pattern = (daySeed + pitchIndex * 2 + sessionIndex) % 4;
          if (pattern === 3) return;
          const first = demoTeams[(daySeed + pitchIndex + sessionIndex) % demoTeams.length];
          if (pattern === 0) {
            slot.bookings = [
              {
                orderId: `DEMO-${key}-${pitchId}-${sessionIndex}-1`,
                mode: "half",
                status: "booked",
                teamName: first[0],
                teamLevel: first[1],
                jerseyColor: first[2],
                phone: "",
              },
            ];
          } else {
            const second =
              demoTeams[(daySeed + pitchIndex + sessionIndex + 5) % demoTeams.length];
            slot.bookings = [
              {
                orderId: `DEMO-${key}-${pitchId}-${sessionIndex}-1`,
                mode: "half",
                status: "booked",
                teamName: first[0],
                teamLevel: first[1],
                jerseyColor: first[2],
                phone: "",
              },
              {
                orderId: `DEMO-${key}-${pitchId}-${sessionIndex}-2`,
                mode: "half",
                status: "booked",
                teamName: second[0],
                teamLevel: second[1],
                jerseyColor: second[2],
                phone: "",
              },
            ];
          }
          refreshSlotStatus(slot);
        });
      });
    });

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
        maxPinnedBeverages: 1,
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
      if (!line.beverageId || line.unit !== "box" || quantity <= 0) return;
      const key = `${line.beverageId}:${line.unit}`;
      merged.set(key, (merged.get(key) || 0) + quantity);
    });

    const requestedByBeverage = new Map();
    const lines = [];
    for (const [key, quantity] of merged.entries()) {
      const [beverageId, unit] = key.split(":");
      const beverage = findBeverage(state, beverageId);
      if (!beverage || !beverage.active) throw new Error("所选饮品已下架，请重新选择");
      const bottleCount = quantity * Number(beverage.unitsPerBox);
      const totalRequested = (requestedByBeverage.get(beverageId) || 0) + bottleCount;
      if (totalRequested > Number(beverage.stock || 0)) {
        throw new Error(`${beverage.name} 库存不足，请调整数量`);
      }
      requestedByBeverage.set(beverageId, totalRequested);
      const unitPrice = Number(beverage.boxPrice);
      lines.push({
        beverageId,
        name: beverage.name,
        mark: beverage.mark,
        image: beverage.image || "",
        unit,
        unitLabel: `箱（${beverage.unitsPerBox}瓶）`,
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
      if (!slot) return;
      slot.bookings = (slot.bookings || []).filter((booking) => booking.orderId !== order.id);
      refreshSlotStatus(slot);
    });
  }

  function reserveSlots(state, order) {
    order.times.forEach((time) => {
      const slot = state.schedule[order.date]?.[order.pitchId]?.[time];
      if (slot) {
        slot.bookings = (slot.bookings || []).filter((booking) => booking.orderId !== order.id);
        slot.bookings.push({
          orderId: order.id,
          mode: order.mode || "full",
          status: order.status === "pending" ? "held" : "booked",
          teamName: order.teams?.[0]?.name || order.customer?.team || "",
          teamLevel: order.teams?.[0]?.level || order.customer?.teamLevel || "",
          jerseyColor: order.teams?.[0]?.jerseyColor || order.customer?.jerseyColor || "",
          opponentTeamName: order.teams?.[1]?.name || "",
          opponentTeamLevel: order.teams?.[1]?.level || "",
          opponentJerseyColor: order.teams?.[1]?.jerseyColor || "",
          phone: order.customer?.phone || "",
        });
        refreshSlotStatus(slot);
      }
    });
  }

  function bookingUnits(booking) {
    return booking?.mode === "full" ? 2 : 1;
  }

  function occupiedUnits(slot) {
    return (slot?.bookings || []).reduce((sum, booking) => sum + bookingUnits(booking), 0);
  }

  function refreshSlotStatus(slot) {
    if (!slot) return;
    if (slot.status === "closed") {
      slot.orderId = null;
      return;
    }
    const used = occupiedUnits(slot);
    slot.status = used >= 2 ? "booked" : used === 1 ? "partial" : "available";
    slot.orderId = slot.bookings?.[0]?.orderId || null;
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
      available: active.filter(
        ([, slot]) => slot.status !== "closed" && occupiedUnits(slot) < 2
      ).length,
      total: active.length,
    };
  }

  function createOrder(payload) {
    return mutate((state) => {
      const pitch = findPitch(state, payload.pitchId);
      if (!pitch) throw new Error("没有找到所选场地");

      const normalizedTimes = [...new Set(payload.times)].sort();
      if (!normalizedTimes.length) throw new Error("请先选择预约时段");
      const slots = state.schedule[payload.date]?.[payload.pitchId] || {};
      const session = slots[normalizedTimes[0]];
      if (normalizedTimes.length !== 1 || !session) throw new Error("请选择完整的场次");
      if (session.status === "closed") throw new Error("该场次已关闭，请重新选择");
      const mode = payload.mode === "half" ? "half" : "full";
      const requestedUnits = mode === "full" ? 2 : 1;
      if (occupiedUnits(session) + requestedUnits > 2) {
        throw new Error(mode === "full" ? "该场次只剩半场，请切换后重试" : "该场次已订满");
      }
      const sessionRule = sessionForDate(payload.date, normalizedTimes[0]);
      if (!sessionRule) throw new Error("该日期没有对应的预约场次");

      const id = orderId();
      const courtAmount = mode === "half" ? sessionRule.halfPrice : sessionRule.fullPrice;
      const beverageCart = normalizeBeverageLines(state, payload.beverages || []);
      const amount = courtAmount + beverageCart.amount;
      const teamName = String(payload.team || "").trim();
      if (!teamName) throw new Error("请填写球队名称");
      const teams = [
        {
          name: teamName,
          level: String(payload.teamLevel || "中等").trim(),
          jerseyColor: String(payload.jerseyColor || "白色").trim(),
          playerCount: Math.max(Number(payload.playerCount || 0), 0),
          contactName: String(payload.name || "").trim(),
          contactPhone: String(payload.phone || "").trim(),
        },
      ];
      if (mode === "full") {
        const opponentName = String(payload.team2 || "").trim();
        if (!opponentName) throw new Error("全场预订请填写第二支球队名称");
        if (opponentName === teamName) throw new Error("主队和客队名称不能相同");
        teams.push({
          name: opponentName,
          level: String(payload.team2Level || "中等").trim(),
          jerseyColor: String(payload.team2JerseyColor || "白色").trim(),
          playerCount: Math.max(Number(payload.team2PlayerCount || 0), 0),
          contactName: String(payload.team2ContactName || "").trim(),
          contactPhone: String(payload.team2ContactPhone || "").trim(),
        });
      }
      const order = {
        id,
        orderNo: `SID${id.slice(1)}`,
        venueName: state.venue.name,
        pitchId: pitch.id,
        pitchName: pitch.name,
        date: payload.date,
        times: normalizedTimes,
        startTime: normalizedTimes[0],
        endTime: sessionRule.end,
        durationHours: 2,
        mode,
        courtAmount,
        beverageAmount: beverageCart.amount,
        beverages: beverageCart.lines,
        amount,
        status: "pending",
        teams,
        customer: {
          name: String(payload.name || "").trim(),
          phone: String(payload.phone || "").trim(),
          team: teams.map((team) => team.name).join(" & "),
          teamLevel: teams[0].level,
          jerseyColor: teams[0].jerseyColor,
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
      const boxPrice = Number(payload.boxPrice);
      const unitsPerBox = Math.floor(Number(payload.unitsPerBox));
      const stock = Math.floor(Number(payload.stock));
      if (!Number.isFinite(boxPrice) || boxPrice < 0) throw new Error("箱装价格不正确");
      if (!Number.isFinite(unitsPerBox) || unitsPerBox <= 0) throw new Error("每箱数量不正确");
      if (!Number.isFinite(stock) || stock < 0) throw new Error("库存数量不正确");
      const beverage = {
        id: `BEV-${Date.now().toString(36).toUpperCase()}`,
        name,
        category: String(payload.category || "其他饮品").trim(),
        mark: String(payload.mark || name.slice(0, 1)).trim().slice(0, 1),
        bottlePrice: 0,
        boxPrice,
        unitsPerBox,
        stock,
        image: String(payload.image || "").trim(),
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
        bottlePrice: 0,
        boxPrice: Math.max(Number(payload.boxPrice || 0), 0),
        unitsPerBox: Math.max(Math.floor(Number(payload.unitsPerBox || 1)), 1),
        stock: Math.max(Math.floor(Number(payload.stock || 0)), 0),
        image: String(payload.image || "").trim(),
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
      const limit = Math.max(Number(state.settings?.maxPinnedBeverages || 1), 1);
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
      if (occupiedUnits(slot) > 0) {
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
        const limit = Math.max(Number(state.settings.maxPinnedBeverages || 1), 1);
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
        total += 2;
        used += occupiedUnits(slot);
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
    SESSION_STARTS,
    sessionsForDate,
    sessionForDate,
    occupiedUnits,
    bookingUnits,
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
