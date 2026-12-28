const api = require("../../utils/api");
const util = require("../../utils/util");

const COURT_NUMBERS = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一"];
const STATUS_LABELS = { open: "空场", join: "约球", full: "满场", closed: "关闭" };

function realTeam(team, role) {
  const current = team || { teamName: "待定", teamLevel: "待确认", jerseyColor: "待确认" };
  return {
    isReal: true,
    role,
    name: current.teamName || "待定",
    meta: `${current.teamLevel || "待确认"} · ${current.jerseyColor || "待确认"}球衣`,
    tone: util.jerseyTone(current.jerseyColor),
  };
}

function emptyTeam(role, title, note, modifier = "") {
  return {
    isReal: false,
    role,
    title,
    note,
    modifier,
    tone: "#ffffff",
  };
}

function decoratePitch(pitch, index) {
  let left;
  let right;
  if (pitch.status === "full") {
    left = realTeam(pitch.bookings[0], "主队");
    right = realTeam(pitch.bookings[1], "客队");
  } else if (pitch.status === "join") {
    left = realTeam(pitch.bookings[0], "已预订");
    right = emptyTeam("客队", "你的球队", "剩余半场可用", "is-you");
  } else if (pitch.status === "closed") {
    left = emptyTeam("主队", "暂未开放", "该场次不可预订");
    right = emptyTeam("客队", "等待开放", "请选择其他场地");
  } else {
    left = emptyTeam("主队", "你的球队", "可订半场 / 全场");
    right = emptyTeam("客队", "待约战", "等你组队");
  }
  return {
    ...pitch,
    courtLabel: `${COURT_NUMBERS[index] || index + 1}号场`,
    statusLabel: STATUS_LABELS[pitch.status] || "场地",
    statusClass: `is-${pitch.status}`,
    left,
    right,
    centerMark: pitch.status === "closed" ? "—" : "VS",
    halfPriceText: util.money(pitch.halfPrice),
    fullPriceText: util.money(pitch.fullPrice),
    canBook: ["open", "join"].includes(pitch.status),
    actionText: pitch.status === "join" ? "加入约球" : "预订场地",
  };
}

function decorateSessions(sessions) {
  return sessions.map((session) => {
    const pitches = (session.pitches || []).map(decoratePitch);
    return {
      ...session,
      startTime: session.startTime || session.start,
      endTime: session.endTime || session.end,
      rangeText: `${session.startTime || session.start}–${session.endTime || session.end}`,
      bookableCount: Number(session.openCount || 0) + Number(session.joinCount || 0),
      pitches,
    };
  });
}

Page({
  data: {
    loading: true,
    dates: [],
    selectedDate: "",
    selectedDateText: "",
    sessions: [],
    selectedTime: "",
    currentSession: null,
    mapZones: [],
  },

  onLoad() {
    this.loadPage();
  },

  onShow() {
    util.setTabBar(this, 1);
  },

  onPullDownRefresh() {
    this.loadPage().finally(() => wx.stopPullDownRefresh());
  },

  async loadPage() {
    this.setData({ loading: true });
    try {
      const rows = await api.get("/public/dates", { days: 14 });
      const dates = rows.map((item) => ({
        ...item,
        ...util.dateParts(item.date),
      }));
      const selection = util.selection() || {};
      const selectedDate = dates.some((item) => item.date === selection.date)
        ? selection.date
        : dates[0] && dates[0].date;
      this.setData({ dates, selectedDate });
      await this.loadBoard(selection.time || "");
    } catch (error) {
      this.setData({ loading: false });
      util.toast(error.message || "加载失败", "error");
    }
  },

  async loadBoard(requestedTime = "") {
    if (!this.data.selectedDate) return;
    this.setData({ loading: true });
    try {
      const board = await api.get("/public/booking-board", { date: this.data.selectedDate });
      const sessions = decorateSessions(board.sessions || []);
      const preferred =
        requestedTime ||
        getApp().globalData.bookingPreferredTime ||
        this.data.selectedTime ||
        "";
      const current =
        sessions.find((item) => item.startTime === preferred) ||
        sessions.find((item) => item.bookableCount > 0) ||
        sessions[0] ||
        null;
      const selectedTime = current ? current.startTime : "";
      const selectedDateInfo = this.data.dates.find(
        (item) => item.date === this.data.selectedDate
      );
      const mapZones = this.buildMapZones(current ? current.pitches : []);
      getApp().globalData.bookingPreferredTime = "";
      util.setSelection({
        date: this.data.selectedDate,
        time: selectedTime,
        pitchId: "",
        times: [],
      });
      this.setData({
        loading: false,
        sessions,
        selectedTime,
        currentSession: current,
        mapZones,
        selectedDateText: selectedDateInfo
          ? `${selectedDateInfo.weekday} · ${util.shortDate(selectedDateInfo.date)}`
          : this.data.selectedDate,
      });
    } catch (error) {
      this.setData({ loading: false, sessions: [], currentSession: null });
      util.toast(error.message || "场次加载失败", "error");
    }
  },

  buildMapZones(pitches) {
    const definitions = [
      { key: "A", label: "A区 · 左侧", orientation: "horizontal" },
      { key: "B", label: "B区 · 中部", orientation: "horizontal" },
      { key: "C", label: "C区 · 右侧", orientation: "vertical" },
    ];
    return definitions.map((zone) => ({
      ...zone,
      pitches: pitches
        .filter((pitch) => pitch.zone === zone.key)
        .map((pitch) => ({
          id: pitch.id,
          shortName: pitch.shortName,
          orientation: zone.orientation,
        })),
    }));
  },

  chooseDate(event) {
    const selectedDate = event.currentTarget.dataset.date;
    if (selectedDate === this.data.selectedDate) return;
    this.setData({
      selectedDate,
      selectedTime: "",
      currentSession: null,
      sessions: [],
      mapZones: [],
    });
    util.setSelection({ date: selectedDate, time: "", pitchId: "", times: [] });
    getApp().globalData.bookingPreferredTime = "";
    this.loadBoard("");
  },

  chooseTime(event) {
    const selectedTime = event.currentTarget.dataset.time;
    const currentSession = this.data.sessions.find(
      (item) => item.startTime === selectedTime
    );
    if (!currentSession) return;
    util.setSelection({
      date: this.data.selectedDate,
      time: selectedTime,
      pitchId: "",
      times: [],
    });
    this.setData({ selectedTime, currentSession });
  },

  choosePitch(event) {
    const pitchId = event.currentTarget.dataset.pitch;
    const session = this.data.currentSession;
    if (!session) return;
    const pitch = session.pitches.find((item) => item.id === pitchId);
    if (!pitch) return;
    if (!pitch.canBook) {
      util.toast(pitch.status === "closed" ? "该场次暂不开放" : "该场次已约满");
      return;
    }
    const draft = {
      date: this.data.selectedDate,
      dateLabel: `${util.shortDate(this.data.selectedDate)} ${util.weekday(this.data.selectedDate)}`,
      time: session.startTime,
      pitchId: pitch.id,
      pitchName: pitch.name,
      pitchShortName: pitch.shortName,
      pitchCapacity: pitch.capacity,
      area: pitch.area,
      times: [session.startTime],
      startTime: session.startTime,
      endTime: session.endTime,
      durationHours: 2,
      mode: "half",
      amount: pitch.halfPrice,
      halfPrice: pitch.halfPrice,
      fullPrice: pitch.fullPrice,
      halfPriceText: util.money(pitch.halfPrice),
      fullPriceText: util.money(pitch.fullPrice),
      joinedHalf: pitch.status === "join",
      opponents: (pitch.bookings || []).map((team) => ({
        teamName: team.teamName,
        teamLevel: team.teamLevel,
        jerseyColor: team.jerseyColor,
      })),
      savedAt: new Date().toISOString(),
    };
    util.writeDraft(draft);
    util.setSelection({
      date: draft.date,
      time: draft.time,
      pitchId: draft.pitchId,
      times: draft.times,
    });
    util.go("pages/confirm/confirm");
  },
});
