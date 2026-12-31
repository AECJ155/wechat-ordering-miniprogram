const services = require('../../services');

Page({
  data: {
    tableNo: '',
    items: [],
    totalQty: 0,
    totalText: '0.00',
    remark: '',
    submitting: false,
  },

  onLoad(options) {
    if (options && options.remark) {
      this.setData({ remark: decodeURIComponent(options.remark) });
    }
    this.appendOrderId = options && options.append ? options.append : '';
    if (!this.appendOrderId) getApp().globalData.appendOrderId = '';
    this.refresh();
  },

  onShow() {
    this.refresh();
  },

  refresh() {
    const table = services.table.getCurrentTable();
    const res = services.cart.getCart();
    const cart = res.ok ? res.data : { items: [], totalQty: 0, totalText: '0.00' };
    this.setData({
      tableNo: table ? table.no : '',
      items: cart.items,
      totalQty: cart.totalQty,
      totalText: cart.totalText,
    });
  },

  onRemarkInput(event) {
    this.setData({ remark: event.detail.value });
  },

  onSubmit() {
    if (this.data.submitting) return;
    if (this.data.items.length === 0) {
      wx.showToast({ title: '购物车为空', icon: 'none' });
      return;
    }
    this.setData({ submitting: true });
    const isAppend = !!this.appendOrderId;
    const result = services.order.createOrder({
      remark: this.data.remark,
      appendToOrderId: this.appendOrderId,
    });
    this.setData({ submitting: false });
    if (!result.ok) {
      wx.showToast({ title: result.error.message, icon: 'none' });
      return;
    }
    getApp().globalData.appendOrderId = '';
    this.appendOrderId = '';
    wx.redirectTo({
      url: '/pages/order-detail/order-detail?id=' + result.data.id + (isAppend ? '' : '&pay=1'),
    });
  },

  onBackCart() {
    wx.navigateBack();
  },
});
