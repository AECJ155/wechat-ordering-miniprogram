const services = require('../../services');
const events = require('../../utils/events');
const { ORDER_STATUS } = require('../../config/constants');

Page({
  data: {
    categories: [],
    activeCategoryId: '',
    activeCategoryName: '',
    activeDishes: [],
    currentTableNo: '',
    cartQty: 0,
    cartTotalText: '0.00',
    cartTip: '购物车还是空的',
    appendOrderId: '',
    appendBtnText: '去结算',
    showSpec: false,
    selectedDish: {},
  },

  onLoad(options) {
    const isAppendEntry = !!(options && options.append === '1');
    if (!isAppendEntry) {
      getApp().globalData.appendOrderId = '';
    }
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
    const menuRes = services.menu.getMenu();
    const categories = menuRes.ok ? menuRes.data.categories : [];
    const activeId = categories.some((c) => c.id === this.data.activeCategoryId)
      ? this.data.activeCategoryId
      : (categories.length > 0 ? categories[0].id : '');
    const active = categories.find((c) => c.id === activeId);
    const cartRes = services.cart.getCart();
    const cart = cartRes.ok ? cartRes.data : { totalQty: 0, totalText: '0.00' };
    let appendOrderId = (getApp().globalData.appendOrderId || '');
    if (appendOrderId) {
      const orderRes = services.order.getOrderDetail(appendOrderId);
      const tableId = services.table.getCurrentTableId();
      const order = orderRes.ok ? orderRes.data : null;
      if (!order || order.status !== ORDER_STATUS.PAID || order.tableId !== tableId) {
        appendOrderId = '';
        getApp().globalData.appendOrderId = '';
      }
    }

    this.setData({
      currentTableNo: table ? table.no : '',
      categories: categories,
      activeCategoryId: activeId,
      activeCategoryName: active ? active.name : '',
      activeDishes: active ? active.dishes : [],
      cartQty: cart.totalQty,
      cartTotalText: cart.totalText,
      cartTip: cart.totalQty > 0 ? '共 ' + cart.totalQty + ' 件菜品' : '购物车还是空的',
      appendOrderId: appendOrderId,
      appendBtnText: appendOrderId ? '加菜结算' : '去结算',
    });
  },

  onSelectCategory(event) {
    const id = event.currentTarget.dataset.id;
    const category = this.data.categories.find((c) => c.id === id);
    this.setData({
      activeCategoryId: id,
      activeCategoryName: category ? category.name : '',
      activeDishes: category ? category.dishes : [],
    });
  },

  onDishAdd(event) {
    const dish = event.detail.dish;
    if (!dish || dish.soldOut) return;
    if (dish.hasSpecs) {
      this.setData({ showSpec: true, selectedDish: dish });
      return;
    }
    const res = services.cart.addToCart({ dishId: dish.id, specId: '', qty: 1, note: '' });
    if (!res.ok) wx.showToast({ title: res.error.message, icon: 'none' });
  },

  onSpecClose() {
    this.setData({ showSpec: false });
  },

  onSpecConfirm(event) {
    const res = services.cart.addToCart(event.detail);
    this.setData({ showSpec: false });
    if (!res.ok) wx.showToast({ title: res.error.message, icon: 'none' });
  },

  onGoCart() {
    if (this.data.cartQty === 0) {
      wx.showToast({ title: '请先添加菜品', icon: 'none' });
      return;
    }
    if (this.data.appendOrderId) {
      wx.navigateTo({
        url: '/pages/order-confirm/order-confirm?append=' + this.data.appendOrderId,
      });
      return;
    }
    wx.navigateTo({ url: '/pages/cart/cart' });
  },

  onBackHome() {
    wx.navigateBack();
  },
});
