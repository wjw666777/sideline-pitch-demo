const api = require("../../utils/api");
const util = require("../../utils/util");

Page({
  data: {
    loading: true,
    dates: [],
    selectedDate: "",
    pitches: [],
    mapZones: [],
    selectedPitchId: "",
    selectedPitch: null,
    selectedPitchOrientationText: "",
    slots: [],
    selectedTimes: [],
    selectedTotal: 0,
    selectedSummary: "",
  },

  onLoad() {
    this.loadPage();
  },

  onShow() {
    util.setTabBar(this, 1);
    const selection = util.selection();
    if (selection && selection.date && this.data.selectedDate && selection.date !== this.data.selectedDate) {
      this.setData({ selectedDate: selection.date, selectedTimes: [] });
      this.loadBooking();
    }
  },

  async loadPage() {
    try {
      const dateRows = await api.get("/public/dates", { days: 7 });
      const selection = util.selection();
      const selectedDate = selection.date || (dateRows[0] && dateRows[0].date);
      this.setData({
        dates: dateRows.map((item) => ({ ...item, ...util.dateParts(item.date) })),
        selectedDate,
      });
      await this.loadBooking();
    } catch (error) {
      this.setData({ loading: false });
      util.toast(error.message || "加载失败", "error");
    }
  },

  async loadBooking() {
    this.setData({ loading: true });
    try {
      const pitches = await api.get("/public/pitches", { date: this.data.selectedDate });
      const selection = util.selection();
      const selected =
        pitches.find((item) => item.id === selection.pitchId) || pitches[0] || null;
      this.setData({
        pitches,
        selectedPitchId: selected ? selected.id : "",
        selectedPitch: selected,
        selectedPitchOrientationText:
          selected && selected.orientation === "vertical" ? "竖放" : "横放",
        mapZones: this.buildMapZones(pitches, selected ? selected.id : ""),
      });
      if (selected) await this.loadSlots(selected);
      else this.setData({ slots: [], loading: false });
    } catch (error) {
      this.setData({ loading: false });
      util.toast(error.message || "加载失败", "error");
    }
  },

  async loadSlots(pitch) {
    const rows = await api.get("/public/slots", {
      date: this.data.selectedDate,
      pitchId: pitch.id,
    });
    const selectedTimes = [];
    this.setData({
      loading: false,
      slots: rows.map(util.slotView),
      selectedTimes,
      selectedTotal: 0,
      selectedSummary: "",
    });
  },

  buildMapZones(pitches, selectedId) {
    const definitions = [
      { key: "A", label: "A区 · 左侧", orientation: "vertical" },
      { key: "B", label: "B区 · 中部", orientation: "horizontal" },
      { key: "C", label: "C区 · 右侧", orientation: "horizontal" },
    ];
    return definitions.map((zone) => ({
      ...zone,
      pitches: pitches
        .filter((pitch) => pitch.zone === zone.key)
        .map((pitch) => ({
          ...pitch,
          selected: pitch.id === selectedId,
        })),
    }));
  },

  chooseDate(event) {
    const selectedDate = event.currentTarget.dataset.date;
    getApp().globalData.bookingSelection = {
      date: selectedDate,
      pitchId: "",
      times: [],
    };
    this.setData({ selectedDate, selectedTimes: [], selectedTotal: 0 });
    this.loadBooking();
  },

  choosePitch(event) {
    const pitchId = event.currentTarget.dataset.id;
    const pitch = this.data.pitches.find((item) => item.id === pitchId);
    if (!pitch) return;
    getApp().globalData.bookingSelection = {
      date: this.data.selectedDate,
      pitchId,
      times: [],
    };
    this.setData({
      selectedPitchId: pitchId,
      selectedPitch: pitch,
      selectedPitchOrientationText: pitch.orientation === "vertical" ? "竖放" : "横放",
      selectedTimes: [],
      selectedTotal: 0,
      mapZones: this.buildMapZones(this.data.pitches, pitchId),
    });
    this.loadSlots(pitch).catch((error) => util.toast(error.message, "error"));
  },

  toggleSlot(event) {
    const time = event.currentTarget.dataset.time;
    const slot = this.data.slots.find((item) => item.startTime === time);
    if (!slot || slot.unavailable) return;
    let times = [...this.data.selectedTimes];
    if (times.includes(time)) times = times.filter((item) => item !== time);
    else {
      if (times.length >= 3) {
        util.toast("单次最多预约 3 小时");
        return;
      }
      const next = [...times, time].sort();
      const indexes = next.map((item) => Number(item.slice(0, 2)));
      const continuous = indexes.every(
        (value, index) => index === 0 || value - indexes[index - 1] === 1
      );
      if (!continuous) {
        times = [time];
        util.toast("已切换为新的连续时段");
      } else times = next;
    }
    const selectedTotal = times.reduce((sum, item) => {
      const current = this.data.slots.find((slotItem) => slotItem.startTime === item);
      return sum + (current ? Number(current.price) : 0);
    }, 0);
    this.setData({
      selectedTimes: times,
      selectedTotal,
      selectedSummary: times.join(" / "),
      slots: this.data.slots.map((item) => ({
        ...item,
        selected: times.includes(item.startTime),
      })),
    });
    getApp().globalData.bookingSelection.times = times;
  },

  goConfirm() {
    if (!this.data.selectedTimes.length || !this.data.selectedPitch) return;
    const times = [...this.data.selectedTimes].sort();
    util.writeDraft({
      date: this.data.selectedDate,
      pitchId: this.data.selectedPitch.id,
      pitchName: this.data.selectedPitch.name,
      pitchCapacity: this.data.selectedPitch.capacity,
      times,
      amount: this.data.selectedTotal,
    });
    util.go("pages/confirm/confirm");
  },
});
