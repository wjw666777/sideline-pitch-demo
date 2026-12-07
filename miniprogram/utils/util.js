const store = require("./store");

const USER_KEY = "sideline_user_phone";
const GUEST_KEY = "sideline_user_guest";
const AUTH_KEY = "sideline_admin_auth";
const DRAFT_KEY = "sideline_booking_draft";
const ACTIVE_ORDER_KEY = "sideline_active_order";

const STATUS_TEXT = {
  pending: "待支付",
  paid: "待使用",
  completed: "已完成",
  refunding: "退款中",
  refunded: "已退款",
  cancelled: "已取消",
};

const STATUS_DESC = {
  pending: "请在倒计时结束前完成支付",
  paid: "入场时出示下方二维码",
  completed: "这场球已经顺利结束",
  refunding: "运营人员正在处理你的退款申请",
  refunded: "退款已处理，所选时段已释放",
  cancelled: "订单已取消，未产生费用",
};

function statusLabel(status) {
  return STATUS_TEXT[status] || status;
}

function currentPhone() {
  if (wx.getStorageSync(GUEST_KEY) === "1") return "";
  const stored = wx.getStorageSync(USER_KEY);
  if (stored) return stored;
  wx.setStorageSync(USER_KEY, "13800138000");
  return "13800138000";
}

function currentUser(state = store.load()) {
  const phone = currentPhone();
  if (!phone) return null;
  return state.users.find((user) => user.phone === phone) || {
    id: "DEMO",
    name: "新球友",
    phone,
    initials: "球",
    orders: 0,
    spend: 0,
    joined: store.dateKey(new Date()),
    status: "正常",
  };
}

function login(phone) {
  wx.setStorageSync(USER_KEY, phone);
  wx.removeStorageSync(GUEST_KEY);
}

function logout() {
  wx.setStorageSync(GUEST_KEY, "1");
}

function isAdmin() {
  return wx.getStorageSync(AUTH_KEY) === "1";
}

function adminLogin() {
  wx.setStorageSync(AUTH_KEY, "1");
}

function adminLogout() {
  wx.removeStorageSync(AUTH_KEY);
}

function isTimePast(date, time) {
  const selected = store.parseDate(date);
  selected.setHours(Number(time.slice(0, 2)), Number(time.slice(3, 5)), 0, 0);
  return selected <= new Date();
}

function futureSlots(state, date, pitchId) {
  const slots = (state.schedule[date] && state.schedule[date][pitchId]) || {};
  return Object.entries(slots).filter(([time]) => !isTimePast(date, time));
}

function totalAvailability(state, date) {
  return state.pitches
    .filter((pitch) => pitch.status === "active")
    .reduce((sum, pitch) => sum + futureSlots(state, date, pitch.id).filter(([, slot]) => slot.status === "available").length, 0);
}

function formatDateParts(key) {
  const date = store.parseDate(key);
  return { day: String(date.getDate()).padStart(2, "0"), month: `${date.getMonth() + 1}月`, weekday: store.weekday(key) };
}

function dateChoices(state, count = 7, startOffset = 0) {
  return Array.from({ length: count }, (_, index) => {
    const key = store.dateKey(store.addDays(new Date(), startOffset + index));
    return { key, ...formatDateParts(key), label: store.relativeDate(key), available: totalAvailability(state, key) };
  });
}

function slotView(time, slot) {
  const hour = Number(time.slice(0, 2));
  const unavailable = ["booked", "held", "closed"].includes(slot.status);
  let label = store.money(slot.price);
  if (slot.status === "closed") label = "维护关闭";
  else if (["booked", "held"].includes(slot.status)) label = "已约满";
  return {
    time,
    range: `${time}—${String(hour + 1).padStart(2, "0")}:00`,
    price: slot.price,
    priceText: store.money(slot.price),
    status: slot.status,
    label,
    unavailable,
    note: slot.note || "",
  };
}

function orderView(order) {
  const parts = formatDateParts(order.date);
  return {
    ...order,
    statusText: statusLabel(order.status),
    statusDesc: STATUS_DESC[order.status] || "",
    dateShort: store.shortDate(order.date),
    weekday: store.weekday(order.date),
    dateText: `${store.shortDate(order.date)} ${store.weekday(order.date)}`,
    day: parts.day,
    month: parts.month,
    amountText: store.money(order.amount),
    createdText: store.formatDateTime(order.createdAt),
    timesText: order.times.join("、"),
    teamText: order.customer.team || "个人预约",
    noteText: order.note || "无",
  };
}

function qrCells(seedText) {
  const isFinder = (row, col, originRow, originCol) => {
    const r = row - originRow;
    const c = col - originCol;
    if (r < 0 || r > 2 || c < 0 || c > 2) return null;
    return r === 0 || r === 2 || c === 0 || c === 2 || (r === 1 && c === 1);
  };
  const seed = String(seedText).split("").reduce((sum, character, index) => sum + character.charCodeAt(0) * (index + 3), 17);
  const cells = [];
  for (let row = 0; row < 11; row += 1) {
    for (let col = 0; col < 11; col += 1) {
      const finders = [isFinder(row, col, 0, 0), isFinder(row, col, 0, 8), isFinder(row, col, 8, 0)].filter((v) => v !== null);
      const dark = finders.length > 0 ? finders.some(Boolean) : (row * 13 + col * 7 + seed) % 11 < 5;
      cells.push({ dark });
    }
  }
  return cells;
}

function toast(title, icon = "none") {
  wx.showToast({ title, icon: icon === "error" ? "none" : icon, duration: 2200 });
}

function confirm(content, title = "操作确认") {
  return new Promise((resolve) => {
    wx.showModal({
      title,
      content,
      confirmText: "确认",
      cancelText: "取消",
      success: (res) => resolve(!!res.confirm),
      fail: () => resolve(false),
    });
  });
}

function loading(title = "正在处理") {
  wx.showLoading({ title, mask: true });
}

function hideLoading() {
  wx.hideLoading();
}

function buildUrl(path, params = {}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== "")
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join("&");
  return `/${path}${query ? `?${query}` : ""}`;
}

function go(path, params = {}) {
  wx.navigateTo({ url: buildUrl(path, params) });
}

function redirect(path, params = {}) {
  wx.redirectTo({ url: buildUrl(path, params) });
}

function tab(path) {
  wx.switchTab({ url: `/${path}` });
}

function back() {
  const pages = getCurrentPages();
  if (pages.length > 1) wx.navigateBack();
  else tab("pages/index/index");
}

function setTabBar(page, index) {
  if (typeof page.getTabBar === "function" && page.getTabBar()) {
    page.getTabBar().setData({ active: index });
  }
}

function readDraft() {
  try {
    const raw = wx.getStorageSync(DRAFT_KEY);
    return raw ? (typeof raw === "string" ? JSON.parse(raw) : raw) : null;
  } catch (error) {
    return null;
  }
}

function writeDraft(draft) {
  wx.setStorageSync(DRAFT_KEY, JSON.stringify(draft));
}

function clearDraft() {
  wx.removeStorageSync(DRAFT_KEY);
}

function saveActiveOrder(id) {
  wx.setStorageSync(ACTIVE_ORDER_KEY, id);
}

function activeOrderId() {
  return wx.getStorageSync(ACTIVE_ORDER_KEY) || "";
}

function selection() {
  const app = getApp();
  return app.globalData.bookingSelection;
}

function setSelection(value) {
  getApp().globalData.bookingSelection = value;
}

module.exports = {
  STATUS_TEXT,
  STATUS_DESC,
  statusLabel,
  currentPhone,
  currentUser,
  login,
  logout,
  isAdmin,
  adminLogin,
  adminLogout,
  isTimePast,
  futureSlots,
  totalAvailability,
  formatDateParts,
  dateChoices,
  slotView,
  orderView,
  qrCells,
  toast,
  confirm,
  loading,
  hideLoading,
  go,
  redirect,
  tab,
  back,
  setTabBar,
  readDraft,
  writeDraft,
  clearDraft,
  saveActiveOrder,
  activeOrderId,
  selection,
  setSelection,
};
