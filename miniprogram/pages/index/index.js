const storage = require('../../repositories/storage');
const services = require('../../services');
const events = require('../../utils/events');
const { STATUS_LABEL, STATUS_COLOR } = require('../../config/constants');
const { VERSION_LABEL } = require('../../config/version');

Page({
  data: {
    versionLabel: VERSION_LABEL,
    shopName: '鹏城小馆',
    tables: [],
    currentTableId: '',
    currentTableNo: '',
    currentTableArea: '',
    currentTableSeats: 0,
    diningTables: 0,
    recentOrders: [],
    totalOrders: 0,
  },

  onLoad(options) {
    this._unsub = events.on(events.EVENT_STORAGE_CHANGED, () => this.refresh());
    if (options && options.tableId) {
      const result = services.table.selectTable(options.tableId);
      if (result.ok) {
        wx.navigateTo({ url: '/pages/menu/menu' });
      } else {
        wx.showToast({ title: result.error.message, icon: 'none' });
      }
    }
  },

  onShow() {
    this.refresh();
  },

  onUnload() {
    if (this._unsub) this._unsub();
  },

  refresh() {
    const settings = storage.getData(storage.KEYS.SETTINGS);
    const tables = services.table.getTables().data.map((item) =>
      Object.assign({}, item, { statusText: item.status === 'dining' ? '就餐中' : '空闲' })
    );
    const currentId = services.table.getCurrentTableId() || '';
    const current = tables.find((item) => item.id === currentId);
    const orders = services.order.getOrderList().data;
    const recentOrders = orders.slice(0, 3).map((item) =>
      Object.assign({}, item, {
        statusText: STATUS_LABEL[item.status] || item.status,
        statusColor: STATUS_COLOR[item.status] || 'muted',
      })
    );
    const overview = services.admin.getOverview().data;

    this.setData({
      shopName: settings ? settings.shopName : '鹏城小馆',
      tables: tables,
      currentTableId: currentId,
      currentTableNo: current ? current.no : '',
      currentTableArea: current ? current.area : '',
      currentTableSeats: current ? current.seats : 0,
      diningTables: overview.diningTables,
      recentOrders: recentOrders,
      totalOrders: overview.totalOrders,
    });
  },

  onSelectTable(event) {
    const tableId = event.currentTarget.dataset.id;
    const result = services.table.selectTable(tableId);
    if (!result.ok) {
      wx.showToast({ title: result.error.message, icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/pages/menu/menu' });
  },

  onGoMenu() {
    if (!this.data.currentTableId) {
      wx.showToast({ title: '请先选择桌号', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/pages/menu/menu' });
  },

  onOpenOrder(event) {
    wx.navigateTo({ url: '/pages/order-detail/order-detail?id=' + event.currentTarget.dataset.id });
  },

  onGoOrderHistory() {
    wx.navigateTo({ url: '/pages/order-history/order-history' });
  },

  onGoAdmin() {
    wx.navigateTo({ url: '/pages/admin/admin' });
  },
});
