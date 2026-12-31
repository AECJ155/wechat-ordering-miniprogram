const storage = require('../../repositories/storage');
const services = require('../../services');
const events = require('../../utils/events');
const { ORDER_STATUS, STATUS_LABEL, STATUS_COLOR } = require('../../config/constants');
const { fenToYuan } = require('../../utils/format');

const STATUS_FILTERS = [
  { label: '全部', value: '' },
  { label: '待支付', value: ORDER_STATUS.PENDING_PAY },
  { label: '待接单', value: ORDER_STATUS.PAID },
  { label: '制作中', value: ORDER_STATUS.COOKING },
  { label: '已出餐', value: ORDER_STATUS.SERVED },
  { label: '已完成', value: ORDER_STATUS.COMPLETED },
  { label: '已取消', value: ORDER_STATUS.CANCELLED },
];

Page({
  data: {
    activeTab: 'orders',
    statusFilters: STATUS_FILTERS,
    filterStatus: '',
    overview: {},
    orders: [],
    filteredOrders: [],
    dishes: [],
    categories: [],
    tables: [],
    categoryNames: [],
    showDishForm: false,
    dishForm: {},
    showCategoryForm: false,
    categoryForm: {},
    showTableForm: false,
    tableForm: {},
  },

  onLoad() {
    this._unsub = events.on(events.EVENT_STORAGE_CHANGED, () => this.refresh());
    this.refresh();
  },

  onShow() {
    this.refresh();
  },

  onUnload() {
    if (this._unsub) this._unsub();
  },

  refresh() {
    const overview = services.admin.getOverview().data;
    const categories = (storage.getData(storage.KEYS.CATEGORIES) || [])
      .slice()
      .sort((a, b) => a.sort - b.sort);
    const categoryNames = categories.map((c) => c.name);
    const allOrders = services.order.getOrderList().data;
    const orders = allOrders.map((order) =>
      Object.assign({}, order, {
        statusText: STATUS_LABEL[order.status] || order.status,
        statusColor: STATUS_COLOR[order.status] || 'muted',
        canAccept: order.status === ORDER_STATUS.PAID,
        canServe: order.status === ORDER_STATUS.COOKING,
        canComplete: order.status === ORDER_STATUS.SERVED,
        canCancel: order.status === ORDER_STATUS.PAID,
        items: order.items.map((item) =>
          Object.assign({}, item, {
            displayName: item.name + (item.specName ? '（' + item.specName + '）' : ''),
          })
        ),
      })
    );
    const dishes = (storage.getData(storage.KEYS.DISHES) || []).map((dish) => {
      const cat = categories.find((c) => c.id === dish.categoryId);
      return Object.assign({}, dish, {
        categoryName: cat ? cat.name : '未分类',
        priceText: fenToYuan(dish.price),
      });
    });
    const categoryRows = categories.map((category) => Object.assign({}, category, {
      dishCount: dishes.filter((d) => d.categoryId === category.id).length,
    }));
    const tables = (storage.getData(storage.KEYS.TABLES) || []).map((table) =>
      Object.assign({}, table, { statusText: table.status === 'dining' ? '就餐中' : '空闲' })
    );
    const filterStatus = this.data.filterStatus;

    this.setData({
      overview: overview,
      orders: orders,
      filteredOrders: filterStatus ? orders.filter((o) => o.status === filterStatus) : orders,
      dishes: dishes,
      categories: categoryRows,
      tables: tables,
      categoryNames: categoryNames,
    });
  },

  onSwitchTab(event) {
    this.setData({ activeTab: event.currentTarget.dataset.tab });
  },

  onFilterStatus(event) {
    const value = event.currentTarget.dataset.value;
    this.setData({
      filterStatus: value,
      filteredOrders: value ? this.data.orders.filter((o) => o.status === value) : this.data.orders,
    });
  },

  onOrderAction(event) {
    const id = event.currentTarget.dataset.id;
    const action = event.currentTarget.dataset.action;
    const map = {
      accept: ORDER_STATUS.COOKING,
      serve: ORDER_STATUS.SERVED,
      complete: ORDER_STATUS.COMPLETED,
      cancel: ORDER_STATUS.CANCELLED,
    };
    const nextStatus = map[action];
    if (!nextStatus) return;

    if (action === 'cancel') {
      wx.showModal({
        title: '取消订单',
        editable: true,
        placeholderText: '请输入取消原因',
        success: (modal) => {
          if (!modal.confirm) return;
          const res = services.order.updateOrderStatus(id, nextStatus, modal.content);
          if (!res.ok) wx.showToast({ title: res.error.message, icon: 'none' });
          else wx.showToast({ title: '订单已取消', icon: 'success' });
        },
      });
      return;
    }

    const res = services.order.updateOrderStatus(id, nextStatus, '');
    if (!res.ok) wx.showToast({ title: res.error.message, icon: 'none' });
    else wx.showToast({ title: '状态已更新', icon: 'success' });
  },

  onToggleTable(event) {
    const table = this.data.tables.find((t) => t.id === event.currentTarget.dataset.id);
    if (!table) return;
    const res = services.admin.upsertTable({
      id: table.id,
      no: table.no,
      area: table.area,
      seats: table.seats,
      status: table.status === 'dining' ? 'idle' : 'dining',
    });
    if (!res.ok) wx.showToast({ title: res.error.message, icon: 'none' });
  },

  onAddDish() {
    this.setData({
      showDishForm: true,
      dishForm: {
        id: '',
        name: '',
        categoryIndex: 0,
        priceYuan: '',
        stock: '50',
        emoji: '🍽️',
        desc: '',
      },
    });
  },

  onEditDish(event) {
    const dish = this.data.dishes.find((d) => d.id === event.currentTarget.dataset.id);
    if (!dish) return;
    const categories = storage.getData(storage.KEYS.CATEGORIES) || [];
    const categoryIndex = Math.max(0, categories.findIndex((c) => c.id === dish.categoryId));
    this.setData({
      showDishForm: true,
      dishForm: {
        id: dish.id,
        name: dish.name,
        categoryIndex: categoryIndex,
        priceYuan: fenToYuan(dish.price),
        stock: String(dish.stock),
        emoji: dish.emoji || '🍽️',
        desc: dish.desc || '',
      },
    });
  },

  onCloseDishForm() {
    this.setData({ showDishForm: false });
  },

  onDishFormInput(event) {
    const field = event.currentTarget.dataset.field;
    this.setData({ ['dishForm.' + field]: event.detail.value });
  },

  onDishCategoryChange(event) {
    this.setData({ 'dishForm.categoryIndex': Number(event.detail.value) });
  },

  onSaveDish() {
    const form = this.data.dishForm;
    const categories = storage.getData(storage.KEYS.CATEGORIES) || [];
    const category = categories[form.categoryIndex] || categories[0];
    const price = Math.round((Number(form.priceYuan) || 0) * 100);
    // 编辑时沿用原有 specs / soldOut / enabled / image，避免覆盖已有配置
    const res = services.admin.upsertDish({
      id: form.id || undefined,
      name: form.name,
      categoryId: category ? category.id : '',
      price: price,
      stock: Number(form.stock),
      emoji: form.emoji || '🍽️',
      desc: form.desc,
    });
    if (!res.ok) {
      wx.showToast({ title: res.error.message, icon: 'none' });
      return;
    }
    this.setData({ showDishForm: false });
    wx.showToast({ title: '菜品已保存', icon: 'success' });
  },

  onAdjustStock(event) {
    const dishId = event.currentTarget.dataset.id;
    wx.showModal({
      title: '调整库存',
      editable: true,
      placeholderText: '请输入非负整数库存',
      success: (modal) => {
        if (!modal.confirm) return;
        const res = services.admin.setStock(dishId, Number(modal.content));
        if (!res.ok) wx.showToast({ title: res.error.message, icon: 'none' });
        else wx.showToast({ title: '库存已更新', icon: 'success' });
      },
    });
  },

  onToggleSoldOut(event) {
    const res = services.admin.toggleSoldOut(event.currentTarget.dataset.id);
    if (!res.ok) wx.showToast({ title: res.error.message, icon: 'none' });
  },

  onToggleDishEnabled(event) {
    const res = services.admin.toggleDishEnabled(event.currentTarget.dataset.id);
    if (!res.ok) wx.showToast({ title: res.error.message, icon: 'none' });
  },

  onAddCategory() {
    this.setData({
      showCategoryForm: true,
      categoryForm: { id: '', name: '', sort: String(this.data.categories.length + 1) },
    });
  },

  onEditCategory(event) {
    const category = this.data.categories.find((c) => c.id === event.currentTarget.dataset.id);
    if (!category) return;
    this.setData({
      showCategoryForm: true,
      categoryForm: { id: category.id, name: category.name, sort: String(category.sort) },
    });
  },

  onCloseCategoryForm() {
    this.setData({ showCategoryForm: false });
  },

  onCategoryFormInput(event) {
    const field = event.currentTarget.dataset.field;
    this.setData({ ['categoryForm.' + field]: event.detail.value });
  },

  onSaveCategory() {
    const form = this.data.categoryForm;
    const res = services.admin.upsertCategory({
      id: form.id || undefined,
      name: form.name,
      sort: Number(form.sort),
    });
    if (!res.ok) {
      wx.showToast({ title: res.error.message, icon: 'none' });
      return;
    }
    this.setData({ showCategoryForm: false });
    wx.showToast({ title: '分类已保存', icon: 'success' });
  },

  onToggleCategoryEnabled(event) {
    const res = services.admin.toggleCategoryEnabled(event.currentTarget.dataset.id);
    if (!res.ok) wx.showToast({ title: res.error.message, icon: 'none' });
  },

  onAddTable() {
    this.setData({ showTableForm: true, tableForm: { no: '', area: '大厅', seats: '4' } });
  },

  onCloseTableForm() {
    this.setData({ showTableForm: false });
  },

  onTableFormInput(event) {
    const field = event.currentTarget.dataset.field;
    this.setData({ ['tableForm.' + field]: event.detail.value });
  },

  onSaveTable() {
    const form = this.data.tableForm;
    const res = services.admin.upsertTable({
      no: form.no,
      area: form.area,
      seats: Number(form.seats),
    });
    if (!res.ok) {
      wx.showToast({ title: res.error.message, icon: 'none' });
      return;
    }
    this.setData({ showTableForm: false });
    wx.showToast({ title: '桌号已添加', icon: 'success' });
  },

  onResetDemo() {
    wx.showModal({
      title: '恢复演示数据',
      content: '将清空所有订单与编辑内容，恢复 V1.2开发版初始菜单和桌号，确定继续吗？',
      success: (modal) => {
        if (!modal.confirm) return;
        const res = services.admin.resetDemoData();
        if (!res.ok) wx.showToast({ title: res.error.message, icon: 'none' });
        else {
          this.setData({ filterStatus: '' });
          wx.showToast({ title: '已恢复演示数据', icon: 'success' });
        }
      },
    });
  },
});
