const services = require('../../services');
const events = require('../../utils/events');
const { ORDER_STATUS, STATUS_LABEL, STATUS_COLOR } = require('../../config/constants');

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
    statusFilters: STATUS_FILTERS,
    filterStatus: '',
    orders: [],
    visibleOrders: [],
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
    const orders = services.order.getOrderList().data.map((order) =>
      Object.assign({}, order, {
        statusText: STATUS_LABEL[order.status] || order.status,
        statusColor: STATUS_COLOR[order.status] || 'muted',
      })
    );
    const filterStatus = this.data.filterStatus;
    this.setData({
      orders: orders,
      visibleOrders: filterStatus ? orders.filter((o) => o.status === filterStatus) : orders,
    });
  },

  onFilterStatus(event) {
    const value = event.currentTarget.dataset.value;
    this.setData({
      filterStatus: value,
      visibleOrders: value ? this.data.orders.filter((o) => o.status === value) : this.data.orders,
    });
  },

  onOpenOrder(event) {
    wx.navigateTo({ url: '/pages/order-detail/order-detail?id=' + event.currentTarget.dataset.id });
  },
});
