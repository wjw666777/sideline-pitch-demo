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
  paid: "入场时出示订单二维码",
  completed: "这场球已经顺利结束",
  refunding: "运营人员正在处理退款",
  refunded: "退款已完成，时段已释放",
  cancelled: "订单已取消，未产生费用",
};

const JERSEY_TONES = {
  白色: "#f8f7f0",
  黑色: "#1b2520",
  绿色: "#2f7d56",
  红色: "#d94b43",
  蓝色: "#3f6fba",
  黄色: "#e9c447",
};

function pad(value) {
  return String(value).padStart(2, "0");
}

function parseDate(key) {
  return new Date(String(key).replace(/-/g, "/"));
}

function dateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function addDays(date, amount) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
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

function shortDate(key) {
  const date = parseDate(key);
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

function formatDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function money(value) {
  return `¥${Number(value || 0).toLocaleString("zh-CN")}`;
}

function dateParts(key) {
  const date = parseDate(key);
  return {
    day: pad(date.getDate()),
    month: `${date.getMonth() + 1}月`,
    weekday: weekday(key),
    relative: relativeDate(key),
  };
}

function statusLabel(status) {
  return STATUS_TEXT[status] || status;
}

function modeLabel(mode) {
  return mode === "full" ? "全场" : "半场";
}

function jerseyTone(color) {
  return JERSEY_TONES[color] || "#d7d5cc";
}

function slotView(slot) {
  const hour = Number(slot.startTime.slice(0, 2));
  const unavailable = ["booked", "held", "closed"].includes(slot.status);
  let label = money(slot.price);
  if (slot.status === "closed") label = "维护关闭";
  else if (["booked", "held"].includes(slot.status)) label = "已约满";
  return {
    ...slot,
    range: `${slot.startTime}—${pad(hour + 1)}:00`,
    priceText: money(slot.price),
    label,
    unavailable,
  };
}

function orderView(order) {
  const parts = dateParts(order.date);
  const teams = (order.teams || []).map((team) => ({
    ...team,
    jerseyTone: jerseyTone(team.jerseyColor),
  }));
  const teamText = teams.map((team) => team.name).filter(Boolean).join(" & ");
  const mode = order.mode === "full" ? "full" : "half";
  const modeText = modeLabel(mode);
  return {
    ...order,
    mode,
    modeText,
    teams,
    statusText: statusLabel(order.status),
    statusDesc: STATUS_DESC[order.status] || "",
    dateShort: shortDate(order.date),
    weekday: parts.weekday,
    dateText: `${shortDate(order.date)} ${parts.weekday}`,
    day: parts.day,
    month: parts.month,
    amountText: money(order.amount),
    beverageAmountText: money(order.beverageAmount),
    beverages: (order.beverages || []).map((line) => ({
      ...line,
      key: `${line.beverageId}-${line.unit}`,
      amountText: money(line.amount),
    })),
    createdText: formatDateTime(order.createdAt),
    teamText:
      teamText ||
      (order.customer && order.customer.team) ||
      "个人预约",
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
  const seed = String(seedText)
    .split("")
    .reduce((sum, character, index) => sum + character.charCodeAt(0) * (index + 3), 17);
  const cells = [];
  for (let row = 0; row < 11; row += 1) {
    for (let col = 0; col < 11; col += 1) {
      const finders = [
        isFinder(row, col, 0, 0),
        isFinder(row, col, 0, 8),
        isFinder(row, col, 8, 0),
      ].filter((value) => value !== null);
      const dark = finders.length
        ? finders.some(Boolean)
        : (row * 13 + col * 7 + seed) % 11 < 5;
      cells.push({ dark });
    }
  }
  return cells;
}

function toast(title, type = "success") {
  wx.showToast({
    title,
    icon: type === "success" ? "success" : "none",
    duration: 2200,
  });
}

function confirm(content, title = "操作确认") {
  return new Promise((resolve) => {
    wx.showModal({
      title,
      content,
      confirmText: "确认",
      cancelText: "取消",
      success: (result) => resolve(Boolean(result.confirm)),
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

function dialPhone(phone) {
  const phoneNumber = String(phone || "").replace(/[^\d+]/g, "");
  if (!phoneNumber) {
    toast("暂未配置球场电话", "error");
    return;
  }
  wx.makePhoneCall({ phoneNumber });
}

function buildUrl(path, params = {}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== "")
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join("&");
  return `/${path}${query ? `?${query}` : ""}`;
}

function go(path, params = {}) {
  return wx.navigateTo({ url: buildUrl(path, params) });
}

function redirect(path, params = {}) {
  return wx.redirectTo({ url: buildUrl(path, params) });
}

function tab(path) {
  return wx.switchTab({ url: `/${path}` });
}

function back() {
  if (getCurrentPages().length > 1) wx.navigateBack();
  else tab("pages/index/index");
}

function setTabBar(page, active) {
  if (typeof page.getTabBar === "function" && page.getTabBar()) {
    page.getTabBar().setData({ active });
  }
}

function readDraft() {
  return wx.getStorageSync(DRAFT_KEY) || null;
}

function writeDraft(value) {
  wx.setStorageSync(DRAFT_KEY, value);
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
  return getApp().globalData.bookingSelection;
}

function setSelection(value) {
  getApp().globalData.bookingSelection = value;
}

module.exports = {
  STATUS_TEXT,
  STATUS_DESC,
  dateKey,
  addDays,
  weekday,
  relativeDate,
  shortDate,
  formatDateTime,
  money,
  dateParts,
  statusLabel,
  modeLabel,
  jerseyTone,
  slotView,
  orderView,
  qrCells,
  toast,
  confirm,
  loading,
  hideLoading,
  dialPhone,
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
