const services = require('../../services');
const events = require('../../utils/events');
const { ORDER_STATUS } = require('../../config/constants');

Page({
  data: {
    order: null,
    canPay: false,
    canCancel: false,
    canAddMore: false,
    canService: false,
    askedPay: false,
  },

  onLoad(options) {
    this.orderId = options && options.id ? options.id : '';
    this.payFlag = options && options.pay === '1';
    this._unsub = events.on(events.EVENT_STORAGE_CHANGED, () => this.refresh());
  },

  onShow() {
    this.refresh();
    if (this.payFlag && !this.data.askedPay && this.data.canPay) {
      this.setData({ askedPay: true });
      this.payFlag = false;
      this.askSimulatePay();
    }
  },

  onUnload() {
    if (this._unsub) this._unsub();
  },

  refresh() {
    if (!this.orderId) {
      this.setData({ order: null });
      return;
    }
    const res = services.order.getOrderDetail(this.orderId);
    if (!res.ok) {
      this.setData({ order: null });
      return;
    }
    const status = res.data.status;
    this.setData({
      order: res.data,
      canPay: status === ORDER_STATUS.PENDING_PAY,
      canCancel: status === ORDER_STATUS.PENDING_PAY,
      canAddMore: status === ORDER_STATUS.PAID,
      canService: status === ORDER_STATUS.PAID || status === ORDER_STATUS.COOKING || status === ORDER_STATUS.SERVED,
    });
  },

  askSimulatePay() {
    wx.showModal({
      title: '模拟支付',
      content: '应付 ¥' + this.data.order.totalText + '。本操作仅为演示，不会产生真实扣款，是否继续？',
      confirmText: '确认模拟支付',
      success: (modal) => {
        if (modal.confirm) this.doSimulatePay();
      },
    });
  },

  doSimulatePay() {
    const res = services.order.simulatePay(this.orderId);
    if (!res.ok) {
      wx.showToast({ title: res.error.message, icon: 'none' });
      return;
    }
    wx.showToast({ title: '模拟支付成功', icon: 'success' });
    this.refresh();
  },

  onSimulatePay() {
    this.askSimulatePay();
  },

  onCancelOrder() {
    wx.showModal({
      title: '取消订单',
      editable: true,
      placeholderText: '请输入取消原因',
      success: (modal) => {
        if (!modal.confirm) return;
        const res = services.order.updateOrderStatus(this.orderId, ORDER_STATUS.CANCELLED, modal.content, '顾客');
        if (!res.ok) wx.showToast({ title: res.error.message, icon: 'none' });
        else {
          wx.showToast({ title: '订单已取消', icon: 'success' });
          this.refresh();
        }
      },
    });
  },

  onAddMore() {
    getApp().globalData.appendOrderId = this.orderId;
    wx.navigateTo({ url: '/pages/menu/menu?append=1' });
  },

  onCallWaiter(event) {
    const type = event.currentTarget.dataset.type;
    const res = services.order.callWaiter(this.orderId, type);
    if (!res.ok) wx.showToast({ title: res.error.message, icon: 'none' });
    else wx.showToast({ title: res.data.message, icon: 'none' });
  },

  onBackHome() {
    wx.reLaunch({ url: '/pages/index/index' });
  },
});
