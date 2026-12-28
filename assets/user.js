(function () {
  const screen = document.getElementById("app-screen");
  const header = document.getElementById("app-header");
  const bottomNav = document.getElementById("bottom-nav");
  const screenTools = document.getElementById("screen-tools");
  const toastRegion = document.getElementById("toast-region");
  const modalRoot = document.getElementById("modal-root");
  const DRAFT_KEY = "sideline_booking_draft";
  const USER_KEY = "sideline_user_phone";
  const GUEST_KEY = "sideline_user_guest";
  const ACTIVE_ORDER_KEY = "sideline_active_order";

  let homeDate = PitchStore.dateKey(new Date());
  let orderFilter = "all";
  let bookingSelection = { date: "", pitchId: "", times: [] };
  let bookingTime = "";
  let bookingMode = "half";
  let bookingTeam = "";
  let paymentTimer = null;
  let modalConfirmHandler = null;
  let confirmDraftSignature = "";
  let confirmFormState = {
    name: "",
    phone: "",
    team: "",
    teamLevel: "中等",
    jerseyColor: "白色",
    playerCount: "",
    team2: "",
    team2Level: "中等",
    team2JerseyColor: "白色",
    team2PlayerCount: "",
    team2ContactName: "",
    team2ContactPhone: "",
    note: "",
  };
  let beverageSelection = {};

  const iconPaths = {
    home: '<path d="M3.5 10.5 12 3l8.5 7.5"/><path d="M5.5 9.5V21h13V9.5"/><path d="M9.5 21v-6h5v6"/>',
    calendar:
      '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01"/>',
    receipt:
      '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    user: '<circle cx="12" cy="8" r="3.5"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>',
    arrowLeft: '<path d="m15 18-6-6 6-6"/>',
    arrowRight: '<path d="m9 18 6-6-6-6"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
    star: '<path d="m12 2.7 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.3l6.2-.9L12 2.7Z"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    mapPin:
      '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    car: '<path d="m5 16-1.5-5L6 6h12l2.5 5L19 16"/><path d="M3 16h18v4H3z"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    shower:
      '<path d="M4 21V9a5 5 0 0 1 5-5h1"/><path d="M12 8h9M16.5 8v4M12 8v4M21 8v4"/><path d="M13 15v1M16.5 14v1M20 15v1M13 19v1M16.5 18v1M20 19v1"/>',
    light:
      '<path d="M9 18h6M10 21h4"/><path d="M8.2 14.5A7 7 0 1 1 15.8 14.5c-.8.7-.8 1.2-.8 1.5H9c0-.3 0-.8-.8-1.5Z"/>',
    ball:
      '<circle cx="12" cy="12" r="9"/><path d="m12 7 3 2.2-1.1 3.6h-3.8L9 9.2 12 7ZM8.2 16.1l1-3.3M15.8 16.1l-1-3.3M9.2 16.1h5.6"/>',
    sliders:
      '<path d="M4 7h8M16 7h4M4 17h4M12 17h8"/><circle cx="14" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    phone:
      '<path d="M6.3 3.5h3l1.3 4-2 1.5a15 15 0 0 0 6.4 6.4l1.5-2 4 1.3v3a2.5 2.5 0 0 1-2.7 2.5C10.5 19.4 4.6 13.5 3.8 6.2a2.5 2.5 0 0 1 2.5-2.7Z"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    shield:
      '<path d="M12 3 5 6v5c0 4.6 2.8 8.3 7 10 4.2-1.7 7-5.4 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
    ticket:
      '<path d="M4 5h16v4a3 3 0 0 0 0 6v4H4v-4a3 3 0 0 0 0-6V5Z"/><path d="M14 5v14" stroke-dasharray="2 3"/>',
    wallet:
      '<path d="M4 6h14a2 2 0 0 1 2 2v11H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/><path d="M16 12h5v4h-5a2 2 0 0 1 0-4Z"/>',
    refresh:
      '<path d="M20 7v5h-5"/><path d="M4 17v-5h5"/><path d="M6.1 8A7 7 0 0 1 18.7 6L20 12M4 12l1.3 6A7 7 0 0 0 17.9 16"/>',
    message:
      '<path d="M20 11a8 8 0 0 1-8 8H5l-2 2v-9a8 8 0 0 1 8-8h1a8 8 0 0 1 8 8v-1Z"/><path d="M8 11h.01M12 11h.01M16 11h.01"/>',
    settings:
      '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1A1.7 1.7 0 0 0 9 4.6 1.7 1.7 0 0 0 10 3v-.2h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z"/>',
    heart:
      '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.7-7.5 1.1-1.1a5.5 5.5 0 0 0 0-7.8Z"/>',
    users:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    x: '<path d="m6 6 12 12M18 6 6 18"/>',
    copy: '<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    logout: '<path d="M10 17l5-5-5-5M15 12H3"/><path d="M13 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>',
  };

  function icon(name, className = "") {
    const paths = iconPaths[name] || iconPaths.info;
    return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  }

  function escapeHTML(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function statusLabel(status) {
    return (
      {
        pending: "待支付",
        paid: "待使用",
        completed: "已完成",
        refunding: "退款中",
        refunded: "已退款",
        cancelled: "已取消",
      }[status] || status
    );
  }

  function modeLabel(mode) {
    return mode === "full" ? "全场 · 2 支球队" : "半场 · 1 支球队";
  }

  function routeInfo() {
    const raw = location.hash.replace(/^#\/?/, "") || "home";
    const [path, query = ""] = raw.split("?");
    return { path, params: new URLSearchParams(query) };
  }

  function buildRoute(path, params = {}) {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, value]) => value !== undefined && value !== "")
    ).toString();
    return `${path}${query ? `?${query}` : ""}`;
  }

  function navigate(path, params = {}) {
    const next = buildRoute(path, params);
    if (location.hash === `#${next}`) render();
    else location.hash = next;
  }

  function currentPhone() {
    if (localStorage.getItem(GUEST_KEY) === "1") return "";
    const stored = localStorage.getItem(USER_KEY);
    if (stored) return stored;
    localStorage.setItem(USER_KEY, "13800138000");
    return "13800138000";
  }

  function currentUser(state = PitchStore.load()) {
    const phone = currentPhone();
    if (!phone) return null;
    return (
      state.users.find((user) => user.phone === phone) || {
        id: "DEMO",
        name: "新球友",
        phone,
        initials: "球",
        orders: 0,
        spend: 0,
        joined: PitchStore.dateKey(new Date()),
        status: "正常",
      }
    );
  }

  function isTimePast(date, time) {
    const selected = PitchStore.parseDate(date);
    selected.setHours(Number(time.slice(0, 2)), Number(time.slice(3, 5)), 0, 0);
    return selected <= new Date();
  }

  function futureSlots(state, date, pitchId) {
    return Object.entries(state.schedule[date]?.[pitchId] || {}).filter(
      ([time]) => !isTimePast(date, time)
    );
  }

  function totalAvailability(state, date) {
    return state.pitches
      .filter((pitch) => pitch.status === "active")
      .reduce(
        (sum, pitch) =>
          sum +
          futureSlots(state, date, pitch.id).filter(
            ([, slot]) =>
              slot.status !== "closed" && PitchStore.occupiedUnits(slot) < 2
          ).length,
        0
      );
  }

  function formatDateParts(key) {
    const date = PitchStore.parseDate(key);
    return {
      day: String(date.getDate()).padStart(2, "0"),
      month: `${date.getMonth() + 1}月`,
      weekday: PitchStore.weekday(key),
    };
  }

  function renderHeader(route, state) {
    const user = currentUser(state);
    if (route.path === "home") {
      header.innerHTML = `
        <div class="app-header__bar">
          <div class="app-header__brand">
            <span class="mini-mark">边线</span>
            <div class="app-header__brand-copy">
              <strong>${escapeHTML(state.venue.name)}</strong>
              <span>${escapeHTML(state.venue.distance)} · ${escapeHTML(state.venue.address)}</span>
            </div>
          </div>
          <button class="header-action" type="button" data-action="notifications" aria-label="查看消息">
            ${icon("bell")}
          </button>
        </div>`;
      return;
    }

    const titles = {
      booking: ["选择球场与时段", "价格透明 · 实时可订"],
      confirm: ["确认订单", "核对信息后提交"],
      payment: ["支付订单", "模拟微信支付"],
      success: ["预约成功", "订单已生成"],
      orders: ["我的订单", user ? user.name : "请先登录"],
      order: ["订单详情", "入场凭证与订单信息"],
      profile: ["我的", user ? user.name : "访客"],
      login: ["手机号登录", "演示环境无需真实短信"],
    };
    const [title, subtitle] = titles[route.path] || ["边线球场", ""];
    const canBack = !["orders", "profile"].includes(route.path);
    const action =
      route.path === "orders"
        ? `<button class="header-action" type="button" data-action="contact" aria-label="联系客服">${icon("phone")}</button>`
        : `<button class="header-action" type="button" data-nav="home" aria-label="返回首页">${icon("home")}</button>`;

    header.innerHTML = `
      <div class="app-header__bar">
        ${
          canBack
            ? `<button class="header-action back-button" type="button" data-action="go-back" aria-label="返回">${icon("arrowLeft")}</button>`
            : `<span class="mini-mark">边线</span>`
        }
        <div class="app-header__title">
          <strong>${escapeHTML(title)}</strong>
          <span>${escapeHTML(subtitle)}</span>
        </div>
        ${action}
      </div>`;
  }

  function renderNavigation(route) {
    const visible = ["home", "booking", "orders", "profile"].includes(route.path);
    bottomNav.hidden = !visible;
    if (!visible) {
      bottomNav.innerHTML = "";
      return;
    }
    const active = route.path === "home" ? "home" : route.path;
    const items = [
      ["home", "首页", "home"],
      ["booking", "订场", "calendar"],
      ["orders", "订单", "receipt"],
      ["profile", "我的", "user"],
    ];
    bottomNav.innerHTML = items
      .map(
        ([path, label, iconName]) => `
          <button class="nav-item ${active === path ? "is-active" : ""}" type="button" data-nav="${path}" aria-current="${active === path ? "page" : "false"}">
            ${icon(iconName)}
            <span>${label}</span>
          </button>`
      )
      .join("");
  }

  function dateChoices(state, count = 7, startOffset = 0) {
    return Array.from({ length: count }, (_, index) => {
      const date = PitchStore.addDays(new Date(), startOffset + index);
      const key = PitchStore.dateKey(date);
      return {
        key,
        date,
        ...formatDateParts(key),
        available: totalAvailability(state, key),
      };
    });
  }

  function renderHome(route, state) {
    homeDate = PitchStore.dateKey(new Date());
    const availableCount = totalAvailability(state, homeDate);
    const venuePhone = String(state.venue.phone || "").trim();
    const venuePhoneHref = `tel:${venuePhone.replace(/[^\d+]/g, "")}`;
    screen.innerHTML = `
      <section class="home-hero">
        <div class="hero-content">
          <span class="open-pill">今日开放 · ${escapeHTML(state.venue.openTime)}—${escapeHTML(state.venue.closeTime)}</span>
          <h1 class="hero-title">${escapeHTML(state.venue.name)}<br />今晚，踢一场。</h1>
          <div class="hero-subline">
            <button class="hero-location" type="button" data-action="open-map">
              ${icon("mapPin")}
              <span class="hero-location__text">${escapeHTML(state.venue.address)}</span>
              <span class="hero-location__cta">导航</span>
            </button>
            <span class="hero-rating">${icon("star")} ${state.venue.rating}</span>
          </div>
        </div>
      </section>

      <section class="quick-entry" aria-label="今日空场预订">
        <div class="quick-entry__top">
          <div class="quick-entry__status">
            <span class="quick-entry__eyebrow">${icon("calendar")}今日可订</span>
            <div class="quick-entry__count"><strong>${availableCount}</strong><span>场可选</span></div>
          </div>
          <span class="quick-entry__live"><i></i>实时场次</span>
        </div>
        <button class="quick-entry__action" type="button" data-action="book-date" data-date="${homeDate}">
          <span class="quick-entry__action-copy">
            <strong>点击此处开始选择场次</strong>
            <small>11 片七人制 · 半场 ¥300 起</small>
          </span>
          <span class="quick-entry__action-arrow">${icon("arrowRight")}</span>
        </button>
        ${
          venuePhone
            ? `<a class="quick-entry__contact" href="${escapeHTML(venuePhoneHref)}" aria-label="拨打球场电话 ${escapeHTML(venuePhone)}">
                <span class="quick-entry__contact-main">
                  <span class="quick-entry__contact-icon">${icon("phone")}</span>
                  <span class="quick-entry__contact-copy">
                    <small>球场电话</small>
                    <strong>${escapeHTML(venuePhone)}</strong>
                  </span>
                </span>
                <span class="quick-entry__contact-action">拨打${icon("arrowRight")}</span>
              </a>`
            : ""
        }
      </section>

      <div class="screen-content home-content">
        <section class="section">
          <div class="section-heading">
            <div>
              <h2>到店就能开球</h2>
              <p>停车、更衣、灯光一应俱全</p>
            </div>
          </div>
          <div class="facility-grid">
            ${[
              ["light", "夜间灯光"],
              ["car", "免费停车"],
              ["shower", "更衣淋浴"],
              ["ball", "器材租赁"],
            ]
              .map(
                ([name, label]) =>
                  `<div class="facility-item">${icon(name)}<span>${label}</span></div>`
              )
              .join("")}
          </div>
        </section>

        <section class="section">
          <div class="night-poster">
            <div class="night-poster__image" role="img" aria-label="滨江足球公园夜间球场"></div>
            <div class="night-poster__copy">
              <span>夜场预订</span>
              <h3>下班别急着回家，<br />你的队友已经在群里集合。</h3>
              <div class="night-poster__meta">
                <span>夜场 18:00 后 · 灯光全开</span>
                <button type="button" data-action="book-evening" data-date="${homeDate}">约夜场 ${icon("arrowRight")}</button>
              </div>
            </div>
          </div>
        </section>

        <section class="section">
          <div class="section-heading">
            <div>
              <h2>球友怎么说</h2>
              <p>${state.venue.reviewCount} 条真实场地评价</p>
            </div>
            <span class="hero-rating">${icon("star")} ${state.venue.rating}</span>
          </div>
          <article class="review-card">
            <p class="review-quote">“草皮回弹很好，灯光够亮，换衣间也干净。停车直接进场，周三下班过来刚刚好。”</p>
            <div class="review-footer">
              <span class="avatar">陈</span>
              <span>陈子昂 · 滨江星期六</span>
              <span>★★★★★</span>
            </div>
          </article>
        </section>
      </div>`;
    screenTools.innerHTML = "";
  }

  function courtMapMarkup(state, date, selectedPitch) {
    const zoneMarkup = (zone, label, orientation) => {
      const zonePitches = state.pitches
        .filter((pitch) => pitch.zone === zone && pitch.status === "active")
        .sort((left, right) => left.id.localeCompare(right.id));
      return `
        <div class="court-map__zone court-map__zone--${zone.toLowerCase()}">
          <span class="court-map__zone-label">${label}</span>
          <div class="court-map__grid court-map__grid--${orientation}">
            ${zonePitches
              .map(
                (pitch) => `
                  <button
                    class="court-map__court court-map__court--${orientation} ${
                      pitch.id === selectedPitch.id ? "is-selected" : ""
                    }"
                    type="button"
                    data-action="booking-pitch"
                    data-pitch="${pitch.id}"
                    data-date="${date}"
                    aria-label="选择${pitch.shortName}，${pitch.sourceLabel}${pitch.orientation === "vertical" ? "竖放" : "横放"}"
                    aria-pressed="${pitch.id === selectedPitch.id}"
                  >
                    <strong>${pitch.shortName}</strong>
                  </button>`
              )
              .join("")}
          </div>
        </div>`;
    };

    return `
      <section class="court-map-card" aria-label="球场分布预览">
        <div class="court-map-card__head">
          <div>
            <h3>球场分布</h3>
            <p>点击球场可快速切换</p>
          </div>
          <span>当前 ${escapeHTML(selectedPitch.shortName)} · ${
            selectedPitch.orientation === "vertical" ? "竖放" : "横放"
          }</span>
        </div>
        <div class="court-map">
          ${zoneMarkup("A", "A区 · 左侧", "horizontal")}
          ${zoneMarkup("B", "B区 · 中部", "horizontal")}
          ${zoneMarkup("C", "C区 · 右侧", "vertical")}
        </div>
      </section>`;
  }

  function staticCourtMapMarkup(state) {
    const zoneMarkup = (zone, label, orientation) => {
      const zonePitches = state.pitches
        .filter((pitch) => pitch.zone === zone && pitch.status === "active")
        .sort((left, right) => left.id.localeCompare(right.id));
      return `
        <div class="court-map__zone court-map__zone--${zone.toLowerCase()}">
          <span class="court-map__zone-label">${label}</span>
          <div class="court-map__grid court-map__grid--${orientation}">
            ${zonePitches
              .map(
                (pitch) => `
                  <div class="court-map__court court-map__court--${orientation}">
                    <strong>${escapeHTML(pitch.shortName)}</strong>
                  </div>`
              )
              .join("")}
          </div>
        </div>`;
    };

    return `
      <section class="court-map-card court-map-card--static" aria-label="球场分布示意图">
        <div class="court-map-card__head">
          <div>
            <h3>球场分布</h3>
            <p>A/B/C 分区 · 每片 50m × 30m</p>
          </div>
          <span>11 片七人制</span>
        </div>
        <div class="court-map">
          ${zoneMarkup("A", "A区 · 左侧", "horizontal")}
          ${zoneMarkup("B", "B区 · 中部", "horizontal")}
          ${zoneMarkup("C", "C区 · 右侧", "vertical")}
        </div>
      </section>`;
  }

  function renderBookingLegacy(route, state) {
    const dates = dateChoices(state, 14);
    let date = route.params.get("date") || PitchStore.dateKey(new Date());
    if (!state.schedule[date]) date = dates[0].key;
    if (bookingSelection.date !== date) {
      bookingSelection = { date, pitchId: "", times: [] };
    }
    bookingSelection.date = date;

    const activePitches = state.pitches.filter((pitch) => pitch.status === "active");
    let pitch =
      activePitches.find((item) => item.id === bookingSelection.pitchId) ||
      activePitches.find((item) => item.id === route.params.get("pitch")) ||
      activePitches[0];
    if (!pitch) pitch = state.pitches.find((item) => item.status === "active");
    if (!pitch) {
      screen.innerHTML = `<div class="empty-state"><div class="empty-state__mark">${icon("ball")}</div><h2>暂无开放场地</h2></div>`;
      return;
    }
    if (bookingSelection.pitchId && bookingSelection.pitchId !== pitch.id) {
      bookingSelection.times = [];
    }
    bookingSelection.pitchId = pitch.id;

    const slots = futureSlots(state, date, pitch.id);
    const selectedSlot = slots.find(([time]) => time === bookingSelection.times[0])?.[1];
    const selectedTotal = selectedSlot
      ? Number(bookingMode === "half" ? selectedSlot.halfPrice : selectedSlot.fullPrice)
      : 0;

    const jerseyColor = (name) =>
      ({
        白色: "#f8f7f0",
        黑色: "#1b2520",
        绿色: "#2f7d56",
        红色: "#d94b43",
        蓝色: "#3f6fba",
        黄色: "#e9c447",
      })[name] || "#d7d5cc";

    const bookingMarkup = (slot) => {
      const bookings = slot.bookings || [];
      if (!bookings.length) {
        return `
          <span class="schedule-slot__empty">
            <strong>空场</strong>
            <small>等待球队约战 · 可按半场或全场预订</small>
          </span>`;
      }
      return `
        <span class="schedule-bookings">
          ${bookings
            .map(
              (booking) => `
                <span class="schedule-booking">
                  <span class="schedule-booking__dot" style="--jersey:${jerseyColor(booking.jerseyColor)}"></span>
                  <span class="schedule-booking__copy">
                    <strong>${escapeHTML(booking.teamName || "已预约球队")}</strong>
                    <small>${escapeHTML(booking.teamLevel || "水平待确认")} · ${escapeHTML(booking.jerseyColor || "球衣待确认")}球衣${booking.mode === "full" ? " · 全场" : ""}</small>
                  </span>
                </span>`
            )
            .join("")}
        </span>`;
    };

    screen.innerHTML = `
      <div class="screen-content booking-content">
        <div class="booking-datebar" aria-label="选择日期">
          ${dates
            .map(
              (item) => `
                <button class="booking-date ${item.key === date ? "is-active" : ""}" type="button" data-action="booking-date" data-date="${item.key}" aria-pressed="${item.key === date}">
                  <span>${PitchStore.relativeDate(item.key)}</span>
                  <strong>${item.day}</strong>
                  <small>${item.month}</small>
                </button>`
            )
            .join("")}
        </div>

        <section class="booking-team-card">
          <div class="booking-team-card__head">
            <div>
              <span>约战信息</span>
              <h3>先留下你的球队名</h3>
            </div>
            <span class="booking-team-card__badge">本场可见</span>
          </div>
          <label class="booking-team-field">
            <span>球队名称</span>
            <input id="booking-team-input" maxlength="24" value="${escapeHTML(bookingTeam)}" placeholder="例如：白鹭 FC" autocomplete="organization" />
            <small>选场后，球场卡片会展示本场预约球队</small>
          </label>
          <div class="mode-switch" role="group" aria-label="选择半场或全场">
            <button class="${bookingMode === "half" ? "is-active" : ""}" type="button" data-action="booking-mode" data-mode="half" aria-pressed="${bookingMode === "half"}">
              <span>定半场</span>
              <strong>1 支球队</strong>
            </button>
            <button class="${bookingMode === "full" ? "is-active" : ""}" type="button" data-action="booking-mode" data-mode="full" aria-pressed="${bookingMode === "full"}">
              <span>定全场</span>
              <strong>2 支球队</strong>
            </button>
          </div>
        </section>

        ${courtMapMarkup(state, date, pitch)}

        <section class="pitch-schedule-card" aria-label="${escapeHTML(pitch.shortName)} 场次安排">
          <header class="pitch-schedule-card__head">
            <div class="pitch-schedule-card__topline">
              <span>${PitchStore.shortDate(date)} ${PitchStore.weekday(date)} · ${escapeHTML(pitch.feature)}</span>
              <span>当前场地</span>
            </div>
            <div class="pitch-schedule-card__title">
              <div>
                <h2>${escapeHTML(pitch.name)}</h2>
                <p>${escapeHTML(pitch.surface)} · ${escapeHTML(pitch.area)} · 可容纳 ${pitch.capacity} 人</p>
              </div>
              <strong>${escapeHTML(pitch.shortName)}</strong>
            </div>
            <div class="pitch-schedule-card__meta">
              <div><span>固定场次</span><strong>2 小时 / 场</strong></div>
              <div><span>半场价格</span><strong>${PitchStore.money(slots[0]?.[1]?.halfPrice || 300)} 起</strong></div>
              <div><span>全场价格</span><strong>${PitchStore.money(slots[0]?.[1]?.fullPrice || 600)} 起</strong></div>
            </div>
          </header>

          <div class="pitch-schedule-card__bar">
            <div>
              <strong>${bookingMode === "half" ? "半场场次" : "全场场次"}</strong>
              <span>${bookingMode === "half" ? "选择一支球队的费用" : "一次包下两支球队费用"}</span>
            </div>
            <span>${slots.length} 个时段</span>
          </div>

          <div class="schedule-slot-list">
            ${slots
              .map(([time, slot]) => {
                const selected = bookingSelection.times.includes(time);
                const occupied = PitchStore.occupiedUnits(slot);
                const requestedUnits = bookingMode === "full" ? 2 : 1;
                const unavailable =
                  slot.status === "closed" || occupied + requestedUnits > 2;
                const price = bookingMode === "half" ? slot.halfPrice : slot.fullPrice;
                const statusText =
                  slot.status === "closed"
                    ? "关闭"
                    : occupied >= 2
                      ? "满场"
                      : occupied === 1 && bookingMode === "full"
                        ? "仅余半场"
                        : occupied === 1
                          ? "可约另一半"
                          : "空闲";
                return `
                  <button class="schedule-slot ${selected ? "is-selected" : ""} ${unavailable ? "is-unavailable" : ""}" type="button"
                    data-action="select-session" data-time="${time}" data-pitch="${pitch.id}" data-date="${date}"
                    ${unavailable ? "disabled" : ""} aria-pressed="${selected}">
                    <span class="schedule-slot__time">
                      <strong>${time}—${slot.endTime}</strong>
                      <small>${statusText}</small>
                    </span>
                    <span class="schedule-slot__teams">
                      ${bookingMarkup(slot)}
                    </span>
                    <span class="schedule-slot__price">
                      <small>${bookingMode === "half" ? "半场" : "全场"}</small>
                      <strong>${PitchStore.money(price)}</strong>
                      <span>${selected ? "已选" : unavailable ? "不可选" : "选择"}</span>
                    </span>
                  </button>`;
              })
              .join("")}
            ${
              slots.length
                ? ""
                : `<div class="empty-state" style="min-height:180px"><div class="empty-state__mark">${icon("clock")}</div><h2>今天已经没有可订时段</h2><p>换个日期再看看</p></div>`
            }
          </div>
        </section>

        <div class="pitch-switch-head">
          <div>
            <strong>切换场地</strong>
            <span>也可以直接点击上方球场分布图</span>
          </div>
          <span>${activePitches.length} 片开放</span>
        </div>
        <div class="pitch-selector pitch-selector--compact" aria-label="选择其他场地">
          ${activePitches
            .filter((item) => item.id !== pitch.id)
            .map((item) => {
              const availability = futureSlots(state, date, item.id).filter(
                ([, slot]) =>
                  slot.status !== "closed" && PitchStore.occupiedUnits(slot) < 2
              ).length;
              return `
                <button class="pitch-choice" type="button" data-action="booking-pitch" data-pitch="${item.id}" data-date="${date}">
                  <strong>${item.shortName}</strong>
                  <span>${item.area}</span>
                  <small>${availability} 个场次可约</small>
                </button>`;
            })
            .join("")}
        </div>
      </div>`;

    screenTools.innerHTML = `
      <div class="booking-sticky ${bookingSelection.times.length ? "is-visible" : ""}">
        <div class="booking-sticky__copy">
          <span>${escapeHTML(pitch.shortName)} · ${bookingMode === "half" ? "半场" : "全场"} · ${PitchStore.shortDate(date)} ${bookingSelection.times.join(" / ")}</span>
          <strong>${PitchStore.money(selectedTotal)}</strong>
        </div>
        <button class="primary-button" type="button" data-action="to-confirm" ${bookingSelection.times.length ? "" : "disabled"}>
          去确认 ${icon("arrowRight")}
        </button>
      </div>`;
  }

  function renderBookingLegacyTimeRows(route, state) {
    const dates = dateChoices(state, 14);
    let date = route.params.get("date") || PitchStore.dateKey(new Date());
    if (!state.schedule[date]) date = dates[0].key;
    bookingSelection.date = date;

    const activePitches = state.pitches.filter((pitch) => pitch.status === "active");
    if (!activePitches.length) {
      screen.innerHTML = `<div class="empty-state"><div class="empty-state__mark">${icon("ball")}</div><h2>暂无开放场地</h2></div>`;
      screenTools.innerHTML = "";
      return;
    }

    let bookableCount = 0;
    let joinCount = 0;
    let fullCount = 0;
    activePitches.forEach((pitch) => {
      futureSlots(state, date, pitch.id).forEach(([, slot]) => {
        const occupied = PitchStore.occupiedUnits(slot);
        if (slot.status === "closed" || occupied >= 2) fullCount += 1;
        else if (occupied === 1) joinCount += 1;
        else bookableCount += 1;
      });
    });

    screen.innerHTML = `
      <div class="screen-content booking-content">
        <div class="booking-datebar" aria-label="选择日期">
          ${dates
            .map(
              (item) => `
                <button class="booking-date ${item.key === date ? "is-active" : ""}" type="button" data-action="booking-date" data-date="${item.key}" aria-pressed="${item.key === date}">
                  <span>${PitchStore.relativeDate(item.key)}</span>
                  <strong>${item.day}</strong>
                  <small>${item.month}</small>
                </button>`
            )
            .join("")}
        </div>

        <section class="booking-hero">
          <div class="booking-hero__copy">
            <span>${PitchStore.weekday(date)} · ${PitchStore.shortDate(date)}</span>
            <h2>${bookableCount} 个空场，等你开球。</h2>
            <p>预订整片场地，或加入正在进行约球的半场。</p>
          </div>
          <div class="booking-hero__stats">
            <div><span>开放场地</span><strong>${activePitches.length}</strong></div>
            <div><span>可预订</span><strong>${bookableCount}</strong></div>
            <div><span>可约球</span><strong>${joinCount}</strong></div>
          </div>
        </section>

        <div class="booking-list-head">
          <div>
            <span>SESSION BOARD</span>
            <h3>全部场地</h3>
          </div>
          <span>${PitchStore.shortDate(date)} · 3 个固定场次</span>
        </div>

        <div class="pitch-board-list" aria-label="${PitchStore.shortDate(date)} 全部场地时段">
          ${activePitches
            .map((pitch, pitchIndex) => {
              const slots = futureSlots(state, date, pitch.id);
              const courtNumber = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一"][pitchIndex] || String(pitchIndex + 1);
              return `
                <article class="pitch-board-card">
                  <header class="pitch-board-card__head">
                    <div>
                      <strong>${escapeHTML(pitch.shortName)}</strong>
                      <span>${escapeHTML(pitch.area)}</span>
                    </div>
                    <span>${courtNumber}号场</span>
                  </header>
                  <div class="pitch-board-card__slots">
                    ${slots
                      .map(([time, slot]) => {
                        const bookings = slot.bookings || [];
                        const displayTeams = bookings.flatMap((item) => {
                          const first = {
                            teamName: item.teamName || "已预约球队",
                            teamLevel: item.teamLevel || "待确认",
                            jerseyColor: item.jerseyColor || "待确认",
                          };
                          if (item.mode !== "full") return [first];
                          return [
                            first,
                            {
                              teamName: item.opponentTeamName || "对手待定",
                              teamLevel: item.opponentTeamLevel || "待确认",
                              jerseyColor: item.opponentJerseyColor || "待确认",
                            },
                          ];
                        });
                        const occupied = PitchStore.occupiedUnits(slot);
                        const isClosed = slot.status === "closed";
                        const isFull = occupied >= 2;
                        const isJoin = occupied === 1;
                        const stateClass = isClosed || isFull ? "is-full" : isJoin ? "is-join" : "is-open";
                        const detail =
                          isClosed
                            ? `<strong>场次关闭</strong><small>该时段暂不开放</small>`
                            : isFull
                              ? `<strong>满场：${escapeHTML(displayTeams.map((item) => item.teamName).join(" & ") || "已包场")}</strong><small>水平：${escapeHTML(displayTeams.map((item) => item.teamLevel).join("、"))} · 球衣：${escapeHTML(displayTeams.map((item) => item.jerseyColor).join("、"))}</small>`
                              : isJoin
                                ? `<strong>对手：${escapeHTML(displayTeams.map((item) => item.teamName).join("、"))}</strong><small>水平：${escapeHTML(displayTeams.map((item) => item.teamLevel).join("、"))} · 球衣：${escapeHTML(displayTeams.map((item) => item.jerseyColor).join("、"))}</small>`
                                : `<strong>空位</strong><small>当前无人，可预订</small>`;
                        return `
                          <div class="pitch-slot-row ${stateClass}" data-date="${date}" data-pitch="${pitch.id}" data-time="${time}">
                            <span class="pitch-slot-row__time">${time}–${slot.endTime}</span>
                            <span class="pitch-slot-row__detail">${detail}</span>
                            ${
                              stateClass === "is-open" || isJoin
                                ? `<button type="button" class="${isJoin ? "is-join-action" : ""}" data-action="prebook-session" data-time="${time}" data-pitch="${pitch.id}" data-date="${date}">${isJoin ? "约球" : "预订"}</button>`
                                : `<span class="pitch-slot-row__state">${isJoin ? "约球" : isClosed ? "关闭" : "满场"}</span>`
                            }
                          </div>`;
                      })
                      .join("")}
                  </div>
                </article>`;
            })
            .join("")}
        </div>

        <div class="booking-board-note">
          ${icon("info")}
          <span>点击“预订”或“约球”进入订单页；满场时段暂不可选。</span>
        </div>
      </div>`;
    screenTools.innerHTML = "";
  }

  function renderBooking(route, state) {
    const dates = dateChoices(state, 14);
    let date = route.params.get("date") || PitchStore.dateKey(new Date());
    if (!state.schedule[date]) date = dates[0].key;
    bookingSelection.date = date;

    const activePitches = state.pitches.filter((pitch) => pitch.status === "active");
    if (!activePitches.length) {
      screen.innerHTML = `<div class="empty-state"><div class="empty-state__mark">${icon("ball")}</div><h2>暂无开放场地</h2></div>`;
      screenTools.innerHTML = "";
      return;
    }

    const timeChoices = futureSlots(state, date, activePitches[0].id).map(([time, slot]) => {
      const counts = activePitches.reduce(
        (result, pitch) => {
          const current = state.schedule[date]?.[pitch.id]?.[time];
          if (!current) return result;
          const occupied = PitchStore.occupiedUnits(current);
          if (current.status === "closed" || occupied >= 2) result.closed += 1;
          else if (occupied === 1) result.join += 1;
          else result.open += 1;
          return result;
        },
        { open: 0, join: 0, closed: 0 }
      );
      return { time, endTime: slot.endTime, ...counts };
    });

    const requestedTime =
      route.params.get("time") ||
      bookingTime ||
      timeChoices.find((item) => item.open > 0)?.time ||
      timeChoices[0]?.time ||
      "";
    const selectedTime = timeChoices.some((item) => item.time === requestedTime)
      ? requestedTime
      : timeChoices[0]?.time || "";
    bookingTime = selectedTime;
    const selectedTimeChoice = timeChoices.find((item) => item.time === selectedTime);

    const fieldCards = activePitches.map((pitch, pitchIndex) => {
      const slot = state.schedule[date]?.[pitch.id]?.[selectedTime];
      if (!slot) return "";
      const bookings = slot.bookings || [];
      const displayTeams = bookings.flatMap((item) => {
        const first = {
          name: item.teamName || "已预约球队",
          level: item.teamLevel || "待确认",
          jerseyColor: item.jerseyColor || "待确认",
        };
        if (item.mode !== "full") return [first];
        return [
          first,
          {
            name: item.opponentTeamName || "对手待定",
            level: item.opponentTeamLevel || "待确认",
            jerseyColor: item.opponentJerseyColor || "待确认",
          },
        ];
      });
      const occupied = PitchStore.occupiedUnits(slot);
      const isClosed = slot.status === "closed";
      const isFull = occupied >= 2;
      const isJoin = occupied === 1;
      const stateClass = isClosed ? "is-full is-closed" : isFull ? "is-full" : isJoin ? "is-join" : "is-open";
      const stateLabel = isClosed ? "关闭" : isFull ? "满场" : isJoin ? "约球" : "空场";
      const courtNumber = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一"][pitchIndex] || String(pitchIndex + 1);
      const jerseyPalette = {
        白色: "#f8f7f0",
        黑色: "#1b2520",
        绿色: "#2f7d56",
        红色: "#d94b43",
        蓝色: "#3f6fba",
        黄色: "#e9c447",
      };
      const renderRealTeam = (team, role) => {
        const display = team || { name: "待定", level: "待确认", jerseyColor: "待确认" };
        return `
          <div class="field-team-plate">
            <span class="field-team-plate__role">${role}</span>
            <div class="field-team-plate__name">
              <i class="field-team-plate__jersey" style="--jersey:${jerseyPalette[display.jerseyColor] || "#d7d5cc"}"></i>
              <strong>${escapeHTML(display.name)}</strong>
            </div>
            <small>${escapeHTML(display.level)} · ${escapeHTML(display.jerseyColor)}球衣</small>
          </div>`;
      };
      const renderEmptyTeam = (role, title, note, modifier = "") => `
        <div class="field-team-plate field-team-plate--empty ${modifier}">
          <span class="field-team-plate__role">${role}</span>
          <div class="field-team-plate__name"><strong>${title}</strong></div>
          <small>${note}</small>
        </div>`;
      const leftTeam = isFull
        ? renderRealTeam(displayTeams[0], "主队")
        : isJoin
          ? renderRealTeam(displayTeams[0], "已预订")
          : renderEmptyTeam(
              "主队",
              isClosed ? "暂未开放" : "你的球队",
              isClosed ? "该场次不可预订" : "可订半场 / 全场"
            );
      const rightTeam = isFull
        ? renderRealTeam(displayTeams[1], "客队")
        : isJoin
          ? renderEmptyTeam("客队", "你的球队", "剩余半场可用", "field-team-plate--you")
          : renderEmptyTeam(
              "客队",
              isClosed ? "等待开放" : "待约战",
              isClosed ? "请选择其他场地" : "等你来组队"
            );
      const centerMark = isFull || isJoin ? "<span>VS</span>" : icon("ball");
      return `
        <article class="field-choice-card ${stateClass}" data-date="${date}" data-pitch="${pitch.id}" data-time="${selectedTime}">
          <header class="field-choice-card__head">
            <div class="field-choice-card__identity">
              <span class="field-choice-card__code">${escapeHTML(pitch.shortName)}</span>
              <div class="field-choice-card__name">
                <strong>${courtNumber}号场</strong>
                <span>七人制 · ${escapeHTML(pitch.area)}</span>
              </div>
            </div>
            <span class="field-choice-card__badge">${stateLabel}</span>
          </header>
          <div class="field-choice-card__body">
            <div class="field-pitch-duel" aria-label="${stateLabel}球场对垒示意">
              ${leftTeam}
              <span class="field-pitch-duel__center" aria-hidden="true">${centerMark}</span>
              ${rightTeam}
            </div>
          </div>
          <footer class="field-choice-card__foot">
            ${
              isClosed || isFull
                ? `<div class="field-card-pricing field-card-pricing--single field-card-pricing--status">
                    <div><span>本时段</span><strong>${isClosed ? "暂不开放" : "双方已就位"}</strong></div>
                  </div>
                  <span class="field-choice-card__disabled">${stateLabel}</span>`
                : `${
                    isJoin
                      ? `<div class="field-card-pricing field-card-pricing--single">
                          <div><span>剩余半场</span><strong>${PitchStore.money(slot.halfPrice)}</strong></div>
                        </div>`
                      : `<div class="field-card-pricing">
                          <div><span>半场</span><strong>${PitchStore.money(slot.halfPrice)}</strong></div>
                          <div><span>全场</span><strong>${PitchStore.money(slot.fullPrice)}</strong></div>
                        </div>`
                  }
                  <button type="button" data-action="prebook-session" data-time="${selectedTime}" data-pitch="${pitch.id}" data-date="${date}">
                    <span>${isJoin ? "加入约球" : "预订场地"}</span>${icon("arrowRight")}
                  </button>`
            }
          </footer>
        </article>`;
    });

    screen.innerHTML = `
      <div class="screen-content booking-content booking-content--time-first">
        <div class="booking-datebar" aria-label="选择日期">
          ${dates
            .map(
              (item) => `
                <button class="booking-date ${item.key === date ? "is-active" : ""}" type="button" data-action="booking-date" data-date="${item.key}" aria-pressed="${item.key === date}">
                  <span>${PitchStore.relativeDate(item.key)}</span>
                  <strong>${item.day}</strong>
                  <small>${item.month}</small>
                </button>`
            )
            .join("")}
        </div>

        <section class="booking-hero booking-hero--time">
          <div class="booking-hero__copy">
            <span>${PitchStore.weekday(date)} · ${PitchStore.shortDate(date)}</span>
            <h2>${selectedTimeChoice ? `${selectedTimeChoice.time}–${selectedTimeChoice.endTime}` : "当日场次"}</h2>
            <p>先选择开球时段，再从下面挑一块适合的场地。</p>
          </div>
          <div class="booking-hero__stats">
            <div><span>开放场地</span><strong>${activePitches.length}</strong></div>
            <div><span>可预订</span><strong>${selectedTimeChoice?.open || 0}</strong></div>
            <div><span>可约球</span><strong>${selectedTimeChoice?.join || 0}</strong></div>
          </div>
        </section>

        <section class="time-picker-card" aria-label="选择时间段">
          <div class="time-picker-card__head">
            <div>
              <span>TIME SLOT</span>
              <h3>选择时间段</h3>
            </div>
            <span>固定 2 小时</span>
          </div>
          <div class="time-option-grid">
            ${timeChoices
              .map(
                (item) => `
                  <button class="${item.time === selectedTime ? "is-active" : ""}" type="button" data-action="booking-time" data-time="${item.time}" aria-pressed="${item.time === selectedTime}">
                    <strong>${item.time}–${item.endTime}</strong>
                    <span>${item.open} 场可订</span>
                  </button>`
              )
              .join("")}
          </div>
        </section>

        <div class="booking-list-head">
          <div>
            <span>COURT OPTIONS</span>
            <h3>${selectedTime} 可选择场地</h3>
          </div>
          <span>${selectedTimeChoice?.open || 0} 片空场 · ${selectedTimeChoice?.join || 0} 片可约球</span>
        </div>

        <div class="field-choice-grid">
          ${fieldCards.join("")}
        </div>

        ${staticCourtMapMarkup(state)}

        ${
          timeChoices.length
            ? ""
            : `<div class="empty-state" style="min-height:180px"><div class="empty-state__mark">${icon("clock")}</div><h2>今天已经没有可订时段</h2><p>换个日期再看看</p></div>`
        }
      </div>`;
    screenTools.innerHTML = "";
  }

  function draftFromSelection(state) {
    const { date, pitchId, times } = bookingSelection;
    const pitch = state.pitches.find((item) => item.id === pitchId);
    if (!pitch || !times.length) return null;
    const slot = state.schedule[date]?.[pitchId]?.[times[0]];
    if (!slot) return null;
    const amount = Number(bookingMode === "half" ? slot.halfPrice : slot.fullPrice);
    return {
      date,
      pitchId,
      pitchName: pitch.name,
      pitchShortName: pitch.shortName,
      pitchCapacity: pitch.capacity,
      times: [...times].sort(),
      mode: bookingMode,
      teamName: bookingTeam.trim(),
      startTime: slot.startTime,
      endTime: slot.endTime,
      durationHours: 2,
      halfPrice: Number(slot.halfPrice),
      fullPrice: Number(slot.fullPrice),
      opponents: (slot.bookings || []).map((booking) => ({
        teamName: booking.teamName || "已预约球队",
        teamLevel: booking.teamLevel || "水平待确认",
        jerseyColor: booking.jerseyColor || "球衣待确认",
        mode: booking.mode || "half",
      })),
      amount,
      savedAt: new Date().toISOString(),
    };
  }

  function readDraft() {
    try {
      return JSON.parse(sessionStorage.getItem(DRAFT_KEY));
    } catch (error) {
      return null;
    }
  }

  function writeDraft(draft) {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  }

  function beverageCart(state = PitchStore.load()) {
    const lines = [];
    Object.entries(beverageSelection).forEach(([beverageId, units]) => {
      const beverage = (state.beverages || []).find((item) => item.id === beverageId);
      if (!beverage) return;
      if (Number(units.box || 0) > 0) {
        lines.push({
          beverageId,
          name: beverage.name,
          mark: beverage.mark,
          image: beverage.image || "",
          unit: "box",
          unitLabel: `箱（${beverage.unitsPerBox}瓶）`,
          quantity: Number(units.box),
          unitPrice: Number(beverage.boxPrice),
          amount: Number(units.box) * Number(beverage.boxPrice),
        });
      }
    });
    return {
      lines,
      amount: lines.reduce((sum, line) => sum + line.amount, 0),
    };
  }

  function beveragePayload() {
    return beverageCart().lines.map((line) => ({
      beverageId: line.beverageId,
      unit: line.unit,
      quantity: line.quantity,
    }));
  }

  function syncBeveragePricing() {
    const cart = beverageCart();
    const draft = readDraft();
    const total = Number(draft?.amount || 0) + cart.amount;
    document.querySelectorAll("[data-beverage-quantity]").forEach((node) => {
      const selected = beverageSelection[node.dataset.id] || { box: 0 };
      node.textContent = selected[node.dataset.unit] || 0;
    });
    document.querySelectorAll("[data-beverage-option]").forEach((node) => {
      const selected = beverageSelection[node.dataset.id] || { box: 0 };
      node.classList.toggle("is-selected", Number(selected[node.dataset.unit] || 0) > 0);
    });
    const beverageTotal = document.getElementById("beverage-price-line");
    const grandTotal = document.getElementById("confirm-grand-total");
    const footerTotal = document.getElementById("confirm-footer-total");
    const addonTotal = document.getElementById("addon-total");
    if (beverageTotal) beverageTotal.textContent = PitchStore.money(cart.amount);
    if (grandTotal) grandTotal.textContent = PitchStore.money(total);
    if (footerTotal) footerTotal.textContent = PitchStore.money(total);
    if (addonTotal) addonTotal.textContent = cart.amount ? `已选 ${cart.lines.length} 项` : "按需加购";
  }

  function changeBeverageQuantity(id, unit, delta) {
    if (unit !== "box") return;
    const state = PitchStore.load();
    const beverage = (state.beverages || []).find((item) => item.id === id);
    if (!beverage || !beverage.active) return;
    const current = beverageSelection[id] || { box: 0 };
    const next = Math.max(Number(current[unit] || 0) + delta, 0);
    const totalBottles = next * Number(beverage.unitsPerBox);
    if (delta > 0 && totalBottles > Number(beverage.stock || 0)) {
      toast(`${beverage.name} 库存不足`);
      return;
    }
    beverageSelection[id] = { ...current, [unit]: next };
    syncBeveragePricing();
  }

  function beverageCardsMarkup(state) {
    const limit = Math.max(Number(state.settings?.maxPinnedBeverages || 1), 1);
    const active = (state.beverages || [])
      .filter((beverage) => beverage.active && beverage.pinned)
      .slice(0, limit);
    if (!active.length) {
      return `<div class="addon-empty">场馆暂未设置推荐饮品</div>`;
    }
    return active
      .map((beverage) => {
        const selected = beverageSelection[beverage.id] || { box: 0 };
        return `
          <article class="addon-item addon-item--compact">
            <div class="addon-item__identity">
              ${
                beverage.image
                  ? `<img class="addon-item__image" src="${escapeHTML(beverage.image)}" alt="${escapeHTML(beverage.name)}" />`
                  : `<span class="addon-item__mark">${escapeHTML(beverage.mark)}</span>`
              }
              <div>
                <strong>${escapeHTML(beverage.name)}</strong>
                <span>${escapeHTML(beverage.category)} · 整箱 ${beverage.unitsPerBox} 瓶 · 库存 ${beverage.stock} 瓶</span>
              </div>
            </div>
            <div class="addon-options addon-options--inline">
              <div class="addon-option addon-option--compact ${Number(selected.box) ? "is-selected" : ""}" data-beverage-option data-id="${beverage.id}" data-unit="box">
                <div class="addon-option__copy">
                  <strong>${PitchStore.money(beverage.boxPrice)} <small>/ 箱</small></strong>
                  <span>每箱 ${beverage.unitsPerBox} 瓶</span>
                </div>
                <div class="quantity-control">
                  <button type="button" data-action="beverage-dec" data-id="${beverage.id}" data-unit="box" aria-label="减少${escapeHTML(beverage.name)}箱装数量">−</button>
                  <span data-beverage-quantity data-id="${beverage.id}" data-unit="box">${selected.box || 0}</span>
                  <button type="button" data-action="beverage-inc" data-id="${beverage.id}" data-unit="box" aria-label="增加${escapeHTML(beverage.name)}箱装数量">＋</button>
                </div>
              </div>
            </div>
          </article>`;
      })
      .join("");
  }

  const TEAM_LEVELS = [
    ["娱乐", "轻松约球"],
    ["中等", "稳定配合"],
    ["强队", "对抗强度高"],
  ];
  const JERSEY_COLORS = [
    ["白色", "#f8f7f0"],
    ["黑色", "#1b2520"],
    ["绿色", "#2f7d56"],
    ["红色", "#d94b43"],
    ["蓝色", "#3f6fba"],
    ["黄色", "#e9c447"],
  ];

  function teamProfileSectionMarkup({
    sectionClass = "",
    title,
    description,
    badge,
    nameField,
    levelField,
    jerseyField,
    playerField,
    teamName,
    playerCount,
    level,
    jersey,
    showContact = false,
    contactName = "",
    contactPhone = "",
    contactNameField = "",
    contactPhoneField = "",
  }) {
    return `
      <section class="form-section team-profile-section ${sectionClass}">
        <div class="form-title-row">
          <div>
            <h3>${escapeHTML(title)}</h3>
            <p>${escapeHTML(description)}</p>
          </div>
          <span>${escapeHTML(badge)}</span>
        </div>
        <div class="team-profile-primary">
          <label class="field">
            <span>球队名称</span>
            <input name="${nameField}" maxlength="24" required data-confirm-field="${nameField}" value="${escapeHTML(teamName)}" placeholder="例如：白鹭 FC" />
          </label>
          <label class="field">
            <span>本队人数（选填）</span>
            <input name="${playerField}" type="number" inputmode="numeric" min="1" max="30" data-confirm-field="${playerField}" value="${playerCount || ""}" placeholder="14" />
          </label>
        </div>
        <fieldset class="choice-fieldset">
          <legend>球队水平</legend>
          <div class="choice-row">
            ${TEAM_LEVELS.map(
              ([value, hint]) => `
                <label class="choice-chip">
                  <input type="radio" name="${levelField}" value="${value}" data-confirm-field="${levelField}" ${level === value ? "checked" : ""} required />
                  <span><strong>${value}</strong><small>${hint}</small></span>
                </label>`
            ).join("")}
          </div>
        </fieldset>
        <fieldset class="choice-fieldset">
          <legend>球衣颜色</legend>
          <div class="jersey-row">
            ${JERSEY_COLORS.map(
              ([value, color]) => `
                <label class="jersey-choice" title="${value}">
                  <input type="radio" name="${jerseyField}" value="${value}" data-confirm-field="${jerseyField}" ${jersey === value ? "checked" : ""} required />
                  <span class="jersey-choice__swatch" style="--jersey:${color}"></span>
                  <small>${value}</small>
                </label>`
            ).join("")}
          </div>
        </fieldset>
        ${
          showContact
            ? `<div class="field-grid field-grid--two team-contact-fields">
                <label class="field">
                  <span>客队联系人（选填）</span>
                  <input name="${contactNameField}" maxlength="20" data-confirm-field="${contactNameField}" value="${escapeHTML(contactName)}" placeholder="客队联系人" />
                </label>
                <label class="field">
                  <span>客队手机号（选填）</span>
                  <input name="${contactPhoneField}" type="tel" inputmode="numeric" maxlength="11" pattern="1[3-9][0-9]{9}" data-confirm-field="${contactPhoneField}" value="${escapeHTML(contactPhone)}" placeholder="客队手机号" />
                </label>
              </div>`
            : ""
        }
      </section>`;
  }

  function teamsForOrder(order) {
    if (order.teams?.length) return order.teams;
    const fallback = [
      {
        name: order.customer?.team || "个人预约",
        level: order.customer?.teamLevel || "未填写",
        jerseyColor: order.customer?.jerseyColor || "未填写",
        contactName: order.customer?.name || "",
        contactPhone: order.customer?.phone || "",
      },
    ];
    if (order.mode === "full") {
      fallback.push({
        name: "对手待定",
        level: "待确认",
        jerseyColor: "待确认",
        contactName: "",
        contactPhone: "",
      });
    }
    return fallback;
  }

  function renderConfirm(route, state) {
    const draft = readDraft();
    if (!draft || !draft.times?.length) {
      screen.innerHTML = `
        <div class="empty-state">
          <div class="empty-state__mark">${icon("calendar")}</div>
          <h2>还没有选择时段</h2>
          <p>先选一个合适的开球时间</p>
          <button class="primary-button" type="button" data-nav="booking">去选场地</button>
        </div>`;
      return;
    }

    const user = currentUser(state);
    const times = draft.times;
    const signature = `${draft.date}|${draft.pitchId}|${draft.times.join(",")}`;
    if (confirmDraftSignature !== signature) {
      confirmDraftSignature = signature;
      confirmFormState = {
        name: user?.name || "",
        phone: user?.phone || "",
        team: draft.teamName || bookingTeam,
        teamLevel: "中等",
        jerseyColor: "白色",
        playerCount: String(draft.pitchCapacity || ""),
        team2: "",
        team2Level: "中等",
        team2JerseyColor: "白色",
        team2PlayerCount: String(draft.pitchCapacity || ""),
        team2ContactName: "",
        team2ContactPhone: "",
        note: "",
      };
      beverageSelection = {};
    }
    const cart = beverageCart(state);
    const grandTotal = Number(draft.amount) + cart.amount;
    const joinedHalf = Boolean(draft.opponents?.length);
    const selectedPitch = state.pitches?.find((item) => item.id === draft.pitchId);
    const pitchCode = draft.pitchId || selectedPitch?.id || "场地";
    const pitchArea = selectedPitch?.area || "50m × 30m";
    const startTime = times[0];
    const endTime = draft.endTime || PitchStore.endTimeFor(startTime, 2);
    const bookingStage = joinedHalf ? "约球" : draft.mode === "full" ? "全场" : "半场";
    screen.innerHTML = `
      <div class="screen-content screen-content--with-sticky screen-content--flush">
        <div class="confirm-stepbar" aria-label="订单进度">
          <span class="is-done"><i>1</i>场次已选</span>
          <span class="is-active"><i>2</i>球队信息</span>
          <span><i>3</i>提交支付</span>
        </div>
        <article class="ticket-card">
          <div class="ticket-card__hero">
            <div class="ticket-card__topline">
              <span class="ticket-card__venue">${icon("mapPin")}<span>${escapeHTML(state.venue.name)}</span></span>
              <span class="ticket-card__badge">${bookingStage}</span>
            </div>
            <div class="ticket-card__identity">
              <span class="ticket-card__pitch-badge">${escapeHTML(pitchCode)}</span>
              <div class="ticket-card__pitch-info">
                <span class="ticket-card__pitch-label">已选场地</span>
                <h2 class="ticket-card__title">七人制灯光场</h2>
                <p>${escapeHTML(pitchArea)} · ${draft.pitchCapacity || "-"} 人 / 队</p>
              </div>
            </div>
            <div class="ticket-card__schedule">
              <div class="ticket-card__schedule-item ticket-card__schedule-item--time">
                <span>${icon("clock")}开球时间</span>
                <strong>${startTime}<i>—</i>${endTime}</strong>
              </div>
              <div class="ticket-card__schedule-item ticket-card__schedule-item--date">
                <span>${icon("calendar")}预约日期</span>
                <strong><span>${PitchStore.shortDate(draft.date)}</span><small>${PitchStore.weekday(draft.date)}</small></strong>
              </div>
            </div>
          </div>
          <div class="ticket-card__booking ${joinedHalf ? "ticket-card__booking--joined" : ""}">
            ${
              joinedHalf
                ? `<div class="ticket-card__join-copy">
                    <span class="ticket-card__join-status"><i></i>可加入约战</span>
                    <strong>已有球队预订半场</strong>
                    <p>加入后占用剩余半场，与现有球队组成全场对阵</p>
                  </div>
                  <div class="ticket-card__join-price">
                    <span>半场费用</span>
                    <strong>${PitchStore.money(draft.halfPrice || draft.amount)}</strong>
                  </div>`
                : `<div class="ticket-card__booking-head">
                    <span>选择预订方式</span>
                    <small>按球队数量计费</small>
                  </div>
                  <div class="confirm-mode-choice" role="group" aria-label="选择半场或全场">
                    <button class="${draft.mode === "half" ? "is-active" : ""}" type="button" data-action="confirm-booking-mode" data-mode="half" aria-pressed="${draft.mode === "half"}">
                      <span>定半场 <small>1 支球队</small></span>
                      <strong>${PitchStore.money(draft.halfPrice || draft.amount)}</strong>
                    </button>
                    <button class="${draft.mode === "full" ? "is-active" : ""}" type="button" data-action="confirm-booking-mode" data-mode="full" aria-pressed="${draft.mode === "full"}">
                      <span>定全场 <small>2 支球队</small></span>
                      <strong>${PitchStore.money(draft.fullPrice || draft.amount)}</strong>
                    </button>
                  </div>`
            }
          </div>
        </article>

        <form id="booking-confirm-form">
          <section class="form-section">
            <h3>预订人信息</h3>
            <div class="field-grid field-grid--two">
              <label class="field">
                <span>联系人</span>
                <input name="name" autocomplete="name" required maxlength="20" data-confirm-field="name" value="${escapeHTML(confirmFormState.name)}" placeholder="请输入联系人姓名" />
              </label>
              <label class="field">
                <span>手机号</span>
                <input name="phone" type="tel" inputmode="numeric" autocomplete="tel" required pattern="1[3-9][0-9]{9}" maxlength="11" data-confirm-field="phone" value="${escapeHTML(confirmFormState.phone)}" placeholder="用于接收入场信息" />
              </label>
            </div>
          </section>

          ${teamProfileSectionMarkup({
            title: draft.mode === "full" ? "主队信息" : "我方球队",
            description:
              draft.mode === "full"
                ? "主队资料会显示在满场场次中"
                : joinedHalf
                  ? "填写资料后加入该半场约战"
                  : "用于约战匹配和现场核对",
            badge: draft.mode === "full" ? "主队" : joinedHalf ? "加入约战" : "本场展示",
            nameField: "team",
            levelField: "teamLevel",
            jerseyField: "jerseyColor",
            playerField: "playerCount",
            teamName: confirmFormState.team,
            playerCount: confirmFormState.playerCount,
            level: confirmFormState.teamLevel,
            jersey: confirmFormState.jerseyColor,
          })}

          ${
            draft.mode === "full"
              ? teamProfileSectionMarkup({
                  sectionClass: "team-profile-section--away",
                  title: "客队信息",
                  description: "填写第二支球队，提交后显示为满场双方",
                  badge: "客队",
                  nameField: "team2",
                  levelField: "team2Level",
                  jerseyField: "team2JerseyColor",
                  playerField: "team2PlayerCount",
                  teamName: confirmFormState.team2,
                  playerCount: confirmFormState.team2PlayerCount,
                  level: confirmFormState.team2Level,
                  jersey: confirmFormState.team2JerseyColor,
                  showContact: true,
                  contactName: confirmFormState.team2ContactName,
                  contactPhone: confirmFormState.team2ContactPhone,
                  contactNameField: "team2ContactName",
                  contactPhoneField: "team2ContactPhone",
                })
              : ""
          }

          <section class="form-section">
            <label class="field">
              <span>给场馆留言（选填）</span>
              <textarea name="note" maxlength="80" data-confirm-field="note" placeholder="例如：需要两套训练背心、18:30 到场">${escapeHTML(confirmFormState.note)}</textarea>
            </label>
          </section>

          <section class="form-section addon-section">
            <div class="addon-section__head">
              <div>
                <h3>饮品加购</h3>
                <p>仅展示场馆置顶饮品，整箱购买并随场地费结算</p>
              </div>
              <span id="addon-total">${cart.amount ? `已选 ${cart.lines.length} 项` : "按需加购"}</span>
            </div>
            <div class="addon-list">
              ${beverageCardsMarkup(state)}
            </div>
          </section>

          <section class="form-section">
            <h3>费用明细</h3>
            <div class="price-lines">
              ${times
                .map(
                  (time) => `
                    <div class="price-line">
                      <span>${time}—${draft.endTime || PitchStore.endTimeFor(time, 2)} · ${modeLabel(draft.mode)}</span>
                      <strong>${PitchStore.money(draft.amount)}</strong>
                    </div>`
                )
                .join("")}
              <div class="price-line">
                <span>饮品加购</span>
                <strong id="beverage-price-line">${PitchStore.money(cart.amount)}</strong>
              </div>
              <div class="price-line price-line--total">
                <span>应付金额</span>
                <strong id="confirm-grand-total">${PitchStore.money(grandTotal)}</strong>
              </div>
            </div>
          </section>

          <div class="pay-method">
            <span class="wechat-mark">微</span>
            <div class="pay-method__copy">
              <strong>微信支付</strong>
              <span>点击提交后模拟拉起支付</span>
            </div>
            <span class="radio-dot" aria-label="已选择"></span>
          </div>

          <div class="notice-box">
            ${icon("shield")}
            <span>${escapeHTML(state.settings.announcement)} 开赛前 ${state.settings.refundHours} 小时可申请退款，实际支付能力在 Demo 中使用模拟流程。</span>
          </div>
        </form>
      </div>`;

    screenTools.innerHTML = `
      <div class="confirm-footer">
        <div class="confirm-footer__price">
          <span>合计</span>
          <strong id="confirm-footer-total">${PitchStore.money(grandTotal)}</strong>
        </div>
        <button class="primary-button" type="submit" form="booking-confirm-form">
          提交订单 ${icon("arrowRight")}
        </button>
      </div>`;
  }

  function getOrderById(id, state = PitchStore.load()) {
    return state.orders.find((order) => order.id === id);
  }

  function saveActiveOrder(id) {
    sessionStorage.setItem(ACTIVE_ORDER_KEY, id);
  }

  function activeOrderId() {
    return sessionStorage.getItem(ACTIVE_ORDER_KEY);
  }

  function renderPayment(route) {
    const state = PitchStore.load();
    const id = route.params.get("id") || activeOrderId();
    const order = getOrderById(id, state);
    if (!order || order.status !== "pending") {
      screen.innerHTML = `
        <div class="empty-state">
          <div class="empty-state__mark">${icon("wallet")}</div>
          <h2>订单已失效</h2>
          <p>该订单可能已支付或取消</p>
          <button class="primary-button" type="button" data-nav="orders">查看订单</button>
        </div>`;
      screenTools.innerHTML = "";
      return;
    }
    screen.innerHTML = `
      <div class="payment-screen">
        <div class="payment-orbit">${icon("wallet")}</div>
        <h1>确认支付</h1>
        <p>${escapeHTML(order.pitchName)} · ${PitchStore.shortDate(order.date)} ${order.startTime}—${order.endTime}</p>
        <div class="payment-amount">${PitchStore.money(order.amount)}</div>
        <button class="primary-button" type="button" data-action="pay-order" data-order="${order.id}">
          ${icon("shield")} 微信支付 ${PitchStore.money(order.amount)}
        </button>
        <button class="ghost-button" type="button" data-nav="orders">稍后支付</button>
        <span class="countdown" id="payment-countdown" data-order="${order.id}">剩余 15:00</span>
        <div class="notice-box" style="width:100%;text-align:left">
          ${icon("info")}
          <span>这是演示支付，不会产生真实扣款。超时未支付的订单会自动释放所选时段。</span>
        </div>
      </div>`;
    screenTools.innerHTML = "";
    startPaymentCountdown(order);
  }

  function startPaymentCountdown(order) {
    if (paymentTimer) window.clearInterval(paymentTimer);
    const target = document.getElementById("payment-countdown");
    if (!target) return;
    const update = () => {
      const limit = Number(PitchStore.load().settings.autoCancelMinutes || 15);
      const end = new Date(order.createdAt).getTime() + limit * 60 * 1000;
      const remaining = Math.max(0, end - Date.now());
      const minutes = Math.floor(remaining / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);
      target.textContent = remaining ? `剩余 ${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}` : "支付时间已到，请重新下单";
    };
    update();
    paymentTimer = window.setInterval(update, 1000);
  }

  function renderSuccess(route) {
    const state = PitchStore.load();
    const id = route.params.get("id") || activeOrderId();
    const order = getOrderById(id, state);
    if (!order) {
      navigate("orders");
      return;
    }
    screen.innerHTML = `
      <div class="order-success">
        <span class="success-mark">${icon("check")}</span>
        <h1>预订成功</h1>
        <p>入场凭证已保存在“我的订单”</p>
        <div class="success-ticket">
          <div class="success-ticket__top">
            <div>
              <span>${escapeHTML(order.venueName)}</span>
              <strong>${escapeHTML(order.pitchName)}</strong>
            </div>
            <span class="success-ticket__status">${statusLabel(order.status)}</span>
          </div>
          <div class="success-ticket__rule"></div>
          <div class="success-ticket__meta">
            <div><span>日期</span><strong>${PitchStore.shortDate(order.date)}</strong></div>
            <div><span>时间</span><strong>${order.startTime}—${order.endTime}</strong></div>
            <div><span>方式</span><strong>${modeLabel(order.mode)}</strong></div>
            <div><span>金额</span><strong>${PitchStore.money(order.amount)}</strong></div>
          </div>
        </div>
        <div class="success-actions">
          <button class="secondary-button" type="button" data-nav="home">返回首页</button>
          <button class="primary-button" type="button" data-action="view-order" data-order="${order.id}">查看凭证 ${icon("arrowRight")}</button>
        </div>
        ${
          order.beverages?.length
            ? `<div class="notice-box" style="margin-top:14px">${icon("ticket")}<span>饮品加购：${order.beverages
                .map((line) => `${escapeHTML(line.name)} × ${line.quantity}${line.unit === "box" ? "箱" : "瓶"}`)
                .join("、")}，已一并计入订单金额。</span></div>`
            : ""
        }
        <div class="notice-box" style="margin-top:18px">
          ${icon("info")}
          <span>建议提前 10 分钟到场。前台出示入场二维码，即可领取更衣柜钥匙。客服电话：${escapeHTML(state.settings.servicePhone)}</span>
        </div>
      </div>`;
    screenTools.innerHTML = "";
  }

  function orderFilterMatch(order, filter) {
    if (filter === "all") return true;
    if (filter === "pending") return order.status === "pending";
    if (filter === "paid") return order.status === "paid";
    if (filter === "completed") return order.status === "completed";
    if (filter === "closed") return ["cancelled", "refunding", "refunded"].includes(order.status);
    return true;
  }

  function orderActions(order) {
    if (order.status === "pending") {
      return `
        <button type="button" data-action="cancel-order" data-order="${order.id}">取消订单</button>
        <button class="is-primary" type="button" data-action="pay-draft" data-order="${order.id}">去支付</button>`;
    }
    if (order.status === "paid") {
      return `
        <button type="button" data-action="refund-order" data-order="${order.id}">申请退款</button>
        <button class="is-primary" type="button" data-action="view-order" data-order="${order.id}">查看凭证</button>`;
    }
    if (order.status === "refunding") {
      return `<button class="is-primary" type="button" data-action="view-order" data-order="${order.id}">查看进度</button>`;
    }
    if (["completed", "cancelled", "refunded"].includes(order.status)) {
      return `<button class="is-primary" type="button" data-action="book-again" data-order="${order.id}">再约一场</button>`;
    }
    return "";
  }

  function renderOrders(route, state) {
    const user = currentUser(state);
    const myOrders = user
      ? state.orders
          .filter((order) => order.customer.phone === user.phone)
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      : [];
    const filtered = myOrders.filter((order) => orderFilterMatch(order, orderFilter));
    const counts = {
      all: myOrders.length,
      pending: myOrders.filter((order) => order.status === "pending").length,
      paid: myOrders.filter((order) => order.status === "paid").length,
      completed: myOrders.filter((order) => order.status === "completed").length,
      closed: myOrders.filter((order) =>
        ["cancelled", "refunding", "refunded"].includes(order.status)
      ).length,
    };

    screen.innerHTML = `
      <div class="screen-content orders-view">
        <div class="order-tabs" aria-label="筛选订单">
          ${[
            ["all", "全部"],
            ["pending", "待支付"],
            ["paid", "待使用"],
            ["completed", "已完成"],
            ["closed", "退款/取消"],
          ]
            .map(
              ([key, label]) => `
                <button class="order-tab ${orderFilter === key ? "is-active" : ""}" type="button" data-action="order-filter" data-filter="${key}">
                  ${label}${counts[key] ? ` ${counts[key]}` : ""}
                </button>`
            )
            .join("")}
        </div>

        ${
          !user
            ? `<div class="empty-state">
                <div class="empty-state__mark">${icon("user")}</div>
                <h2>登录后查看订单</h2>
                <p>你的每次开球都会保存在这里</p>
                <button class="primary-button" type="button" data-nav="login">手机号登录</button>
              </div>`
            : filtered.length
              ? `<div class="order-list">
                  ${filtered
                    .map((order) => {
                      const date = formatDateParts(order.date);
                      return `
                        <article class="order-card">
                          <div class="order-card__main" data-action="view-order" data-order="${order.id}" tabindex="0" role="button" aria-label="查看订单 ${escapeHTML(order.orderNo)}">
                            <div class="order-card__top">
                              <span>${escapeHTML(order.orderNo)}</span>
                              <span class="status-pill" data-status="${order.status}">${statusLabel(order.status)}</span>
                            </div>
                            <div class="order-card__body">
                              <div class="order-date-block">
                                <strong>${date.day}</strong>
                                <span>${date.month}</span>
                              </div>
                              <div class="order-card__info">
                                <strong>${escapeHTML(order.pitchName)}</strong>
                                <span>${PitchStore.weekday(order.date)} · ${order.startTime}—${order.endTime} · ${modeLabel(order.mode)}</span>
                              </div>
                              <span class="order-card__amount">${PitchStore.money(order.amount)}</span>
                            </div>
                          </div>
                          <div class="order-card__actions">${orderActions(order)}</div>
                        </article>`;
                    })
                    .join("")}
                </div>`
              : `<div class="empty-state">
                  <div class="empty-state__mark">${icon("ticket")}</div>
                  <h2>这里还没有订单</h2>
                  <p>选个时间，下一场球从这里开始</p>
                  <button class="primary-button" type="button" data-nav="booking">去订场</button>
                </div>`
        }
      </div>`;
    screenTools.innerHTML = "";
  }

  function qrMarkup(seedText) {
    const cells = [];
    const isFinder = (row, col, originRow, originCol) => {
      const r = row - originRow;
      const c = col - originCol;
      if (r < 0 || r > 2 || c < 0 || c > 2) return null;
      return r === 0 || r === 2 || c === 0 || c === 2 || (r === 1 && c === 1);
    };
    const seed = String(seedText)
      .split("")
      .reduce((sum, character, index) => sum + character.charCodeAt(0) * (index + 3), 17);
    for (let row = 0; row < 11; row += 1) {
      for (let col = 0; col < 11; col += 1) {
        const finders = [
          isFinder(row, col, 0, 0),
          isFinder(row, col, 0, 8),
          isFinder(row, col, 8, 0),
        ].filter((value) => value !== null);
        const dark =
          finders.length > 0
            ? finders.some(Boolean)
            : (row * 13 + col * 7 + seed) % 11 < 5;
        cells.push(`<i class="${dark ? "is-dark" : ""}"></i>`);
      }
    }
    return cells.join("");
  }

  function renderOrderDetail(route, state) {
    const order = getOrderById(route.params.get("id"), state);
    if (!order) {
      screen.innerHTML = `
        <div class="empty-state">
          <div class="empty-state__mark">${icon("receipt")}</div>
          <h2>没有找到这个订单</h2>
          <button class="primary-button" type="button" data-nav="orders">返回订单列表</button>
        </div>`;
      screenTools.innerHTML = "";
      return;
    }

    const statusDescriptions = {
      pending: "请在倒计时结束前完成支付",
      paid: "入场时出示下方二维码",
      completed: "这场球已经顺利结束",
      refunding: "运营人员正在处理你的退款申请",
      refunded: "退款已处理，所选时段已释放",
      cancelled: "订单已取消，未产生费用",
    };
    const teams = teamsForOrder(order);

    const actions =
      order.status === "pending"
        ? `<button class="secondary-button" type="button" data-action="cancel-order" data-order="${order.id}">取消订单</button>
           <button class="primary-button" type="button" data-action="pay-draft" data-order="${order.id}">立即支付</button>`
        : order.status === "paid"
          ? `<button class="secondary-button" type="button" data-action="refund-order" data-order="${order.id}">申请退款</button>
             <button class="primary-button" type="button" data-action="contact">联系场馆</button>`
          : order.status === "refunding"
            ? `<button class="secondary-button" type="button" data-action="contact">联系客服</button>
               <button class="primary-button" type="button" data-nav="orders">返回列表</button>`
            : `<button class="secondary-button" type="button" data-nav="orders">返回列表</button>
               <button class="primary-button" type="button" data-action="book-again" data-order="${order.id}">再约一场</button>`;

    screen.innerHTML = `
      <div class="order-detail-screen">
        <div class="detail-status">
          <span>${statusLabel(order.status)}</span>
          <h1>${escapeHTML(order.pitchName)}</h1>
          <p>${statusDescriptions[order.status] || ""}</p>
        </div>

        <article class="voucher-card">
          <div class="voucher-head">
            <span>${escapeHTML(order.venueName)}</span>
            <h2>${PitchStore.shortDate(order.date)} ${PitchStore.weekday(order.date)} · ${order.startTime}—${order.endTime}</h2>
            <div class="voucher-meta">
              <div><span>场地</span><strong>${escapeHTML(order.pitchName)}</strong></div>
              <div><span>预订方式</span><strong>${modeLabel(order.mode)}</strong></div>
              <div><span>金额</span><strong>${PitchStore.money(order.amount)}</strong></div>
            </div>
          </div>
          <div class="voucher-rule"></div>
          <div class="voucher-bottom">
            <div>
              <div class="voucher-info"><span>预订人</span><strong>${escapeHTML(order.customer.name)} · ${escapeHTML(teams.map((team) => team.name).join(" & ") || "个人预约")}</strong></div>
              <div class="voucher-info"><span>订单号</span><strong>${escapeHTML(order.orderNo)}</strong></div>
            </div>
            <div class="qr-code" role="img" aria-label="入场二维码示意">${qrMarkup(order.orderNo)}</div>
          </div>
        </article>

        <section class="detail-section">
          <h3>订单信息</h3>
          <div class="detail-row"><span>预约日期</span><strong>${PitchStore.shortDate(order.date)} ${PitchStore.weekday(order.date)}</strong></div>
          <div class="detail-row"><span>预约时段</span><strong>${order.startTime}—${order.endTime}</strong></div>
          <div class="detail-row"><span>预订方式</span><strong>${modeLabel(order.mode)}</strong></div>
          <div class="detail-row"><span>联系人</span><strong>${escapeHTML(order.customer.name)} ${escapeHTML(order.customer.phone)}</strong></div>
          ${teams
            .map(
              (team, index) => `
                <div class="detail-row">
                  <span>${order.mode === "full" ? (index === 0 ? "主队" : "客队") : "我方球队"}</span>
                  <strong>${escapeHTML(team.name)} · ${escapeHTML(team.level)} · ${escapeHTML(team.jerseyColor)}球衣</strong>
                </div>
                ${
                  index === 1 && (team.contactName || team.contactPhone)
                    ? `<div class="detail-row"><span>客队联系人</span><strong>${escapeHTML(team.contactName || "未填写")} ${escapeHTML(team.contactPhone || "")}</strong></div>`
                    : ""
                }`
            )
            .join("")}
          <div class="detail-row"><span>支付方式</span><strong>${escapeHTML(order.paymentMethod)}</strong></div>
          <div class="detail-row"><span>下单时间</span><strong>${PitchStore.formatDateTime(order.createdAt)}</strong></div>
          <div class="detail-row"><span>留言</span><strong>${escapeHTML(order.note || "无")}</strong></div>
        </section>

        ${
          order.beverages?.length
            ? `<section class="detail-section">
                <h3>饮品加购</h3>
                ${order.beverages
                  .map(
                    (line) => `
                      <div class="detail-row">
                        <span>${escapeHTML(line.name)} · ${line.quantity}${escapeHTML(line.unitLabel)}</span>
                        <strong>${PitchStore.money(line.amount)}</strong>
                      </div>`
                  )
                  .join("")}
                <div class="detail-row"><span>饮品合计</span><strong>${PitchStore.money(order.beverageAmount)}</strong></div>
              </section>`
            : ""
        }

        <div class="detail-actions">${actions}</div>
      </div>`;
    screenTools.innerHTML = "";
  }

  function renderProfile(route, state) {
    const user = currentUser(state);
    const myOrders = user
      ? state.orders.filter((order) => order.customer.phone === user.phone)
      : [];
    const upcoming = myOrders.filter((order) => order.status === "paid").length;
    const displayUser = user || {
      name: "点击登录",
      phone: "登录后同步订单与入场凭证",
      initials: "球",
      orders: 0,
      spend: 0,
      joined: "",
    };
    screen.innerHTML = `
      <div style="padding-top:4px">
        <section class="profile-hero">
          <div class="profile-top">
            <span class="profile-avatar">${escapeHTML(displayUser.initials || displayUser.name.slice(0, 1))}</span>
            <div class="profile-copy">
              <h1>${escapeHTML(displayUser.name)}</h1>
              <span>${escapeHTML(displayUser.phone)}</span>
            </div>
            ${
              user
                ? `<span class="member-tag">边线常客</span>`
                : `<button class="member-tag" type="button" data-nav="login" style="background:transparent;cursor:pointer">去登录</button>`
            }
          </div>
          <div class="profile-stats">
            <div><strong>${user ? displayUser.orders : 0}</strong><span>累计订场</span></div>
            <div><strong>${user ? PitchStore.money(displayUser.spend) : "—"}</strong><span>累计消费</span></div>
            <div><strong>${user ? upcoming : 0}</strong><span>待开球</span></div>
          </div>
        </section>

        <section class="profile-menu">
          <button class="profile-menu__item" type="button" data-nav="orders">
            <span class="profile-menu__icon">${icon("ticket")}</span>
            <strong>我的订单</strong><span>${myOrders.length} 笔</span>${icon("chevronRight")}
          </button>
          <button class="profile-menu__item" type="button" data-action="feature-preview" data-feature="收藏场地">
            <span class="profile-menu__icon">${icon("heart")}</span>
            <strong>收藏场地</strong><span>1 个</span>${icon("chevronRight")}
          </button>
          <button class="profile-menu__item" type="button" data-action="feature-preview" data-feature="常用球队">
            <span class="profile-menu__icon">${icon("users")}</span>
            <strong>常用球队</strong><span>白鹭 FC</span>${icon("chevronRight")}
          </button>
          <button class="profile-menu__item" type="button" data-action="contact">
            <span class="profile-menu__icon">${icon("phone")}</span>
            <strong>联系场馆</strong><span>${escapeHTML(state.settings.servicePhone)}</span>${icon("chevronRight")}
          </button>
          <button class="profile-menu__item" type="button" data-action="feature-preview" data-feature="设置">
            <span class="profile-menu__icon">${icon("settings")}</span>
            <strong>设置</strong><span></span>${icon("chevronRight")}
          </button>
          ${
            user
              ? `<button class="profile-menu__item" type="button" data-action="logout">
                  <span class="profile-menu__icon">${icon("logout")}</span>
                  <strong>退出演示账号</strong><span></span>${icon("chevronRight")}
                </button>`
              : ""
          }
        </section>
      </div>`;
    screenTools.innerHTML = "";
  }

  function renderLogin() {
    screen.innerHTML = `
      <div class="login-screen">
        <span class="login-mark">边线</span>
        <h1>登录边线球场</h1>
        <p>使用手机号登录，查看订单和入场凭证。演示环境不会发送真实短信。</p>
        <form id="login-form">
          <div class="field-grid">
            <label class="field">
              <span>手机号</span>
              <input name="phone" type="tel" inputmode="numeric" maxlength="11" required pattern="1[3-9][0-9]{9}" value="${escapeHTML(localStorage.getItem(USER_KEY) || "13800138000")}" placeholder="请输入手机号" />
            </label>
            <label class="field code-field">
              <span>验证码</span>
              <input name="code" inputmode="numeric" maxlength="4" required placeholder="请输入 4 位验证码" />
              <button type="button" data-action="send-code">获取验证码</button>
            </label>
          </div>
          <button class="primary-button" type="submit">登录并返回</button>
        </form>
        <p class="login-note">演示验证码：8888<br />首个 Demo 账号已预填为 13800138000</p>
      </div>`;
    screenTools.innerHTML = "";
  }

  function render() {
    if (paymentTimer) {
      window.clearInterval(paymentTimer);
      paymentTimer = null;
    }
    const state = PitchStore.load();
    const route = routeInfo();
    const previousScroll = screen.scrollTop;
    document.querySelector(".phone-shell").dataset.route = route.path;
    renderHeader(route, state);
    renderNavigation(route);

    switch (route.path) {
      case "home":
        renderHome(route, state);
        break;
      case "booking":
        renderBooking(route, state);
        break;
      case "confirm":
        renderConfirm(route, state);
        break;
      case "payment":
        renderPayment(route, state);
        break;
      case "success":
        renderSuccess(route, state);
        break;
      case "orders":
        renderOrders(route, state);
        break;
      case "order":
        renderOrderDetail(route, state);
        break;
      case "profile":
        renderProfile(route, state);
        break;
      case "login":
        renderLogin();
        break;
      default:
        location.replace("#home");
        return;
    }
    document.title = `${state.venue.shortName} · ${
      { home: "在线订场", booking: "选择时段", orders: "我的订单", profile: "个人中心" }[
        route.path
      ] || "订场"
    }`;
    if (["home", "booking"].includes(route.path)) {
      requestAnimationFrame(() => {
        screen.scrollTop = route.path === "booking" ? Math.min(previousScroll, screen.scrollHeight) : 0;
      });
    } else {
      requestAnimationFrame(() => {
        screen.scrollTop = 0;
      });
    }
  }

  function toast(message, type = "success") {
    const node = document.createElement("div");
    node.className = "toast";
    node.innerHTML = `${icon(type === "error" ? "info" : "check")}<span>${escapeHTML(message)}</span>`;
    toastRegion.appendChild(node);
    window.setTimeout(() => node.remove(), 2600);
  }

  function showLoading(label = "正在处理") {
    const overlay = document.createElement("div");
    overlay.className = "loading-overlay";
    overlay.id = "global-loading";
    overlay.innerHTML = `<span class="loader"></span><span>${escapeHTML(label)}</span>`;
    document.body.appendChild(overlay);
  }

  function hideLoading() {
    document.getElementById("global-loading")?.remove();
  }

  function openModal({ title, message, confirmText = "确认", cancelText = "取消", onConfirm, hideCancel = false }) {
    modalConfirmHandler = onConfirm || null;
    modalRoot.innerHTML = `
      <div class="modal-backdrop" data-modal-close="true">
        <section class="modal-sheet" role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <h2 id="modal-title">${escapeHTML(title)}</h2>
          <p>${escapeHTML(message)}</p>
          <div class="modal-actions" style="${hideCancel ? "grid-template-columns:1fr" : ""}">
            ${hideCancel ? "" : `<button class="secondary-button" type="button" data-action="close-modal">${escapeHTML(cancelText)}</button>`}
            <button class="primary-button" type="button" data-action="confirm-modal">${escapeHTML(confirmText)}</button>
          </div>
        </section>
      </div>`;
    document.querySelector('[data-action="confirm-modal"]')?.focus();
  }

  function closeModal() {
    modalRoot.innerHTML = "";
    modalConfirmHandler = null;
  }

  function goBack() {
    if (history.length > 1) history.back();
    else navigate("home");
  }

  function handleSelectSession(time, pitchId, date) {
    if (bookingSelection.date !== date || bookingSelection.pitchId !== pitchId) {
      bookingSelection = { date, pitchId, times: [] };
    }
    if (bookingSelection.times.includes(time)) {
      bookingSelection.times = [];
    } else {
      bookingSelection.times = [time];
    }
    render();
  }

  function handleConfirmSubmit() {
    const form = document.getElementById("booking-confirm-form");
    if (!form || !form.reportValidity()) return;
    const draft = readDraft();
    if (!draft) {
      toast("所选时段已失效，请重新选择", "error");
      navigate("booking");
      return;
    }
    const formData = new FormData(form);
    try {
      const order = PitchStore.createOrder({
        ...draft,
        name: formData.get("name"),
        phone: formData.get("phone"),
        team: formData.get("team"),
        teamLevel: formData.get("teamLevel"),
        jerseyColor: formData.get("jerseyColor"),
        playerCount: formData.get("playerCount"),
        team2: formData.get("team2"),
        team2Level: formData.get("team2Level"),
        team2JerseyColor: formData.get("team2JerseyColor"),
        team2PlayerCount: formData.get("team2PlayerCount"),
        team2ContactName: formData.get("team2ContactName"),
        team2ContactPhone: formData.get("team2ContactPhone"),
        note: formData.get("note"),
        times: draft.times,
        beverages: beveragePayload(),
      });
      saveActiveOrder(order.id);
      navigate("payment", { id: order.id });
    } catch (error) {
      toast(error.message || "创建订单失败", "error");
    }
  }

  function handleLoginSubmit() {
    const form = document.getElementById("login-form");
    if (!form || !form.reportValidity()) return;
    const formData = new FormData(form);
    const phone = String(formData.get("phone") || "");
    const code = String(formData.get("code") || "");
    if (code !== "8888") {
      toast("演示验证码为 8888", "error");
      return;
    }
    localStorage.setItem(USER_KEY, phone);
    localStorage.removeItem(GUEST_KEY);
    toast("登录成功");
    navigate("profile");
  }

  function payOrder(id) {
    const order = getOrderById(id);
    if (!order) return;
    showLoading("正在连接微信支付");
    window.setTimeout(() => {
      try {
        PitchStore.payOrder(id);
        hideLoading();
        saveActiveOrder(id);
        navigate("success", { id });
      } catch (error) {
        hideLoading();
        toast(error.message || "支付失败", "error");
      }
    }, 850);
  }

  function handleScreenClick(event) {
    const navigation = event.target.closest("[data-nav]");
    if (navigation) {
      navigate(navigation.dataset.nav);
      return;
    }
    const target = event.target.closest("[data-action]");
    if (!target || target.disabled) return;
    const action = target.dataset.action;

    if (action === "home-date") {
      homeDate = target.dataset.date;
      render();
      return;
    }
    if (action === "book-date" || action === "book-evening") {
      const params = { date: target.dataset.date || homeDate };
      if (action === "book-evening") {
        params.pitch = "A1";
        toast("已为你定位到夜场时段");
      }
      navigate("booking", params);
      return;
    }
    if (action === "booking-date") {
      bookingTime = "";
      bookingSelection = { date: target.dataset.date, pitchId: "", times: [] };
      navigate("booking", { date: target.dataset.date });
      return;
    }
    if (action === "booking-time") {
      bookingTime = target.dataset.time;
      navigate("booking", { date: bookingSelection.date, time: bookingTime });
      return;
    }
    if (action === "prebook-session") {
      bookingSelection = {
        date: target.dataset.date,
        pitchId: target.dataset.pitch,
        times: [target.dataset.time],
      };
      bookingMode = "half";
      bookingTeam = "";
      const draft = draftFromSelection(PitchStore.load());
      if (!draft) {
        toast("该场次当前不可预订", "error");
        return;
      }
      confirmDraftSignature = "";
      beverageSelection = {};
      writeDraft(draft);
      navigate("confirm");
      return;
    }
    if (action === "booking-mode") {
      bookingMode = target.dataset.mode === "full" ? "full" : "half";
      const selectedSlot = bookingSelection.times.length
        ? PitchStore.load().schedule[bookingSelection.date]?.[bookingSelection.pitchId]?.[
            bookingSelection.times[0]
          ]
        : null;
      if (
        bookingMode === "full" &&
        selectedSlot &&
        PitchStore.occupiedUnits(selectedSlot) > 0
      ) {
        bookingSelection.times = [];
        toast("该场次只剩半场，请重新选择");
      }
      render();
      return;
    }
    if (action === "booking-pitch") {
      if (target.dataset.pitch !== bookingSelection.pitchId) bookingSelection.times = [];
      bookingSelection.pitchId = target.dataset.pitch;
      navigate("booking", {
        date: target.dataset.date,
        pitch: target.dataset.pitch,
      });
      return;
    }
    if (action === "open-map") {
      const state = PitchStore.load();
      const keyword = encodeURIComponent(
        state.venue.navigationAddress || state.venue.address || "海口市琼山区滨江足球场"
      );
      window.open(
        `https://uri.amap.com/search?keyword=${keyword}&city=${encodeURIComponent(
          "海口"
        )}&src=sideline-demo&coordinate=gaode&callnative=1`,
        "_blank",
        "noopener,noreferrer"
      );
      return;
    }
    if (action === "select-session") {
      handleSelectSession(target.dataset.time, target.dataset.pitch, target.dataset.date);
      return;
    }
    if (action === "to-confirm") {
      if (!bookingTeam.trim()) {
        toast("请先填写球队名称", "error");
        const input = document.getElementById("booking-team-input");
        input?.focus();
        return;
      }
      const draft = draftFromSelection(PitchStore.load());
      if (!draft) {
        toast("请先选择时段", "error");
        return;
      }
      confirmDraftSignature = "";
      beverageSelection = {};
      writeDraft(draft);
      navigate("confirm");
      return;
    }
    if (action === "confirm-booking-mode") {
      const draft = readDraft();
      if (!draft) return;
      const mode = target.dataset.mode === "full" ? "full" : "half";
      const slot = PitchStore.load().schedule[draft.date]?.[draft.pitchId]?.[draft.times[0]];
      if (!slot) {
        toast("所选场次已失效，请重新选择", "error");
        return;
      }
      if (mode === "full" && PitchStore.occupiedUnits(slot) > 0) {
        toast("该场次只剩半场，无法选择全场", "error");
        return;
      }
      draft.mode = mode;
      draft.amount = Number(mode === "half" ? slot.halfPrice : slot.fullPrice);
      writeDraft(draft);
      confirmDraftSignature = `${draft.date}|${draft.pitchId}|${draft.times.join(",")}`;
      render();
      return;
    }
    if (action === "order-filter") {
      orderFilter = target.dataset.filter;
      render();
      return;
    }
    if (action === "beverage-inc" || action === "beverage-dec") {
      changeBeverageQuantity(
        target.dataset.id,
        target.dataset.unit,
        action === "beverage-inc" ? 1 : -1
      );
      return;
    }
    if (action === "view-order") {
      navigate("order", { id: target.dataset.order });
      return;
    }
    if (action === "pay-draft" || action === "pay-order") {
      payOrder(target.dataset.order);
      return;
    }
    if (action === "cancel-order") {
      openModal({
        title: "取消这笔订单？",
        message: "待支付订单取消后，所选时段会立即释放。",
        confirmText: "确认取消",
        onConfirm: () => {
          try {
            PitchStore.cancelOrder(target.dataset.order, "user");
            closeModal();
            toast("订单已取消");
            render();
          } catch (error) {
            toast(error.message, "error");
          }
        },
      });
      return;
    }
    if (action === "refund-order") {
      openModal({
        title: "申请退款",
        message: "提交后由场馆运营人员审核。演示环境中可前往后台“订单管理”完成审核。",
        confirmText: "提交申请",
        onConfirm: () => {
          try {
            PitchStore.requestRefund(target.dataset.order);
            closeModal();
            toast("退款申请已提交");
            render();
          } catch (error) {
            toast(error.message, "error");
          }
        },
      });
      return;
    }
    if (action === "book-again") {
      const order = getOrderById(target.dataset.order);
      if (order) {
        bookingSelection = { date: order.date, pitchId: order.pitchId, times: [] };
        navigate("booking", { date: order.date, pitch: order.pitchId });
      }
      return;
    }
    if (action === "contact") {
      const state = PitchStore.load();
      openModal({
        title: "联系边线球场",
        message: `${state.venue.address}\n客服电话：${state.settings.servicePhone}\n营业时间：${state.venue.openTime}—${state.venue.closeTime}`,
        confirmText: "我知道了",
        hideCancel: true,
        onConfirm: closeModal,
      });
      return;
    }
    if (action === "notifications") {
      toast("暂无新消息");
      return;
    }
    if (action === "feature-preview") {
      toast(`${target.dataset.feature}将在后续版本开放`);
      return;
    }
    if (action === "go-back") {
      goBack();
      return;
    }
    if (action === "send-code") {
      toast("演示验证码 8888 已填好提示");
      const codeInput = document.querySelector('#login-form input[name="code"]');
      if (codeInput) {
        codeInput.value = "8888";
        codeInput.focus();
      }
      return;
    }
    if (action === "logout") {
      openModal({
        title: "退出演示账号？",
        message: "退出后仍可浏览场地，订单页需要重新登录。",
        confirmText: "退出登录",
        onConfirm: () => {
          localStorage.setItem(GUEST_KEY, "1");
          closeModal();
          toast("已退出登录");
          navigate("profile");
        },
      });
      return;
    }
    if (action === "close-modal") {
      closeModal();
      return;
    }
    if (action === "confirm-modal") {
      if (modalConfirmHandler) modalConfirmHandler();
    }
  }

  screen.addEventListener("click", handleScreenClick);
  screenTools.addEventListener("click", handleScreenClick);

  screen.addEventListener("input", (event) => {
    if (event.target.id === "booking-team-input") {
      bookingTeam = event.target.value;
      return;
    }
    const field = event.target.dataset.confirmField;
    if (field) {
      confirmFormState[field] = event.target.value;
    }
  });

  screen.addEventListener("keydown", (event) => {
    const target = event.target.closest(".order-card__main");
    if (target && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      navigate("order", { id: target.dataset.order });
    }
  });

  document.addEventListener("submit", (event) => {
    if (event.target.id === "booking-confirm-form") {
      event.preventDefault();
      handleConfirmSubmit();
    }
    if (event.target.id === "login-form") {
      event.preventDefault();
      handleLoginSubmit();
    }
  });

  header.addEventListener("click", (event) => {
    const nav = event.target.closest("[data-nav]");
    if (nav) {
      navigate(nav.dataset.nav);
      return;
    }
    const target = event.target.closest("[data-action]");
    if (!target) return;
    if (target.dataset.action === "go-back") goBack();
    if (target.dataset.action === "notifications") toast("暂无新消息");
    if (target.dataset.action === "contact") {
      const state = PitchStore.load();
      openModal({
        title: "联系边线球场",
        message: `${state.venue.address}\n客服电话：${state.settings.servicePhone}`,
        confirmText: "我知道了",
        hideCancel: true,
        onConfirm: closeModal,
      });
    }
  });

  bottomNav.addEventListener("click", (event) => {
    const target = event.target.closest("[data-nav]");
    if (target) navigate(target.dataset.nav);
  });

  modalRoot.addEventListener("click", (event) => {
    if (event.target.dataset.modalClose === "true") closeModal();
    const target = event.target.closest("[data-action]");
    if (!target) return;
    if (target.dataset.action === "close-modal") closeModal();
    if (target.dataset.action === "confirm-modal" && modalConfirmHandler) {
      modalConfirmHandler();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && modalRoot.childElementCount) closeModal();
  });

  window.addEventListener("hashchange", render);
  window.addEventListener("pitch-store-change", () => {
    if (!modalRoot.childElementCount) render();
  });
  window.addEventListener("storage", () => {
    if (!modalRoot.childElementCount) render();
  });

  render();
})();
