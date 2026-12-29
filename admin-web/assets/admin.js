(function () {
  const root = document.getElementById("admin-root");
  const toastRegion = document.getElementById("toast-region");
  const modalRoot = document.getElementById("modal-root");
  const PAGE_META = {
    overview: { label: "运营总览", crumb: "场馆运营 / 今日概览" },
    orders: { label: "订单管理", crumb: "场馆运营 / 订单管理" },
    schedule: { label: "排期管理", crumb: "场馆运营 / 场地排期" },
    pitches: { label: "场地管理", crumb: "场馆运营 / 场地配置" },
    beverages: { label: "饮品管理", crumb: "场馆运营 / 饮品加购" },
    venue: { label: "场馆信息", crumb: "场馆运营 / 场馆资料" },
    users: { label: "用户管理", crumb: "场馆运营 / 球友列表" },
    settings: { label: "预约设置", crumb: "场馆运营 / 规则设置" },
  };

  let orderQuery = "";
  let orderStatus = "all";
  let orderPage = 1;
  const ORDER_PAGE_SIZE = 20;
  let userQuery = "";
  let scheduleDate = PitchStore.dateKey(PitchStore.addDays(new Date(), 1));
  let modalConfirmHandler = null;
  let currentState = null;
  let renderSeq = 0;
  let searchTimer = null;

  const iconPaths = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    receipt:
      '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    calendar:
      '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01"/>',
    pitch: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M3 12h4M17 12h4"/><circle cx="12" cy="12" r="3"/>',
    venue:
      '<path d="M3 21h18M5 21V8l7-4 7 4v13"/><path d="M9 21v-7h6v7M8 11h.01M16 11h.01"/>',
    users:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    settings:
      '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1A1.7 1.7 0 0 0 9 4.6 1.7 1.7 0 0 0 10 3v-.2h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 21h16"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    arrowUpRight: '<path d="M7 17 17 7M8 7h9v9"/>',
    arrowLeft: '<path d="m15 18-6-6 6-6"/>',
    arrowRight: '<path d="m9 18 6-6-6-6"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    logout: '<path d="M10 17l5-5-5-5M15 12H3"/><path d="M13 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    wallet: '<path d="M4 6h14a2 2 0 0 1 2 2v11H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/><path d="M16 12h5v4h-5a2 2 0 0 1 0-4Z"/>',
    usersSmall:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/>',
    trend: '<path d="m3 17 6-6 4 4 8-9"/><path d="M15 6h6v6"/>',
    alert: '<path d="M10.3 3.8 2.6 18a2 2 0 0 0 1.8 3h15.2a2 2 0 0 0 1.8-3L13.7 3.8a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
    mapPin:
      '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    phone:
      '<path d="M6.3 3.5h3l1.3 4-2 1.5a15 15 0 0 0 6.4 6.4l1.5-2 4 1.3v3a2.5 2.5 0 0 1-2.7 2.5C10.5 19.4 4.6 13.5 3.8 6.2a2.5 2.5 0 0 1 2.5-2.7Z"/>',
    x: '<path d="m6 6 12 12M18 6 6 18"/>',
    edit: '<path d="m4 20 4.3-1 10.5-10.5a2.1 2.1 0 0 0-3-3L5.3 16 4 20Z"/><path d="m14.5 6.8 3 3"/>',
    refresh:
      '<path d="M20 7v5h-5"/><path d="M4 17v-5h5"/><path d="M6.1 8A7 7 0 0 1 18.7 6L20 12M4 12l1.3 6A7 7 0 0 0 17.9 16"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    bolt: '<path d="m13 2-8 12h7l-1 8 8-12h-7l1-8Z"/>',
    ticket:
      '<path d="M4 5h16v4a3 3 0 0 0 0 6v4H4v-4a3 3 0 0 0 0-6V5Z"/><path d="M14 5v14" stroke-dasharray="2 3"/>',
    drink:
      '<path d="M6 8h12l-1.2 12.2a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8L6 8Z"/><path d="M5 4h14v4H5zM9 12h6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    shield:
      '<path d="M12 3 5 6v5c0 4.6 2.8 8.3 7 10 4.2-1.7 7-5.4 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
  };

  function icon(name) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] || iconPaths.info}</svg>`;
  }

  function escapeHTML(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function auth() {
    return Boolean(AdminAPI.token());
  }

  function adminName() {
    const profile = AdminAPI.adminProfile();
    return (profile && (profile.displayName || profile.username)) || "管理员";
  }

  function adminInitial() {
    return adminName().slice(0, 1);
  }

  function currentPath() {
    const value = location.hash.replace(/^#\/?/, "") || "overview";
    return PAGE_META[value] ? value : "overview";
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
    return mode === "full" ? "全场 · 2 队" : "半场 · 1 队";
  }

  function teamsForOrder(order) {
    if (order.teams?.length) return order.teams;
    const teams = [
      {
        name: order.customer?.team || "个人预约",
        level: order.customer?.teamLevel || "未填写",
        jerseyColor: order.customer?.jerseyColor || "未填写",
        contactName: order.customer?.name || "",
        contactPhone: order.customer?.phone || "",
      },
    ];
    if (order.mode === "full") {
      teams.push({
        name: "对手待定",
        level: "待确认",
        jerseyColor: "待确认",
        contactName: "",
        contactPhone: "",
      });
    }
    return teams;
  }

  function orderTeamNames(order) {
    return teamsForOrder(order)
      .map((team) => team.name)
      .join(" & ");
  }

  function todayLabel() {
    const now = new Date();
    const weekday = PitchStore.weekday(PitchStore.dateKey(now));
    return `今天是 ${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 ${weekday}`;
  }

  function isPast(date, time) {
    const selected = PitchStore.parseDate(date);
    selected.setHours(Number(time.slice(0, 2)), Number(time.slice(3, 5)), 0, 0);
    return selected <= new Date();
  }

  function renderLogin() {
    root.innerHTML = `
      <div class="login-layout">
        <section class="login-visual">
          <a class="brand-lockup" href="https://sideline-pitch-demo.onrender.com/" target="_blank" rel="noreferrer">
            <span class="brand-ball"></span>
            <div><strong>边线球场</strong><span>单场馆运营 Demo</span></div>
          </a>
          <div class="login-visual__copy">
            <span>MORE THAN A PITCH</span>
            <h1>让每一片<br />草皮都有节奏。</h1>
            <p>从一张订单到一整个夜晚的排期，实时掌握场地的开放、预订与收入，让运营动作始终快过开球时间。</p>
          </div>
          <div class="login-visual__stats">
            <div><strong>11</strong><span>片灯光场地</span></div>
            <div><strong>15h</strong><span>每日开放时长</span></div>
            <div><strong>4.9</strong><span>球友综合评分</span></div>
          </div>
        </section>

        <section class="login-panel">
          <div class="login-form-wrap">
            <span class="login-form-wrap__kicker">场馆运营台</span>
            <h2>欢迎回来</h2>
            <p>使用云托管后台管理员账号登录，管理场地、订单与排期。</p>
            <form id="admin-login-form">
              <label class="form-field">
                <span>管理员账号</span>
                <input name="account" autocomplete="username" required />
              </label>
              <label class="form-field">
                <span>登录密码</span>
                <input name="password" type="password" autocomplete="current-password" required />
              </label>
              <button class="primary-button" type="submit">进入运营台 ${icon("arrowRight")}</button>
            </form>
            <div class="demo-account">
              ${icon("shield")}
              <span>账号由云托管后端环境变量 ADMIN_USERNAME / ADMIN_PASSWORD 配置</span>
            </div>
            <a class="login-back" href="https://sideline-pitch-demo.onrender.com/" target="_blank" rel="noreferrer">${icon("arrowLeft")} 返回用户端首页</a>
          </div>
        </section>
      </div>`;
  }

  function sidebar(state, activePath) {
    const refunding = Number((state.dashboard && state.dashboard.refunding) || 0);
    const items = [
      ["overview", "运营总览", "grid"],
      ["orders", "订单管理", "receipt", refunding],
      ["schedule", "排期管理", "calendar"],
      ["pitches", "场地管理", "pitch"],
      ["beverages", "饮品管理", "drink"],
      ["venue", "场馆信息", "venue"],
      ["users", "用户管理", "users"],
      ["settings", "预约设置", "settings"],
    ];
    return `
      <aside class="sidebar">
        <a class="sidebar__brand" href="https://sideline-pitch-demo.onrender.com/" target="_blank" rel="noreferrer">
          <span class="brand-ball"></span>
          <div><strong>边线球场</strong><span>场馆运营台</span></div>
        </a>
        <p class="sidebar__label">场馆工作区</p>
        <nav class="sidebar__nav">
          ${items
            .map(
              ([path, label, iconName, badge]) => `
                <button class="sidebar-link ${path === activePath ? "is-active" : ""}" type="button" data-admin-nav="${path}" title="${label}">
                  ${icon(iconName)}
                  <span>${label}</span>
                  ${badge ? `<small>${badge}</small>` : ""}
                </button>`
            )
            .join("")}
        </nav>
        <div class="sidebar__footer">
          <div class="sidebar-profile">
            <span class="admin-avatar">${escapeHTML(adminInitial())}</span>
            <div class="sidebar-profile__copy">
              <strong>${escapeHTML(adminName())}</strong>
              <span>场馆管理员</span>
            </div>
            <button type="button" data-admin-action="logout" aria-label="退出登录">${icon("logout")}</button>
          </div>
        </div>
      </aside>`;
  }

  function topbar(route, state) {
    const meta = PAGE_META[route];
    return `
      <header class="topbar">
        <div class="topbar__crumb">
          <span>${escapeHTML(meta.crumb)}</span>
          <strong>${escapeHTML(meta.label)}</strong>
        </div>
        <span class="topbar__date">${todayLabel()}</span>
        <span class="topbar__divider"></span>
        <div class="topbar__actions">
          <a href="https://sideline-pitch-demo.onrender.com/user/index.html" target="_blank" rel="noreferrer">
            ${icon("arrowUpRight")}<span>打开用户端</span>
          </a>
          <span class="admin-avatar" title="${escapeHTML(adminName())}">${escapeHTML(adminInitial())}</span>
        </div>
      </header>`;
  }

  function pageHead(kicker, title, description, actions = "") {
    return `
      <div class="page-head">
        <div class="page-head__copy">
          <span>${escapeHTML(kicker)}</span>
          <h1>${escapeHTML(title)}</h1>
          <p>${escapeHTML(description)}</p>
        </div>
        ${actions ? `<div class="page-head__actions">${actions}</div>` : ""}
      </div>`;
  }

  function buildTrendChart(trend) {
    const width = 660;
    const height = 230;
    const left = 42;
    const right = 18;
    const top = 22;
    const bottom = 34;
    const innerWidth = width - left - right;
    const innerHeight = height - top - bottom;
    const maxValue = Math.max(...trend.map((item) => item.revenue), 1);
    const points = trend.map((item, index) => {
      const x = left + (innerWidth / Math.max(trend.length - 1, 1)) * index;
      const y = top + innerHeight - (item.revenue / maxValue) * innerHeight;
      return { ...item, x, y };
    });
    const line = points.map((point) => `${point.x},${point.y}`).join(" ");
    const area = `${left},${top + innerHeight} ${line} ${left + innerWidth},${top + innerHeight}`;
    const grid = [0, 0.33, 0.66, 1]
      .map((ratio) => {
        const y = top + innerHeight * ratio;
        const value = Math.round(maxValue * (1 - ratio));
        return `
          <line x1="${left}" y1="${y}" x2="${width - right}" y2="${y}" stroke="rgba(16,37,28,.08)" stroke-dasharray="3 6"/>
          <text x="${left - 10}" y="${y + 3}" text-anchor="end" class="chart-empty-text">${value}</text>`;
      })
      .join("");
    return `
      <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="近七日订单营收趋势">
        <defs>
          <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#19583e" stop-opacity=".22"/>
            <stop offset="100%" stop-color="#19583e" stop-opacity="0"/>
          </linearGradient>
        </defs>
        ${grid}
        <polygon points="${area}" fill="url(#trendFill)"/>
        <polyline points="${line}" fill="none" stroke="#19583e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        ${points
          .map(
            (point) => `
              <circle cx="${point.x}" cy="${point.y}" r="4.5" fill="#fffdf7" stroke="#19583e" stroke-width="2.5"/>
              <text x="${point.x}" y="${height - 12}" text-anchor="middle" class="chart-empty-text">${point.label}</text>
              <title>${point.key}：${PitchStore.money(point.revenue)}，${point.orders} 笔订单</title>`
          )
          .join("")}
      </svg>`;
  }

  function pitchOccupancy(state, pitchId, date) {
    const slots = Object.entries(state.schedule[date]?.[pitchId] || {});
    if (!slots.length) return 0;
    const usedHalfSlots = slots.reduce(
      (sum, [, slot]) => sum + PitchStore.occupiedUnits(slot),
      0
    );
    return Math.round((usedHalfSlots / (slots.length * 2)) * 100);
  }

  function renderOverview(state) {
    const dashboard = state.dashboard || {};
    const stats = {
      todayOrders: Number(dashboard.todayOrders || 0),
      revenue: Number(dashboard.revenue || 0),
      occupancy: Number(dashboard.occupancy || 0),
      refunding: Number(dashboard.refunding || 0),
    };
    const trend = dashboard.trend || [];
    const paidRevenue = stats.revenue;
    const today = PitchStore.dateKey(new Date());
    const activePitches = state.pitches.filter((pitch) => pitch.status === "active");
    const heat = [...(dashboard.heat || [])]
      .sort((a, b) => b.occupancy - a.occupancy)
      .slice(0, 5);
    const sessions = state.orders
      .filter((order) => order.date === today && ["paid", "refunding"].includes(order.status))
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
      .slice(0, 4);

    return `
      <div class="page">
        ${pageHead(
          "今日经营",
          `你好，${adminName()}`,
          `${state.venue.name}今天有 ${stats.todayOrders} 笔预约订单，实时数据来自云托管数据库。`,
          `<button class="secondary-button" type="button" data-admin-action="refresh">${icon("refresh")} 刷新数据</button>
           <button class="primary-button" type="button" data-admin-nav="schedule">${icon("calendar")} 管理排期</button>`
        )}

        <div class="kpi-grid">
          <article class="kpi-card kpi-card--dark">
            <div class="kpi-label"><span>累计营业额</span><span>云端实时</span></div>
            <strong class="kpi-value">${PitchStore.money(paidRevenue)}</strong>
            <div class="kpi-foot"><span>已支付、退款中与已完成订单</span></div>
          </article>
          <article class="kpi-card">
            <div class="kpi-label"><span>今日订单</span><span>实时</span></div>
            <strong class="kpi-value">${stats.todayOrders}<small>笔</small></strong>
            <div class="kpi-foot"><span class="trend-up">↗ 3</span><span>近七日趋势</span></div>
          </article>
          <article class="kpi-card">
            <div class="kpi-label"><span>场地使用率</span><span>${activePitches.length} 片开放</span></div>
            <strong class="kpi-value">${stats.occupancy}<small>%</small></strong>
            <div class="kpi-foot"><span>今日全部时段</span></div>
          </article>
          <article class="kpi-card">
            <div class="kpi-label"><span>待处理退款</span><span>需跟进</span></div>
            <strong class="kpi-value">${stats.refunding}<small>笔</small></strong>
            <div class="kpi-foot"><button class="link-button" type="button" data-admin-nav="orders" style="padding:0;background:none">前往订单处理</button></div>
          </article>
        </div>

        <div class="dashboard-grid">
          <section class="panel">
            <div class="panel__head">
              <div><h2>近七日营收趋势</h2><p>按预约日期统计云端订单</p></div>
              <button class="secondary-button" type="button" data-admin-nav="orders">查看订单</button>
            </div>
            <div class="chart-wrap">${buildTrendChart(trend)}</div>
          </section>
          <section class="panel">
            <div class="panel__head">
              <div><h2>场地热度</h2><p>今日全部时段使用占比</p></div>
            </div>
            <div class="heat-list">
              ${heat
                .map(
                  (pitch) => `
                    <div class="heat-row">
                      <span class="heat-row__name">${escapeHTML(pitch.shortName)}</span>
                      <div class="heat-track"><div class="heat-fill" style="width:${pitch.occupancy}%"></div></div>
                      <span class="heat-row__value">${pitch.occupancy}%</span>
                    </div>`
                )
                .join("") || `<div class="empty-table">今日暂无场地热度数据</div>`}
            </div>
          </section>
        </div>

        <div class="bottom-grid">
          <section class="panel">
            <div class="panel__head">
              <div><h2>今日到店场次</h2><p>按开球时间排序</p></div>
              <button class="secondary-button" type="button" data-admin-nav="orders">全部订单</button>
            </div>
            ${
              sessions.length
                ? `<div class="session-list">
                    ${sessions
                      .map(
                        (order) => `
                          <button class="session-row" type="button" data-admin-action="view-order" data-order="${order.id}" style="border-left:0;border-right:0;border-top:0;background:transparent;text-align:left;cursor:pointer">
                            <span class="session-time"><strong>${order.startTime}</strong><span>— ${order.endTime}</span></span>
                            <span class="session-info"><strong>${escapeHTML(orderTeamNames(order) || order.customer.name)}</strong><span>${escapeHTML(order.pitchName)} · ${escapeHTML(order.customer.name)}</span></span>
                            <span class="session-tag">${statusLabel(order.status)}</span>
                          </button>`
                      )
                      .join("")}
                  </div>`
                : `<div class="empty-table">今天暂时没有待使用场次</div>`
            }
          </section>
          <section class="panel">
            <div class="panel__head"><div><h2>快捷操作</h2><p>常用运营动作</p></div></div>
            <div class="quick-grid">
              <button class="quick-action" type="button" data-admin-nav="schedule">${icon("calendar")}<strong>调整今日排期</strong><span>开放或关闭场地时段</span></button>
              <button class="quick-action" type="button" data-admin-action="view-refunds">${icon("receipt")}<strong>处理退款</strong><span>${stats.refunding} 笔申请待审核</span></button>
              <button class="quick-action" type="button" data-admin-nav="venue">${icon("venue")}<strong>更新场馆资料</strong><span>地址、电话与营业时间</span></button>
              <button class="quick-action" type="button" data-admin-nav="pitches">${icon("pitch")}<strong>维护场地价格</strong><span>管理场次基础价格</span></button>
            </div>
          </section>
        </div>
      </div>`;
  }

  function filteredOrders(state) {
    return ((state.ordersPage && state.ordersPage.items) || []).slice();
  }

  function orderRowActions(order) {
    const detail = `<button type="button" data-admin-action="view-order" data-order="${order.id}">详情</button>`;
    if (order.status === "pending") {
      return `${detail}<button class="emphasis" type="button" data-admin-action="confirm-payment" data-order="${order.id}">确认支付</button>`;
    }
    if (order.status === "paid") {
      return `${detail}<button class="emphasis" type="button" data-admin-action="complete-order" data-order="${order.id}">核销</button>`;
    }
    if (order.status === "refunding") {
      return `${detail}<button class="emphasis" type="button" data-admin-action="process-refund" data-order="${order.id}">处理退款</button>`;
    }
    return detail;
  }

  function renderOrders(state) {
    const page = state.ordersPage || { items: [], total: 0, page: 1, limit: ORDER_PAGE_SIZE };
    const orders = page.items || [];
    const refunding = Number((state.dashboard && state.dashboard.refunding) || 0);
    const totalPages = Math.max(Math.ceil(page.total / page.limit), 1);
    const pageButtons = Array.from({ length: totalPages }, (_, index) => index + 1)
      .filter((number) => number === 1 || number === totalPages || Math.abs(number - page.page) <= 1)
      .map((number, index, list) => {
        const prev = list[index - 1];
        const gap = prev && number - prev > 1 ? `<span class="table-muted">…</span>` : "";
        return `${gap}<button class="${number === page.page ? "is-active" : ""}" type="button" data-admin-action="order-page" data-page="${number}" ${number === page.page ? "disabled" : ""}>${number}</button>`;
      })
      .join("");
    return `
      <div class="page">
        ${pageHead(
          "订单中心",
          "订单管理",
          "查看预约详情、确认支付、完成核销并处理用户退款申请。",
          `<button class="secondary-button" type="button" data-admin-action="export-orders">${icon("download")} 导出当前列表</button>
           <button class="primary-button" type="button" data-admin-nav="schedule">${icon("calendar")} 查看排期</button>`
        )}
        <div class="toolbar">
          <label class="search-box">
            ${icon("search")}
            <input id="order-search" value="${escapeHTML(orderQuery)}" placeholder="搜索订单号、姓名、手机号或场地" aria-label="搜索订单" />
          </label>
          <div class="filter-tabs">
            ${[
              ["all", "全部"],
              ["pending", "待支付"],
              ["paid", "待使用"],
              ["refunding", `退款中${refunding ? ` ${refunding}` : ""}`],
              ["completed", "已完成"],
              ["closed", "已关闭"],
            ]
              .map(
                ([value, label]) => `
                  <button class="filter-tab ${orderStatus === value ? "is-active" : ""}" type="button" data-admin-action="order-status" data-status="${value}">${label}</button>`
              )
              .join("")}
          </div>
        </div>

        <section class="table-panel">
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>订单</th>
                  <th>预约人</th>
                  <th>场地</th>
                  <th>预约时间</th>
                  <th>金额</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                ${
                  orders.length
                    ? orders
                        .map(
                          (order) => `
                            <tr>
                              <td>
                                <div class="order-code">${escapeHTML(order.orderNo)}</div>
                                <div class="table-muted">${PitchStore.formatDateTime(order.createdAt)}</div>
                              </td>
                              <td>
                                <div class="customer-cell">
                                  <span class="table-avatar">${escapeHTML(order.customer.name.slice(0, 1))}</span>
                                  <div><strong>${escapeHTML(order.customer.name)}</strong><span>${escapeHTML(orderTeamNames(order) || "个人预约")}</span></div>
                                </div>
                              </td>
                              <td><span class="table-primary">${escapeHTML(order.pitchName)}</span><div class="table-muted">${escapeHTML(order.customer.phone)}</div></td>
                              <td><span class="table-primary">${PitchStore.shortDate(order.date)} ${order.startTime}—${order.endTime}</span><div class="table-muted">${PitchStore.weekday(order.date)} · ${modeLabel(order.mode)}</div></td>
                              <td><span class="table-primary">${PitchStore.money(order.amount)}</span></td>
                              <td><span class="status-badge" data-status="${order.status}">${statusLabel(order.status)}</span></td>
                              <td><div class="row-actions">${orderRowActions(order)}</div></td>
                            </tr>`
                        )
                        .join("")
                    : `<tr><td colspan="7"><div class="empty-table">没有找到符合条件的订单</div></td></tr>`
                }
              </tbody>
            </table>
          </div>
          <div class="table-footer">
            <span>共 ${page.total} 笔订单</span>
            <div class="pagination">
              <button type="button" data-admin-action="order-page" data-page="${Math.max(page.page - 1, 1)}" ${page.page <= 1 ? "disabled" : ""}>上一页</button>
              ${pageButtons}
              <button type="button" data-admin-action="order-page" data-page="${Math.min(page.page + 1, totalPages)}" ${page.page >= totalPages ? "disabled" : ""}>下一页</button>
            </div>
          </div>
        </section>
      </div>`;
  }

  function scheduleDates() {
    return Array.from({ length: 7 }, (_, index) =>
      PitchStore.dateKey(PitchStore.addDays(new Date(), index))
    );
  }

  function renderSchedule(state) {
    const dates = scheduleDates();
    if (!dates.includes(scheduleDate)) scheduleDate = dates[1];
    const times = PitchStore.SESSION_STARTS;
    return `
      <div class="page">
        ${pageHead(
          "场地库存",
          "排期管理",
          "点击空闲或关闭时段可即时切换开放状态，用户端会同步看到最新排期。",
          `<button class="secondary-button" type="button" data-admin-action="open-closed-slots">${icon("refresh")} 恢复关闭时段</button>
           <button class="primary-button" type="button" data-admin-action="close-evening">${icon("lock")} 关闭 20:00 后空场</button>`
        )}

        <section class="panel schedule-board">
          <div class="schedule-board__head">
            <div class="date-strip">
              ${dates
                .map((date) => {
                  const parsed = PitchStore.parseDate(date);
                  return `
                    <button class="date-chip ${date === scheduleDate ? "is-active" : ""}" type="button" data-admin-action="schedule-date" data-date="${date}">
                      <span>${PitchStore.relativeDate(date)}</span>
                      <strong>${parsed.getMonth() + 1}/${parsed.getDate()}</strong>
                    </button>`;
                })
                .join("")}
            </div>
            <div class="legend">
              <span><i></i>可开放</span>
              <span><i></i>已预订</span>
              <span><i></i>半场已订</span>
              <span><i></i>已关闭</span>
              <span><i></i>待支付</span>
            </div>
          </div>
          <div class="schedule-scroll">
            <div class="schedule-grid">
              <div class="schedule-head">场地 / 时间</div>
              ${times.map((time) => `<div class="schedule-head">${time}</div>`).join("")}
              ${state.pitches
                .map(
                  (pitch) => `
                    <div class="schedule-pitch">
                      <strong>${escapeHTML(pitch.shortName)}</strong>
                      <span>${pitch.type} · ${pitch.status === "active" ? "营业中" : "维护中"}</span>
                    </div>
                    ${times
                      .map((time) => {
                        const slot = state.schedule[scheduleDate]?.[pitch.id]?.[time];
                        if (!slot) return `<div class="slot-cell"></div>`;
                        const past = isPast(scheduleDate, time);
                        const occupied = PitchStore.occupiedUnits(slot);
                        const statusClass = past
                          ? "is-past"
                          : occupied >= 2
                            ? "is-booked"
                            : occupied === 1
                              ? "is-held"
                              : slot.status === "closed"
                                ? "is-closed"
                                : "is-available";
                        const label =
                          occupied >= 2
                            ? "已订满"
                            : occupied === 1
                              ? "半场已订"
                              : slot.status === "closed"
                                ? "关闭"
                                : `半 ${PitchStore.money(slot.halfPrice)}`;
                        return `<button class="slot-cell ${statusClass}" type="button" data-admin-action="toggle-slot" data-date="${scheduleDate}" data-pitch="${pitch.id}" data-time="${time}" title="${pitch.name} ${time} · ${label}"><span>${label}</span></button>`;
                      })
                      .join("")}`
                )
                .join("")}
            </div>
          </div>
        </section>
      </div>`;
  }

  function renderPitches(state) {
    const today = PitchStore.dateKey(new Date());
    return `
      <div class="page">
        ${pageHead(
          "场地配置",
          "场地管理",
          `当前共 ${state.pitches.length} 片场地，价格调整会自动同步到未来空闲时段。`,
          `<button class="secondary-button" type="button" data-admin-action="refresh">${icon("refresh")} 刷新</button>`
        )}
        <div class="pitch-card-grid">
          ${state.pitches
            .map(
              (pitch) => `
                <article class="pitch-admin-card">
                  <div class="pitch-admin-card__visual">
                    <span class="pitch-admin-card__code">${escapeHTML(pitch.shortName)}</span>
                    <span class="pitch-admin-card__status">${pitch.status === "active" ? "营业中" : "维护中"}</span>
                  </div>
                  <div class="pitch-admin-card__body">
                    <h3>${escapeHTML(pitch.name)}</h3>
                    <p>${escapeHTML(pitch.surface)} · ${escapeHTML(pitch.feature)}</p>
                    <div class="pitch-admin-meta">
                      <div><span>基础价格</span><strong>${PitchStore.money(pitch.basePrice)}</strong></div>
                      <div><span>使用率</span><strong>${pitchOccupancy(state, pitch.id, today)}%</strong></div>
                      <div><span>建议人数</span><strong>${pitch.capacity} 人</strong></div>
                    </div>
                    <div class="pitch-admin-card__footer">
                      <button class="secondary-button" type="button" data-admin-action="toggle-pitch" data-pitch="${pitch.id}">${pitch.status === "active" ? "设为维护" : "恢复营业"}</button>
                      <button class="primary-button" type="button" data-admin-action="edit-pitch" data-pitch="${pitch.id}">${icon("edit")} 编辑</button>
                    </div>
                  </div>
                </article>`
            )
            .join("")}
        </div>
      </div>`;
  }

  function renderBeverages(state) {
    const beverages = [...(state.beverages || [])].sort(
      (left, right) => Number(right.pinned) - Number(left.pinned)
    );
    const activeCount = beverages.filter((beverage) => beverage.active).length;
    const totalStock = beverages.reduce((sum, beverage) => sum + Number(beverage.stock || 0), 0);
    const pinnedCount = beverages.filter(
      (beverage) => beverage.active && beverage.pinned
    ).length;
    const pinLimit = Math.max(Number(state.settings?.maxPinnedBeverages || 1), 1);
    return `
      <div class="page">
        ${pageHead(
          "加购商品",
          "饮品管理",
          "管理员可新增饮品、上传商品图片、设置箱装价格、维护库存并控制上下架。",
          `<button class="primary-button" type="button" data-admin-action="add-beverage">${icon("plus")} 新增饮品</button>`
        )}
        <div class="kpi-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:13px">
          <article class="kpi-card"><div class="kpi-label"><span>饮品 SKU</span><span>全部</span></div><strong class="kpi-value">${beverages.length}<small>种</small></strong><div class="kpi-foot"><span>${activeCount} 种正在售卖</span></div></article>
          <article class="kpi-card"><div class="kpi-label"><span>当前库存</span><span>按瓶统计</span></div><strong class="kpi-value">${totalStock}<small>瓶</small></strong><div class="kpi-foot"><span>下单后自动扣减</span></div></article>
          <article class="kpi-card"><div class="kpi-label"><span>置顶饮品</span><span>用户端展示</span></div><strong class="kpi-value">${pinnedCount}<small>/ ${pinLimit} 种</small></strong><div class="kpi-foot"><span>可在预约设置调整上限</span></div></article>
        </div>
        <section class="table-panel">
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>饮品</th><th>分类</th><th>售卖方式</th><th>箱装价</th><th>当前库存</th><th>状态</th><th>操作</th></tr></thead>
              <tbody>
                ${
                  beverages.length
                    ? beverages
                        .map(
                          (beverage) => `
                            <tr>
                              <td><div class="customer-cell">${beverage.image ? `<img class="beverage-thumb" src="${escapeHTML(beverage.image)}" alt="${escapeHTML(beverage.name)}" />` : `<span class="table-avatar" style="background:#e8efcf">${escapeHTML(beverage.mark)}</span>`}<div><strong>${escapeHTML(beverage.name)}${beverage.pinned ? ' <span class="status-badge" data-status="paid" style="margin-left:6px">置顶</span>' : ""}</strong><span>${escapeHTML(beverage.id)}</span></div></div></td>
                              <td>${escapeHTML(beverage.category)}</td>
                              <td><span class="status-badge" data-status="paid">按箱</span><div class="table-muted">用户端仅按箱购买</div></td>
                              <td><span class="table-primary">${PitchStore.money(beverage.boxPrice)}</span><div class="table-muted">每箱 ${beverage.unitsPerBox} 瓶</div></td>
                              <td><span class="table-primary">${beverage.stock} 瓶</span><div class="table-muted">${beverage.stock < 48 ? "库存偏低" : "库存充足"}</div></td>
                              <td><span class="status-badge" data-status="${beverage.active ? "paid" : "cancelled"}">${beverage.active ? "售卖中" : "已下架"}</span></td>
                              <td><div class="row-actions"><button type="button" data-admin-action="toggle-beverage-pin" data-beverage="${beverage.id}">${beverage.pinned ? "取消置顶" : "置顶"}</button><button type="button" data-admin-action="toggle-beverage" data-beverage="${beverage.id}">${beverage.active ? "下架" : "上架"}</button><button class="emphasis" type="button" data-admin-action="edit-beverage" data-beverage="${beverage.id}">编辑</button></div></td>
                            </tr>`
                        )
                        .join("")
                    : `<tr><td colspan="7"><div class="empty-table">暂未添加饮品</div></td></tr>`
                }
              </tbody>
            </table>
          </div>
          <div class="table-footer"><span>共 ${beverages.length} 种饮品</span><span>取消/退款订单会自动回补库存</span></div>
        </section>
      </div>`;
  }

  function renderVenue(state) {
    return `
      <div class="page">
        ${pageHead(
          "场馆资料",
          "场馆信息",
          "修改后用户端首页与场馆联系信息会同步更新。",
          `<a class="secondary-button" href="https://sideline-pitch-demo.onrender.com/user/index.html" target="_blank" rel="noreferrer">${icon("arrowUpRight")} 查看用户端</a>`
        )}
        <div class="venue-layout">
          <section class="venue-visual">
            <img src="../assets/images/pitch-hero.jpg" alt="边线足球公园草皮" />
            <div class="venue-visual__copy">
              <span>${escapeHTML(state.venue.slogan)}</span>
              <h2>${escapeHTML(state.venue.name)}</h2>
              <p>${escapeHTML(state.venue.address)} · ${state.venue.rating} 分</p>
            </div>
          </section>
          <section class="panel">
            <div class="venue-info-grid">
              <div class="venue-stat">${icon("clock")}<span>营业时间</span><strong>${state.venue.openTime}—${state.venue.closeTime}</strong></div>
              <div class="venue-stat">${icon("phone")}<span>客服电话</span><strong>${escapeHTML(state.venue.phone)}</strong></div>
              <div class="venue-stat">${icon("pitch")}<span>开放场地</span><strong>${state.pitches.filter((pitch) => pitch.status === "active").length} / ${state.pitches.length} 片</strong></div>
              <div class="venue-stat">${icon("mapPin")}<span>用户距离</span><strong>${escapeHTML(state.venue.distance)}</strong></div>
            </div>
          </section>
        </div>

        <section class="panel venue-form-panel">
          <div class="panel__head" style="padding:0 0 18px">
            <div><h2>基础资料</h2><p>保存后立即生效</p></div>
          </div>
          <form id="venue-form">
            <div class="venue-form-grid">
              <label class="form-field"><span>场馆名称</span><input name="name" value="${escapeHTML(state.venue.name)}" required /></label>
              <label class="form-field"><span>宣传语</span><input name="slogan" value="${escapeHTML(state.venue.slogan)}" required /></label>
              <label class="form-field"><span>客服电话</span><input name="phone" value="${escapeHTML(state.venue.phone)}" required /></label>
              <label class="form-field"><span>用户端距离文案</span><input name="distance" value="${escapeHTML(state.venue.distance)}" readonly /></label>
              <label class="form-field full"><span>场馆地址</span><input name="address" value="${escapeHTML(state.venue.address)}" required /></label>
              <label class="form-field"><span>开始营业</span><input name="openTime" type="time" value="${escapeHTML(state.venue.openTime)}" required /></label>
              <label class="form-field"><span>结束营业</span><input name="closeTime" type="time" value="${escapeHTML(state.venue.closeTime)}" required /></label>
              <label class="form-field full"><span>场馆介绍</span><textarea name="description" required>${escapeHTML(state.venue.description)}</textarea></label>
            </div>
            <div class="form-actions">
              <button class="secondary-button" type="reset">恢复当前值</button>
              <button class="primary-button" type="submit">保存场馆信息</button>
            </div>
          </form>
        </section>
      </div>`;
  }

  function renderUsers(state) {
    const query = userQuery.trim().toLowerCase();
    const users = state.users.filter((user) =>
      [user.name, user.phone, user.id].join(" ").toLowerCase().includes(query)
    );
    const totalSpend = state.users.reduce((sum, user) => sum + user.spend, 0);
    return `
      <div class="page">
        ${pageHead(
          "球友运营",
          "用户管理",
          `当前共 ${state.users.length} 位预约用户，累计消费 ${PitchStore.money(totalSpend)}。`,
          `<button class="secondary-button" type="button" data-admin-action="export-users">${icon("download")} 导出用户</button>`
        )}
        <div class="kpi-grid" style="margin-bottom:13px">
          <article class="kpi-card kpi-card--dark"><div class="kpi-label"><span>注册球友</span><span>累计</span></div><strong class="kpi-value">${state.users.length}<small>人</small></strong><div class="kpi-foot"><span>本演示样例账号</span></div></article>
          <article class="kpi-card"><div class="kpi-label"><span>高频球友</span><span>≥ 6 场</span></div><strong class="kpi-value">${state.users.filter((user) => user.orders >= 6).length}<small>人</small></strong><div class="kpi-foot"><span>建议重点维护</span></div></article>
          <article class="kpi-card"><div class="kpi-label"><span>平均客单价</span><span>累计</span></div><strong class="kpi-value">${PitchStore.money(Math.round(totalSpend / Math.max(state.users.length, 1)))}</strong><div class="kpi-foot"><span>按用户累计均值</span></div></article>
          <article class="kpi-card"><div class="kpi-label"><span>本月新增</span><span>Demo</span></div><strong class="kpi-value">2<small>人</small></strong><div class="kpi-foot"><span>比上月多 1 人</span></div></article>
        </div>
        <div class="toolbar">
          <label class="search-box">${icon("search")}<input id="user-search" value="${escapeHTML(userQuery)}" placeholder="搜索球友姓名、手机号或用户编号" aria-label="搜索用户" /></label>
        </div>
        <section class="table-panel">
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>用户</th><th>手机号</th><th>累计订场</th><th>累计消费</th><th>加入时间</th><th>状态</th><th>操作</th></tr></thead>
              <tbody>
                ${
                  users.length
                    ? users
                        .map(
                          (user) => `
                            <tr>
                              <td><div class="customer-cell"><span class="table-avatar">${escapeHTML(user.initials)}</span><div><strong>${escapeHTML(user.name)}</strong><span>${escapeHTML(user.id)}</span></div></div></td>
                              <td>${escapeHTML(user.phone)}</td>
                              <td><span class="table-primary">${user.orders} 场</span></td>
                              <td><span class="table-primary">${PitchStore.money(user.spend)}</span></td>
                              <td>${escapeHTML(user.joined)}</td>
                              <td><span class="status-badge" data-status="paid">正常</span></td>
                              <td><div class="row-actions"><button type="button" data-admin-action="view-user" data-user="${user.id}">查看用户</button></div></td>
                            </tr>`
                        )
                        .join("")
                    : `<tr><td colspan="7"><div class="empty-table">没有找到对应的球友</div></td></tr>`
                }
              </tbody>
            </table>
          </div>
          <div class="table-footer"><span>共 ${users.length} 位用户</span><div class="pagination"><button class="is-active" type="button">1</button></div></div>
        </section>
      </div>`;
  }

  function renderSettings(state) {
    return `
      <div class="page">
        ${pageHead(
          "规则配置",
          "预约设置",
          "控制用户可连续预订的时长、退款窗口与待支付订单规则。",
          `<a class="secondary-button" href="https://sideline-pitch-demo.onrender.com/user/index.html" target="_blank" rel="noreferrer">${icon("arrowUpRight")} 打开用户端</a>`
        )}
        <div class="settings-layout">
          <form class="panel settings-card" id="settings-form">
            <h2>预约与退款规则</h2>
            <p>数值规则用于演示下单校验；退款申请仍需管理员在订单中审核。</p>
            <div class="settings-grid">
              <label class="form-field"><span>最短预约时长（小时）</span><input name="minDuration" type="number" min="1" max="3" value="${state.settings.minDuration}" required /></label>
              <label class="form-field"><span>最长预约时长（小时）</span><input name="maxDuration" type="number" min="1" max="6" value="${state.settings.maxDuration}" required /></label>
              <label class="form-field"><span>开赛前可退款（小时）</span><input name="refundHours" type="number" min="0" max="72" value="${state.settings.refundHours}" required /></label>
              <label class="form-field"><span>待支付保留（分钟）</span><input name="autoCancelMinutes" type="number" min="5" max="60" value="${state.settings.autoCancelMinutes}" required /></label>
              <label class="form-field"><span>用户端置顶饮品上限</span><input name="maxPinnedBeverages" type="number" min="1" max="10" value="${state.settings.maxPinnedBeverages || 1}" required /></label>
              <label class="form-field full"><span>预约须知</span><textarea name="announcement" required>${escapeHTML(state.settings.announcement)}</textarea></label>
              <label class="form-field full"><span>客服电话</span><input name="servicePhone" value="${escapeHTML(state.settings.servicePhone)}" required /></label>
              <div class="full switch-line">
                <div class="switch-line__copy"><strong>允许连续预约多个时段</strong><span>关闭后仍保留已创建的订单</span></div>
                <label class="switch"><input name="allowMultipleHours" type="checkbox" ${state.settings.allowMultipleHours ? "checked" : ""} /><span></span></label>
              </div>
            </div>
            <div class="form-actions"><button class="primary-button" type="submit">保存预约规则</button></div>
          </form>

          <div style="display:grid;gap:13px;align-content:start">
            <section class="panel settings-card">
              <h2>修改管理员密码</h2>
              <p>需验证当前密码；环境变量 ADMIN_PASSWORD 仅在首次初始化时生效，之后不会再覆盖此处修改的密码。</p>
              <form id="password-form">
                <div class="settings-grid">
                  <label class="form-field full"><span>当前密码</span><input name="currentPassword" type="password" autocomplete="current-password" required /></label>
                  <label class="form-field full"><span>新密码</span><input name="newPassword" type="password" autocomplete="new-password" minlength="8" maxlength="64" placeholder="8-64 位，同时包含字母和数字" required /></label>
                  <label class="form-field full"><span>确认新密码</span><input name="confirmPassword" type="password" autocomplete="new-password" minlength="8" maxlength="64" required /></label>
                </div>
                <div class="form-actions"><button class="primary-button" type="submit">修改密码</button></div>
              </form>
            </section>
            <section class="panel settings-card">
              <h2>云端数据说明</h2>
              <p>后台通过云端 API 读写 MySQL，与小程序端数据实时一致。</p>
              <div class="detail-list" style="margin-top:0">
                <div class="detail-list__row"><span>场馆</span><strong>${escapeHTML(state.venue.name)}</strong></div>
                <div class="detail-list__row"><span>场地数量</span><strong>${state.pitches.length} 片</strong></div>
                <div class="detail-list__row"><span>未来排期</span><strong>16 天</strong></div>
                <div class="detail-list__row"><span>存储方式</span><strong>MySQL 数据库</strong></div>
                <div class="detail-list__row"><span>最后刷新</span><strong>${PitchStore.formatDateTime(state.updatedAt)}</strong></div>
              </div>
              <div class="detail-list" style="margin-top:18px">
                <div class="detail-list__row"><span>API 地址</span><strong>${escapeHTML((window.SIDELINE_ADMIN_CONFIG || {}).apiBase || "同域 /api")}</strong></div>
              </div>
            </section>
          </div>
        </div>
      </div>`;
  }

  function renderPage(path, state) {
    const pages = {
      overview: renderOverview,
      orders: renderOrders,
      schedule: renderSchedule,
      pitches: renderPitches,
      beverages: renderBeverages,
      venue: renderVenue,
      users: renderUsers,
      settings: renderSettings,
    };
    return (pages[path] || renderOverview)(state);
  }

  function renderError(message) {
    root.innerHTML = `
      <div class="login-layout">
        <section class="login-panel" style="width:100%">
          <div class="login-form-wrap">
            <span class="login-form-wrap__kicker">加载失败</span>
            <h2>无法读取后台数据</h2>
            <p>${escapeHTML(message || "请检查网络或 API 地址配置")}</p>
            <button class="primary-button" type="button" data-admin-action="refresh">${icon("refresh")} 重新加载</button>
          </div>
        </section>
      </div>`;
  }

  async function render() {
    const seq = ++renderSeq;
    if (!auth()) {
      currentState = null;
      renderLogin();
      document.title = "边线球场 · 登录运营台";
      return;
    }
    const path = currentPath();
    const scrollY = window.scrollY;
    let state;
    try {
      state = await AdminAPI.loadState({
        scheduleDate,
        orderStatus,
        orderSearch: orderQuery,
        orderPage,
        orderLimit: ORDER_PAGE_SIZE,
        userSearch: userQuery,
      });
    } catch (error) {
      if (seq !== renderSeq) return;
      if (error.status === 401) {
        renderLogin();
        document.title = "边线球场 · 登录运营台";
        toast(error.message || "登录已失效，请重新登录", "error");
        return;
      }
      renderError(error.message);
      toast(error.message, "error");
      return;
    }
    if (seq !== renderSeq) return;
    currentState = state;
    root.innerHTML = `
      <div class="admin-shell">
        ${sidebar(state, path)}
        <main class="admin-main">
          ${topbar(path, state)}
          ${renderPage(path, state)}
        </main>
      </div>`;
    document.title = `边线球场 · ${PAGE_META[path].label}`;
    requestAnimationFrame(() => window.scrollTo(0, scrollY));
  }

  function exportCsv(filename, headers, rows) {
    const escapeCell = (value) => {
      const text = String(value ?? "");
      return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
    };
    const content = [headers, ...rows]
      .map((row) => row.map(escapeCell).join(","))
      .join("\r\n");
    const blob = new Blob([`\uFEFF${content}`], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(link.href);
  }

  function toast(message, type = "success") {
    const node = document.createElement("div");
    node.className = "toast";
    node.innerHTML = `${icon(type === "error" ? "alert" : "check")}<span>${escapeHTML(message)}</span>`;
    toastRegion.appendChild(node);
    window.setTimeout(() => node.remove(), 2600);
  }

  function closeModal() {
    modalRoot.innerHTML = "";
    modalConfirmHandler = null;
  }

  function openConfirm({ title, message, confirmText = "确认", onConfirm }) {
    modalConfirmHandler = onConfirm;
    modalRoot.innerHTML = `
      <div class="modal-backdrop" data-admin-close="true">
        <section class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title">
          <div class="modal-panel__head">
            <div><h2 id="admin-modal-title">${escapeHTML(title)}</h2><p>${escapeHTML(message)}</p></div>
          </div>
          <div class="modal-actions">
            <button class="secondary-button" type="button" data-admin-action="close-modal">取消</button>
            <button class="primary-button" type="button" data-admin-action="confirm-modal">${escapeHTML(confirmText)}</button>
          </div>
        </section>
      </div>`;
    modalRoot.querySelector('[data-admin-action="confirm-modal"]')?.focus();
  }

  function openInfoModal({ title, message }) {
    modalRoot.innerHTML = `
      <div class="modal-backdrop" data-admin-close="true">
        <section class="modal-panel" role="dialog" aria-modal="true">
          <div class="modal-panel__head"><div><h2>${escapeHTML(title)}</h2><p>${escapeHTML(message)}</p></div></div>
          <div class="modal-actions"><button class="primary-button" type="button" data-admin-action="close-modal">我知道了</button></div>
        </section>
      </div>`;
  }

  function openPitchModal(pitchId) {
    const state = currentState;
    const pitch = state?.pitches.find((item) => item.id === pitchId);
    if (!pitch) return;
    modalRoot.innerHTML = `
      <div class="modal-backdrop" data-admin-close="true">
        <section class="modal-panel" role="dialog" aria-modal="true">
          <div class="modal-panel__head">
            <div><h2>编辑 ${escapeHTML(pitch.shortName)}</h2><p>赛制选填；实际收费由固定场次规则决定。</p></div>
            <button class="icon-button" type="button" data-admin-action="close-modal" aria-label="关闭">${icon("x")}</button>
          </div>
          <form id="pitch-form" data-pitch-id="${pitch.id}">
            <div class="venue-form-grid">
              <label class="form-field"><span>场地名称</span><input name="name" value="${escapeHTML(pitch.name)}" required /></label>
              <label class="form-field"><span>赛制（选填）</span><select name="type"><option value="" ${!pitch.type ? "selected" : ""}>未设置</option><option ${pitch.type === "5人制" ? "selected" : ""}>5人制</option><option ${pitch.type === "7人制" ? "selected" : ""}>7人制</option><option ${pitch.type === "11人制" ? "selected" : ""}>11人制</option></select></label>
              <label class="form-field"><span>展示起价（元/场）</span><input name="basePrice" type="number" min="0" step="10" value="${pitch.basePrice}" required /></label>
              <label class="form-field"><span>建议人数</span><input name="capacity" type="number" min="2" max="30" value="${pitch.capacity}" required /></label>
              <label class="form-field"><span>场地尺寸</span><input name="area" value="${escapeHTML(pitch.area)}" required /></label>
              <label class="form-field"><span>运营状态</span><select name="status"><option value="active" ${pitch.status === "active" ? "selected" : ""}>营业中</option><option value="maintenance" ${pitch.status === "maintenance" ? "selected" : ""}>维护中</option></select></label>
              <label class="form-field"><span>草皮与场地特征</span><input name="surface" value="${escapeHTML(pitch.surface)}" required /></label>
              <label class="form-field full"><span>场地区位特征</span><input name="feature" value="${escapeHTML(pitch.feature || "")}" /></label>
            </div>
            <div class="modal-actions"><button class="secondary-button" type="button" data-admin-action="close-modal">取消</button><button class="primary-button" type="submit">保存场地</button></div>
          </form>
        </section>
      </div>`;
  }

  function openBeverageModal(beverageId = "") {
    const state = currentState || { beverages: [] };
    const beverage = beverageId
      ? (state.beverages || []).find((item) => item.id === beverageId)
      : null;
    const value = beverage || {
      name: "",
      category: "",
      mark: "",
      bottlePrice: 0,
      boxPrice: 20,
      unitsPerBox: 24,
      stock: 0,
      image: "",
    };
    modalRoot.innerHTML = `
      <div class="modal-backdrop" data-admin-close="true">
        <section class="modal-panel" role="dialog" aria-modal="true">
          <div class="modal-panel__head">
            <div><h2>${beverage ? "编辑饮品" : "新增饮品"}</h2><p>用户端仅展示置顶饮品，并统一按箱购买。</p></div>
            <button class="icon-button" type="button" data-admin-action="close-modal" aria-label="关闭">${icon("x")}</button>
          </div>
          <form id="beverage-form" data-beverage-id="${beverageId}">
            <div class="venue-form-grid">
              <label class="form-field"><span>饮品名称</span><input name="name" value="${escapeHTML(value.name)}" maxlength="40" required /></label>
              <label class="form-field"><span>饮品分类</span><input name="category" value="${escapeHTML(value.category)}" maxlength="30" placeholder="例如：功能饮料" required /></label>
              <label class="form-field"><span>图标文字</span><input name="mark" value="${escapeHTML(value.mark)}" maxlength="1" placeholder="例如：水" /></label>
              <label class="form-field"><span>当前库存（瓶）</span><input name="stock" type="number" min="0" step="1" value="${value.stock}" required /></label>
              <label class="form-field"><span>按箱售价（元）</span><input name="boxPrice" type="number" min="0" step="1" value="${value.boxPrice}" required /></label>
              <label class="form-field full"><span>每箱瓶数</span><input name="unitsPerBox" type="number" min="1" step="1" value="${value.unitsPerBox}" required /></label>
              <label class="form-field full">
                <span>饮品图片</span>
                <span class="image-upload">
                  <input name="imageFile" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" />
                  <span class="image-upload__preview">
                    ${
                      value.image
                        ? `<img src="${escapeHTML(value.image)}" alt="${escapeHTML(value.name || "饮品")}预览" />`
                        : `<span>${icon("plus")}选择图片</span>`
                    }
                  </span>
                  <small>建议使用正方形图片，支持 PNG、JPG、WebP、SVG</small>
                </span>
                <input name="image" type="hidden" value="${escapeHTML(value.image || "")}" />
              </label>
            </div>
            <div class="modal-actions"><button class="secondary-button" type="button" data-admin-action="close-modal">取消</button><button class="primary-button" type="submit">保存饮品</button></div>
          </form>
        </section>
      </div>`;
  }

  function orderDrawerActions(order) {
    if (order.status === "pending") {
      return `<button class="secondary-button" type="button" data-admin-action="cancel-order" data-order="${order.id}">取消订单</button>
              <button class="primary-button" type="button" data-admin-action="confirm-payment" data-order="${order.id}">确认支付</button>`;
    }
    if (order.status === "paid") {
      return `<button class="secondary-button" type="button" data-admin-action="cancel-order" data-order="${order.id}">取消并退款</button>
              <button class="primary-button" type="button" data-admin-action="complete-order" data-order="${order.id}">完成核销</button>`;
    }
    if (order.status === "refunding") {
      return `<button class="secondary-button" type="button" data-admin-action="process-refund" data-order="${order.id}">处理退款</button>`;
    }
    return `<button class="primary-button" type="button" data-admin-action="close-drawer">关闭</button>`;
  }

  async function openOrderDrawer(orderId) {
    let order = (currentState?.orders || []).find((item) => item.id === orderId)
      || (currentState?.ordersPage?.items || []).find((item) => item.id === orderId);
    try {
      const data = await AdminAPI.getOrder(orderId);
      order = {
        ...data,
        times: [data.startTime],
        customer: {
          ...(data.customer || {}),
          name: (data.customer && data.customer.name) || "微信球友",
          phone: (data.customer && data.customer.phone) || "",
        },
      };
    } catch (error) {
      if (!order) {
        toast(error.message, "error");
        return;
      }
    }
    if (!order) return;
    modalRoot.innerHTML = `
      <div class="drawer-backdrop" data-admin-close="true">
        <aside class="drawer" role="dialog" aria-modal="true">
          <header class="drawer__head">
            <span class="admin-avatar">${escapeHTML(order.customer.name.slice(0, 1))}</span>
            <div><h2>订单详情</h2><p>${escapeHTML(order.orderNo)}</p></div>
            <button class="icon-button" type="button" data-admin-action="close-drawer" aria-label="关闭">${icon("x")}</button>
          </header>
          <div class="drawer__body">
            <article class="drawer-ticket">
              <div class="drawer-ticket__main">
                <div class="drawer-ticket__status"><span>${escapeHTML(order.venueName)}</span><span class="status-badge" data-status="${order.status}">${statusLabel(order.status)}</span></div>
                <h2>${escapeHTML(order.pitchName)}</h2>
                <p>${PitchStore.shortDate(order.date)} ${PitchStore.weekday(order.date)} · ${order.startTime}—${order.endTime}</p>
                <div class="drawer-ticket__meta">
                  <div><span>预约人</span><strong>${escapeHTML(order.customer.name)}</strong></div>
                  <div><span>球队</span><strong>${escapeHTML(orderTeamNames(order) || "个人预约")}</strong></div>
                  <div><span>预订方式</span><strong>${modeLabel(order.mode)}</strong></div>
                </div>
              </div>
              <div class="drawer-rule"></div>
              <div class="drawer-ticket__foot">
                <div><span>应付金额</span><strong>${PitchStore.money(order.amount)}</strong></div>
                <div><span>订单创建</span><strong>${PitchStore.formatDateTime(order.createdAt)}</strong></div>
              </div>
            </article>
            <section class="detail-list">
              <h3>联系与订单信息</h3>
              <div class="detail-list__row"><span>手机号</span><strong>${escapeHTML(order.customer.phone)}</strong></div>
              <div class="detail-list__row"><span>支付方式</span><strong>${escapeHTML(order.paymentMethod || "未支付")}</strong></div>
              <div class="detail-list__row"><span>订单来源</span><strong>${escapeHTML(order.source)}</strong></div>
              <div class="detail-list__row"><span>预约时段</span><strong>${order.times.join(" / ")}</strong></div>
              ${teamsForOrder(order)
                .map(
                  (team, index) => `
                    <div class="detail-list__row">
                      <span>${order.mode === "full" ? (index === 0 ? "主队" : "客队") : "我方球队"}</span>
                      <strong>${escapeHTML(team.name)} · ${escapeHTML(team.level)} · ${escapeHTML(team.jerseyColor)}球衣</strong>
                    </div>
                    ${
                      index === 1 && (team.contactName || team.contactPhone)
                        ? `<div class="detail-list__row"><span>客队联系人</span><strong>${escapeHTML(team.contactName || "未填写")} ${escapeHTML(team.contactPhone || "")}</strong></div>`
                        : ""
                    }`
                )
                .join("")}
              <div class="detail-list__row"><span>用户留言</span><strong>${escapeHTML(order.note || "无")}</strong></div>
            </section>
            ${
              order.beverages?.length
                ? `<section class="detail-list">
                    <h3>饮品加购</h3>
                    ${order.beverages
                      .map(
                        (line) =>
                          `<div class="detail-list__row"><span>${escapeHTML(line.name)} · ${line.quantity}${escapeHTML(line.unitLabel)}</span><strong>${PitchStore.money(line.amount)}</strong></div>`
                      )
                      .join("")}
                    <div class="detail-list__row"><span>饮品合计</span><strong>${PitchStore.money(order.beverageAmount)}</strong></div>
                  </section>`
                : ""
            }
            <div class="drawer-actions">${orderDrawerActions(order)}</div>
          </div>
        </aside>
      </div>`;
  }

  function openUserModal(userId) {
    const state = currentState;
    if (!state) return;
    const user = state.users.find((item) => item.id === userId);
    if (!user) return;
    const orders = state.orders.filter((order) => order.customer.phone === user.phone);
    modalRoot.innerHTML = `
      <div class="modal-backdrop" data-admin-close="true">
        <section class="modal-panel" role="dialog" aria-modal="true">
          <div class="modal-panel__head">
            <span class="admin-avatar">${escapeHTML(user.initials)}</span>
            <div><h2>${escapeHTML(user.name)}</h2><p>${escapeHTML(user.phone)} · ${escapeHTML(user.id)}</p></div>
            <button class="icon-button" type="button" data-admin-action="close-modal" aria-label="关闭">${icon("x")}</button>
          </div>
          <div class="kpi-grid" style="grid-template-columns:repeat(3,1fr)">
            <div class="venue-stat"><span>累计订场</span><strong>${user.orders} 场</strong></div>
            <div class="venue-stat"><span>累计消费</span><strong>${PitchStore.money(user.spend)}</strong></div>
            <div class="venue-stat"><span>本地订单</span><strong>${orders.length} 笔</strong></div>
          </div>
          <div class="detail-list">
            <div class="detail-list__row"><span>加入时间</span><strong>${escapeHTML(user.joined)}</strong></div>
            <div class="detail-list__row"><span>账号状态</span><strong>${escapeHTML(user.status)}</strong></div>
            <div class="detail-list__row"><span>偏好场地</span><strong>${escapeHTML(orders[0]?.pitchName || "暂无记录")}</strong></div>
          </div>
          <div class="modal-actions"><button class="primary-button" type="button" data-admin-action="close-modal">完成</button></div>
        </section>
      </div>`;
  }

  function openRefundModal(orderId) {
    const order =
      (currentState?.orders || []).find((item) => item.id === orderId) ||
      (currentState?.ordersPage?.items || []).find((item) => item.id === orderId);
    if (!order) return;
    modalRoot.innerHTML = `
      <div class="modal-backdrop" data-admin-close="true">
        <section class="modal-panel" role="dialog" aria-modal="true">
          <div class="modal-panel__head">
            <div><h2>处理退款申请</h2><p>${escapeHTML(order.customer.name)} · ${escapeHTML(order.pitchName)} · ${PitchStore.money(order.amount)}</p></div>
            <button class="icon-button" type="button" data-admin-action="close-modal" aria-label="关闭">${icon("x")}</button>
          </div>
          <div class="detail-list" style="margin-top:0">
            <div class="detail-list__row"><span>预约时间</span><strong>${PitchStore.shortDate(order.date)} ${order.startTime}—${order.endTime}</strong></div>
            <div class="detail-list__row"><span>用户留言</span><strong>${escapeHTML(order.note || "无")}</strong></div>
          </div>
          <div class="modal-actions">
            <button class="secondary-button" type="button" data-admin-action="reject-refund" data-order="${order.id}">拒绝申请</button>
            <button class="primary-button" type="button" data-admin-action="approve-refund" data-order="${order.id}">同意并退款</button>
          </div>
        </section>
      </div>`;
  }

  function openVerifyModal(orderId) {
    const order =
      (currentState?.orders || []).find((item) => item.id === orderId) ||
      (currentState?.ordersPage?.items || []).find((item) => item.id === orderId);
    if (!order) return;
    modalRoot.innerHTML = `
      <div class="modal-backdrop" data-admin-close="true">
        <section class="modal-panel" role="dialog" aria-modal="true">
          <div class="modal-panel__head">
            <div><h2>核销订单</h2><p>${escapeHTML(order.orderNo)} · 请输入用户小程序订单详情中的 6 位核销码</p></div>
            <button class="icon-button" type="button" data-admin-action="close-modal" aria-label="关闭">${icon("x")}</button>
          </div>
          <form id="verify-form" data-order-id="${escapeHTML(order.id)}">
            <div class="venue-form-grid">
              <label class="form-field full">
                <span>核销码</span>
                <input name="verifyCode" inputmode="numeric" maxlength="6" placeholder="请输入 6 位数字核销码" autocomplete="off" required />
              </label>
            </div>
            <div class="modal-actions">
              <button class="secondary-button" type="button" data-admin-action="close-modal">取消</button>
              <button class="primary-button" type="submit">确认核销</button>
            </div>
          </form>
        </section>
      </div>`;
    modalRoot.querySelector('input[name="verifyCode"]')?.focus();
  }

  async function handleRootClick(event) {
    const nav = event.target.closest("[data-admin-nav]");
    if (nav) {
      closeModal();
      const nextHash = `#${nav.dataset.adminNav}`;
      if (location.hash === nextHash) render();
      else location.hash = nav.dataset.adminNav;
      return;
    }
    const target = event.target.closest("[data-admin-action]");
    if (!target) return;
    const action = target.dataset.adminAction;

    if (action === "refresh") {
      await render();
      toast("数据已刷新");
      return;
    }
    if (action === "logout") {
      openConfirm({
        title: "退出运营台？",
        message: "退出后需要重新输入管理员账号密码才能进入。",
        confirmText: "退出登录",
        onConfirm: () => {
          AdminAPI.clearSession();
          closeModal();
          location.hash = "login";
          render();
        },
      });
      return;
    }
    if (action === "order-status") {
      orderStatus = target.dataset.status;
      orderPage = 1;
      await render();
      return;
    }
    if (action === "order-page") {
      const nextPage = Number(target.dataset.page || 1);
      if (nextPage === orderPage) return;
      orderPage = Math.max(nextPage, 1);
      await render();
      return;
    }
    if (action === "view-refunds") {
      orderStatus = "refunding";
      orderPage = 1;
      if (location.hash === "#orders") render();
      else location.hash = "orders";
      return;
    }
    if (action === "schedule-date") {
      scheduleDate = target.dataset.date;
      await render();
      return;
    }
    if (action === "toggle-slot") {
      const { date, pitch, time } = target.dataset;
      try {
        const slot = await AdminAPI.toggleSlot({ date, pitchId: pitch, startTime: time });
        toast(
          slot.status === "closed" ? `${pitch} ${time} 已关闭` : `${pitch} ${time} 已开放`
        );
        await render();
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    }
    if (action === "close-evening") {
      openConfirm({
        title: "关闭夜间空场？",
        message: `将 ${PitchStore.shortDate(scheduleDate)} 20:00 之后所有空闲时段设为关闭，用户端会立即停止售卖。`,
        confirmText: "确认关闭",
        onConfirm: async () => {
          try {
            const state = currentState;
            let count = 0;
            for (const pitch of state.pitches.filter((item) => item.status === "active")) {
              for (const time of ["20:00", "21:00"]) {
                const slot = state.schedule[scheduleDate]?.[pitch.id]?.[time];
                if (slot?.rawStatus === "available" && !isPast(scheduleDate, time)) {
                  await AdminAPI.toggleSlot({ date: scheduleDate, pitchId: pitch.id, startTime: time });
                  count += 1;
                }
              }
            }
            closeModal();
            toast(`已关闭 ${count} 个夜间空场`);
            await render();
          } catch (error) {
            toast(error.message, "error");
          }
        },
      });
      return;
    }
    if (action === "open-closed-slots") {
      openConfirm({
        title: "恢复关闭时段？",
        message: `将 ${PitchStore.shortDate(scheduleDate)} 所有后台关闭且未过期的时段重新开放。`,
        confirmText: "恢复开放",
        onConfirm: async () => {
          try {
            const state = currentState;
            let count = 0;
            for (const pitch of state.pitches.filter((item) => item.status === "active")) {
              const slots = state.schedule[scheduleDate]?.[pitch.id] || {};
              for (const [time, slot] of Object.entries(slots)) {
                if (slot.rawStatus === "closed" && !isPast(scheduleDate, time)) {
                  await AdminAPI.toggleSlot({ date: scheduleDate, pitchId: pitch.id, startTime: time });
                  count += 1;
                }
              }
            }
            closeModal();
            toast(`已恢复 ${count} 个关闭时段`);
            await render();
          } catch (error) {
            toast(error.message, "error");
          }
        },
      });
      return;
    }
    if (action === "edit-pitch") {
      openPitchModal(target.dataset.pitch);
      return;
    }
    if (action === "toggle-pitch") {
      const state = currentState;
      const pitch = state?.pitches.find((item) => item.id === target.dataset.pitch);
      if (!pitch) return;
      const nextStatus = pitch.status === "active" ? "maintenance" : "active";
      try {
        await AdminAPI.updatePitch(pitch.id, {
          name: pitch.name,
          type: pitch.type || "",
          surface: pitch.surface,
          area: pitch.area,
          feature: pitch.feature || "",
          basePrice: pitch.basePrice,
          capacity: pitch.capacity,
          status: nextStatus,
        });
        toast(pitch.status === "active" ? "场地已设为维护" : "场地已恢复营业");
        await render();
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    }
    if (action === "add-beverage") {
      openBeverageModal();
      return;
    }
    if (action === "edit-beverage") {
      openBeverageModal(target.dataset.beverage);
      return;
    }
    if (action === "toggle-beverage") {
      try {
        const result = await AdminAPI.toggleBeverage(target.dataset.beverage);
        toast(result.active ? "饮品已上架" : "饮品已下架");
        await render();
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    }
    if (action === "toggle-beverage-pin") {
      try {
        const result = await AdminAPI.toggleBeveragePin(target.dataset.beverage);
        toast(result.pinned ? "饮品已置顶" : "已取消置顶");
        await render();
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    }
    if (action === "view-order") {
      await openOrderDrawer(target.dataset.order);
      return;
    }
    if (action === "confirm-payment") {
      try {
        await AdminAPI.confirmPayment(target.dataset.order);
        closeModal();
        toast("已确认支付，时段锁定为已预订");
        await render();
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    }
    if (action === "complete-order") {
      openVerifyModal(target.dataset.order);
      return;
    }
    if (action === "cancel-order") {
      const orderId = target.dataset.order;
      openConfirm({
        title: "取消这笔订单？",
        message: "已支付订单将由管理员直接退款，并释放对应预约时段。",
        confirmText: "确认取消",
        onConfirm: async () => {
          try {
            await AdminAPI.cancelOrder(orderId);
            closeModal();
            toast("订单已取消并释放时段");
            await render();
          } catch (error) {
            toast(error.message, "error");
          }
        },
      });
      return;
    }
    if (action === "process-refund") {
      openRefundModal(target.dataset.order);
      return;
    }
    if (action === "approve-refund" || action === "reject-refund") {
      const approve = action === "approve-refund";
      try {
        if (approve) await AdminAPI.approveRefund(target.dataset.order);
        else await AdminAPI.rejectRefund(target.dataset.order);
        closeModal();
        toast(approve ? "退款已通过，时段已释放" : "退款申请已拒绝");
        await render();
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    }
    if (action === "view-user") {
      openUserModal(target.dataset.user);
      return;
    }
    if (action === "export-orders") {
      exportCsv(
        `sideline-orders-${PitchStore.dateKey(new Date())}.csv`,
        ["订单号", "预约人", "手机号", "球队", "场地", "日期", "时段", "金额", "状态"],
        filteredOrders(currentState).map((order) => [
          order.orderNo,
          order.customer.name,
          order.customer.phone,
          orderTeamNames(order),
          order.pitchName,
          `${order.date} ${order.startTime}-${order.endTime}`,
          order.startTime,
          order.amount,
          statusLabel(order.status),
        ])
      );
      toast(`已导出当前页 ${filteredOrders(currentState).length} 笔订单`);
      return;
    }
    if (action === "export-users") {
      const users = currentState?.users || [];
      exportCsv(
        `sideline-users-${PitchStore.dateKey(new Date())}.csv`,
        ["用户", "手机号", "累计订场", "累计消费", "加入时间"],
        users.map((user) => [user.name, user.phone, user.orders, user.spend, user.joined])
      );
      toast(`已导出 ${users.length} 位用户`);
      return;
    }
    if (action === "close-drawer" || action === "close-modal") {
      closeModal();
      return;
    }
    if (action === "confirm-modal" && modalConfirmHandler) {
      await modalConfirmHandler();
    }
  }

  root.addEventListener("click", handleRootClick);

  function refocusSearch(id) {
    requestAnimationFrame(() => {
      const input = document.getElementById(id);
      input?.focus();
      input?.setSelectionRange(input.value.length, input.value.length);
    });
  }

  root.addEventListener("input", (event) => {
    if (event.target.id === "order-search") {
      orderQuery = event.target.value;
      orderPage = 1;
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => {
        render().then(() => refocusSearch("order-search"));
      }, 320);
    }
    if (event.target.id === "user-search") {
      userQuery = event.target.value;
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => {
        render().then(() => refocusSearch("user-search"));
      }, 320);
    }
  });

  modalRoot.addEventListener("change", (event) => {
    if (event.target.name !== "imageFile") return;
    const file = event.target.files?.[0];
    const form = event.target.closest("#beverage-form");
    if (!file || !form) return;
    if (file.size > 1.2 * 1024 * 1024) {
      toast("图片请控制在 1.2MB 以内", "error");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      const hidden = form.querySelector('input[name="image"]');
      const preview = form.querySelector(".image-upload__preview");
      if (hidden) hidden.value = String(reader.result || "");
      if (preview) {
        preview.innerHTML = `<img src="${reader.result}" alt="饮品图片预览" />`;
      }
      toast("饮品图片已载入");
    });
    reader.readAsDataURL(file);
  });

  document.addEventListener("submit", async (event) => {
    if (event.target.id === "admin-login-form") {
      event.preventDefault();
      const data = new FormData(event.target);
      const button = event.target.querySelector('button[type="submit"]');
      if (button) button.disabled = true;
      try {
        await AdminAPI.login(String(data.get("account") || "").trim(), String(data.get("password") || ""));
        location.hash = "overview";
        await render();
        toast("登录成功");
      } catch (error) {
        toast(error.message || "登录失败", "error");
      } finally {
        if (button) button.disabled = false;
      }
      return;
    }
    if (event.target.id === "pitch-form") {
      event.preventDefault();
      const data = new FormData(event.target);
      try {
        await AdminAPI.updatePitch(event.target.dataset.pitchId, {
          name: String(data.get("name")),
          type: String(data.get("type")),
          basePrice: Number(data.get("basePrice")),
          capacity: Number(data.get("capacity")),
          area: String(data.get("area")),
          feature: String(data.get("feature") || ""),
          status: String(data.get("status")),
          surface: String(data.get("surface")),
        });
        closeModal();
        toast("场地配置已保存");
        await render();
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    }
    if (event.target.id === "beverage-form") {
      event.preventDefault();
      const data = new FormData(event.target);
      const payload = {
        name: String(data.get("name")),
        category: String(data.get("category")),
        mark: String(data.get("mark")),
        boxPrice: Number(data.get("boxPrice")),
        unitsPerBox: Number(data.get("unitsPerBox")),
        stock: Number(data.get("stock")),
        image: String(data.get("image") || ""),
      };
      try {
        const beverageId = event.target.dataset.beverageId;
        if (beverageId) await AdminAPI.updateBeverage(beverageId, payload);
        else await AdminAPI.createBeverage(payload);
        closeModal();
        toast(beverageId ? "饮品信息已更新" : "饮品已新增");
        await render();
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    }
    if (event.target.id === "venue-form") {
      event.preventDefault();
      const data = new FormData(event.target);
      try {
        await AdminAPI.updateVenue({
          name: String(data.get("name")),
          slogan: String(data.get("slogan")),
          phone: String(data.get("phone")),
          address: String(data.get("address")),
          openTime: String(data.get("openTime")),
          closeTime: String(data.get("closeTime")),
          description: String(data.get("description")),
        });
        toast("场馆信息已保存并同步");
        await render();
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    }
    if (event.target.id === "settings-form") {
      event.preventDefault();
      const data = new FormData(event.target);
      try {
        await AdminAPI.updateSettings({
          minDuration: Number(data.get("minDuration")),
          maxDuration: Number(data.get("maxDuration")),
          refundHours: Number(data.get("refundHours")),
          autoCancelMinutes: Number(data.get("autoCancelMinutes")),
          maxPinnedBeverages: Math.max(Number(data.get("maxPinnedBeverages") || 3), 1),
          announcement: String(data.get("announcement")),
          servicePhone: String(data.get("servicePhone")),
          allowMultipleHours: data.get("allowMultipleHours") === "on",
        });
        toast("预约规则已保存");
        await render();
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    }
    if (event.target.id === "verify-form") {
      event.preventDefault();
      const data = new FormData(event.target);
      const verifyCode = String(data.get("verifyCode") || "").trim();
      try {
        await AdminAPI.completeOrder(event.target.dataset.orderId, { verifyCode });
        closeModal();
        toast("订单已核销");
        await render();
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    }
    if (event.target.id === "password-form") {
      event.preventDefault();
      const data = new FormData(event.target);
      const currentPassword = String(data.get("currentPassword") || "");
      const newPassword = String(data.get("newPassword") || "");
      const confirmPassword = String(data.get("confirmPassword") || "");
      if (newPassword !== confirmPassword) {
        toast("两次输入的新密码不一致", "error");
        return;
      }
      try {
        await AdminAPI.changePassword({ currentPassword, newPassword });
        AdminAPI.clearSession();
        location.hash = "login";
        await render();
        toast("密码已修改，请使用新密码重新登录");
      } catch (error) {
        toast(error.message, "error");
      }
    }
  });

  modalRoot.addEventListener("click", async (event) => {
    if (event.target.dataset.adminClose === "true" || event.target.closest(".drawer-backdrop") === event.target) {
      closeModal();
      return;
    }
    const target = event.target.closest("[data-admin-action]");
    if (!target) return;
    const action = target.dataset.adminAction;

    if (action === "close-modal" || action === "close-drawer") {
      closeModal();
      return;
    }
    if (action === "confirm-modal" && modalConfirmHandler) {
      await modalConfirmHandler();
      return;
    }
    if (action === "view-order") {
      await openOrderDrawer(target.dataset.order);
      return;
    }
    if (action === "confirm-payment") {
      try {
        await AdminAPI.confirmPayment(target.dataset.order);
        closeModal();
        toast("已确认支付");
        await render();
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    }
    if (action === "complete-order") {
      openVerifyModal(target.dataset.order);
      return;
    }
    if (action === "cancel-order") {
      const id = target.dataset.order;
      openConfirm({
        title: "取消这笔订单？",
        message: "已支付订单将直接退款并释放时段。",
        confirmText: "确认取消",
        onConfirm: async () => {
          try {
            await AdminAPI.cancelOrder(id);
            closeModal();
            toast("订单已取消");
            await render();
          } catch (error) {
            toast(error.message, "error");
          }
        },
      });
      return;
    }
    if (action === "process-refund") {
      openRefundModal(target.dataset.order);
      return;
    }
    if (action === "approve-refund" || action === "reject-refund") {
      const approve = action === "approve-refund";
      try {
        if (approve) await AdminAPI.approveRefund(target.dataset.order);
        else await AdminAPI.rejectRefund(target.dataset.order);
        closeModal();
        toast(approve ? "退款已通过" : "退款申请已拒绝");
        await render();
      } catch (error) {
        toast(error.message, "error");
      }
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && modalRoot.childElementCount) closeModal();
  });

  window.addEventListener("hashchange", render);

  render();
})();
