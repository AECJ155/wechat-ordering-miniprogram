const services = require('../../services');
const events = require('../../utils/events');

Page({
  data: {
    tableNo: '',
    items: [],
    totalText: '0.00',
    remark: '',
  },

  onLoad() {
    this._unsub = events.on(events.EVENT_STORAGE_CHANGED, () => this.refresh());
  },

  onShow() {
    this.refresh();
  },

  onUnload() {
    if (this._unsub) this._unsub();
  },

  refresh() {
    const table = services.table.getCurrentTable();
    const res = services.cart.getCart();
    const cart = res.ok ? res.data : { items: [], totalText: '0.00' };
    this.setData({
      tableNo: table ? table.no : '',
      items: cart.items,
      totalText: cart.totalText,
    });
  },

  onQtyChange(event) {
    const key = event.currentTarget.dataset.key;
    const qty = event.detail.value;
    const res = services.cart.updateCartItem(key, qty);
    if (!res.ok) wx.showToast({ title: res.error.message, icon: 'none' });
    else this.refresh();
  },

  onRemarkInput(event) {
    this.setData({ remark: event.detail.value });
  },

  onClearCart() {
    wx.showModal({
      title: '清空购物车',
      content: '确定要清空当前桌号的所有已选菜品吗？',
      success: (modal) => {
        if (!modal.confirm) return;
        const res = services.cart.clearCart();
        if (!res.ok) wx.showToast({ title: res.error.message, icon: 'none' });
        else this.refresh();
      },
    });
  },

  onSubmit() {
    wx.navigateTo({
      url: '/pages/order-confirm/order-confirm?remark=' + encodeURIComponent(this.data.remark),
    });
  },

  onBackMenu() {
    wx.navigateBack();
  },
});
