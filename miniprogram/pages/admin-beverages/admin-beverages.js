const api = require("../../utils/api");
const util = require("../../utils/util");

const EMPTY_FORM = {
  id: "",
  name: "",
  category: "",
  mark: "",
  bottlePrice: 3,
  boxPrice: 60,
  unitsPerBox: 24,
  stock: 0,
};

Page({
  data: {
    loading: true,
    beverages: [],
    pinnedCount: 0,
    totalStock: 0,
    formVisible: false,
    form: { ...EMPTY_FORM },
    saving: false,
  },

  onLoad() {
    this.loadBeverages();
  },

  async loadBeverages() {
    try {
      const rows = await api.get("/admin/beverages", {}, { admin: true });
      const beverages = rows
        .map((item) => ({
          ...item,
          bottlePriceText: util.money(item.bottlePrice),
          boxPriceText: util.money(item.boxPrice),
        }))
        .sort((left, right) => Number(right.pinned) - Number(left.pinned));
      this.setData({
        loading: false,
        beverages,
        pinnedCount: beverages.filter((item) => item.active && item.pinned).length,
        totalStock: beverages.reduce((sum, item) => sum + item.stock, 0),
      });
    } catch (error) {
      this.setData({ loading: false });
      this.handleError(error);
    }
  },

  openCreate() {
    this.setData({ formVisible: true, form: { ...EMPTY_FORM } });
  },

  openEdit(event) {
    const beverage = this.data.beverages.find(
      (item) => item.id === event.currentTarget.dataset.id
    );
    if (!beverage) return;
    this.setData({
      formVisible: true,
      form: {
        id: beverage.id,
        name: beverage.name,
        category: beverage.category,
        mark: beverage.mark,
        bottlePrice: beverage.bottlePrice,
        boxPrice: beverage.boxPrice,
        unitsPerBox: beverage.unitsPerBox,
        stock: beverage.stock,
      },
    });
  },

  closeForm() {
    this.setData({ formVisible: false });
  },

  noop() {},

  input(event) {
    this.setData({ [`form.${event.currentTarget.dataset.field}`]: event.detail.value });
  },

  async save() {
    const form = this.data.form;
    if (!form.name.trim() || !form.category.trim()) {
      return util.toast("请填写饮品名称和分类", "error");
    }
    this.setData({ saving: true });
    const payload = {
      name: form.name,
      category: form.category,
      mark: form.mark,
      bottlePrice: Number(form.bottlePrice),
      boxPrice: Number(form.boxPrice),
      unitsPerBox: Number(form.unitsPerBox),
      stock: Number(form.stock),
    };
    try {
      if (form.id) {
        await api.patch(`/admin/beverages/${form.id}`, payload, { admin: true });
      } else {
        await api.post("/admin/beverages", payload, { admin: true });
      }
      this.setData({ formVisible: false });
      util.toast(form.id ? "饮品已更新" : "饮品已新增");
      this.loadBeverages();
    } catch (error) {
      this.handleError(error);
    } finally {
      this.setData({ saving: false });
    }
  },

  async toggleActive(event) {
    try {
      await api.post(
        `/admin/beverages/${event.currentTarget.dataset.id}/toggle-active`,
        {},
        { admin: true }
      );
      util.toast("饮品状态已更新");
      this.loadBeverages();
    } catch (error) {
      this.handleError(error);
    }
  },

  async togglePin(event) {
    try {
      await api.post(
        `/admin/beverages/${event.currentTarget.dataset.id}/toggle-pin`,
        {},
        { admin: true }
      );
      util.toast("饮品置顶状态已更新");
      this.loadBeverages();
    } catch (error) {
      this.handleError(error);
    }
  },

  handleError(error) {
    util.toast(error.message || "操作失败", "error");
    if (error.statusCode === 401) {
      api.clearAdminSession();
      setTimeout(() => util.redirect("pages/admin-login/admin-login"), 600);
    }
  },
});
