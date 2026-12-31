const storage = require('../repositories/storage');
const { ok, fail } = require('../utils/result');
const {
  ERROR_CODES,
  ORDER_STATUS,
  STATUS_LABEL,
  STATUS_COLOR,
  ALLOWED_TRANSITIONS,
} = require('../config/constants');
const { normalizeNote, isNonEmptyString } = require('../utils/validate');
const { fenToYuan, formatDateTime, formatTime } = require('../utils/format');
const logger = require('../utils/logger');

function makeOrderNo(orders) {
  const d = new Date();
  const datePart =
    '' + d.getFullYear() +
    (d.getMonth() + 1 < 10 ? '0' + (d.getMonth() + 1) : '' + (d.getMonth() + 1)) +
    (d.getDate() < 10 ? '0' + d.getDate() : '' + d.getDate());
  const todayCount = orders.filter((order) => order.orderNo.indexOf(datePart) === 0).length;
  return datePart + ('00' + (todayCount + 1)).slice(-3);
}

function decorateOrder(order, allItems) {
  const items = allItems.filter((item) => item.orderId === order.id);
  const timeline = (order.timeline || []).map((entry, index) =>
    Object.assign({}, entry, {
      key: 'tl_' + entry.at + '_' + index,
      timeText: formatTime(entry.at),
      statusText: STATUS_LABEL[entry.status] || entry.status,
    })
  );
  return Object.assign({}, order, {
    statusText: STATUS_LABEL[order.status] || order.status,
    statusColor: STATUS_COLOR[order.status] || 'muted',
    totalText: fenToYuan(order.totalAmount),
    createdAtText: formatDateTime(order.createdAt),
    paidAtText: order.paidAt ? formatDateTime(order.paidAt) : '',
    items: items.map((item) =>
      Object.assign({}, item, {
        unitPriceText: fenToYuan(item.unitPrice),
        subtotalText: fenToYuan(item.unitPrice * item.qty),
      })
    ),
    itemCount: items.reduce((sum, item) => sum + item.qty, 0),
    timeline: timeline,
  });
}

function getOrderList(options) {
  const filter = options || {};
  const orders = storage.getData(storage.KEYS.ORDERS) || [];
  const allItems = storage.getData(storage.KEYS.ORDER_ITEMS) || [];
  const list = orders
    .filter((order) => !filter.status || order.status === filter.status)
    .slice()
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((order) => decorateOrder(order, allItems));
  return ok(list);
}

function getOrderDetail(orderId) {
  const orders = storage.getData(storage.KEYS.ORDERS) || [];
  const allItems = storage.getData(storage.KEYS.ORDER_ITEMS) || [];
  const order = orders.find((item) => item.id === orderId);
  if (!order) return fail(ERROR_CODES.INVALID_PARAM, '订单不存在');
  return ok(decorateOrder(order, allItems));
}

function validateCartItems(cart) {
  const dishes = storage.getData(storage.KEYS.DISHES) || [];
  const items = cart.items || [];
  if (items.length === 0) return fail(ERROR_CODES.INVALID_PARAM, '购物车还是空的');

  const byDish = {};
  const resolved = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const dish = dishes.find((d) => d.id === item.dishId);
    if (!dish || dish.enabled === false) return fail(ERROR_CODES.DISH_UNAVAILABLE, '菜品已下架，请重新选择');
    if (dish.soldOut || dish.stock <= 0) return fail(ERROR_CODES.DISH_UNAVAILABLE, dish.name + ' 已售罄');
    byDish[dish.id] = (byDish[dish.id] || 0) + item.qty;
    if (byDish[dish.id] > dish.stock) return fail(ERROR_CODES.DISH_UNAVAILABLE, dish.name + ' 库存不足');

    let unitPrice = dish.price;
    let specName = '';
    if (Array.isArray(dish.specs) && dish.specs.length > 0) {
      const spec = dish.specs.find((s) => s.id === item.specId) || dish.specs[0];
      unitPrice = dish.price + (Number(spec.priceDelta) || 0);
      specName = spec.name;
    }
    resolved.push({
      dishId: dish.id,
      specId: item.specId || '',
      name: dish.name,
      specName: specName,
      emoji: dish.emoji,
      qty: item.qty,
      note: item.note || '',
      unitPrice: unitPrice,
    });
  }
  return ok(resolved);
}

function createOrder(payload) {
  const input = payload || {};
  const cart = storage.getData(storage.KEYS.CART);
  if (!cart || !cart.tableId) return fail(ERROR_CODES.TABLE_REQUIRED);
  const table = (storage.getData(storage.KEYS.TABLES) || []).find((t) => t.id === cart.tableId);
  if (!table) return fail(ERROR_CODES.TABLE_REQUIRED, '桌号不存在');

  const checked = validateCartItems(cart);
  if (!checked.ok) return checked;
  const resolved = checked.data;
  const totalAmount = resolved.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
  const remark = normalizeNote(input.remark);
  const now = Date.now();

  const orders = (storage.getData(storage.KEYS.ORDERS) || []).slice();
  const allItems = (storage.getData(storage.KEYS.ORDER_ITEMS) || []).slice();
  const dishes = storage.getData(storage.KEYS.DISHES) || [];
  const newItems = resolved.map((item, index) =>
    Object.assign({ id: 'oi_' + now + '_' + index }, item)
  );

  let targetOrderId = input.appendToOrderId || '';
  const changes = {};

  if (targetOrderId) {
    const existing = orders.find((order) => order.id === targetOrderId);
    if (!existing) return fail(ERROR_CODES.INVALID_PARAM, '原订单不存在');
    if (existing.status !== ORDER_STATUS.PAID) {
      return fail(ERROR_CODES.INVALID_TRANSITION, '仅已支付待接单的订单支持加菜');
    }
    if (existing.tableId !== cart.tableId) {
      return fail(ERROR_CODES.INVALID_PARAM, '加菜桌号与原订单不一致，请回到原桌号操作');
    }
    existing.items = (existing.items || []).concat(newItems.map((item) =>
      Object.assign({}, item, { orderId: targetOrderId })
    ));
    existing.totalAmount = existing.totalAmount + totalAmount;
    existing.timeline = (existing.timeline || []).concat([
      { status: existing.status, at: now, operator: '顾客加菜', note: '追加 ' + newItems.length + ' 项菜品' },
    ]);
    changes[storage.KEYS.ORDERS] = orders;
    changes[storage.KEYS.ORDER_ITEMS] = allItems.concat(newItems.map((item) =>
      Object.assign({}, item, { orderId: targetOrderId })
    ));
  } else {
    targetOrderId = 'ord_' + now + '_' + Math.floor(Math.random() * 1000);
    const order = {
      id: targetOrderId,
      orderNo: makeOrderNo(orders),
      tableId: table.id,
      tableNo: table.no,
      status: ORDER_STATUS.PENDING_PAY,
      totalAmount: totalAmount,
      remark: remark,
      createdAt: now,
      paidAt: null,
      cancelReason: '',
      timeline: [
        { status: ORDER_STATUS.PENDING_PAY, at: now, operator: '顾客', note: '提交订单' },
      ],
    };
    changes[storage.KEYS.ORDERS] = orders.concat([order]);
    changes[storage.KEYS.ORDER_ITEMS] = allItems.concat(newItems.map((item) =>
      Object.assign({}, item, { orderId: targetOrderId })
    ));
  }

  // 扣减库存
  const stockMap = {};
  resolved.forEach((item) => {
    stockMap[item.dishId] = (stockMap[item.dishId] || 0) + item.qty;
  });
  changes[storage.KEYS.DISHES] = dishes.map((dish) =>
    stockMap[dish.id] !== undefined
      ? Object.assign({}, dish, { stock: Math.max(0, dish.stock - stockMap[dish.id]) })
      : dish
  );
  changes[storage.KEYS.CART] = { tableId: cart.tableId, items: [], updatedAt: now };

  if (!storage.commit(changes)) return fail(ERROR_CODES.STORAGE_FAILED);
  logger.log('order_created', { orderId: targetOrderId, totalAmount: totalAmount, append: !!input.appendToOrderId });
  return getOrderDetail(targetOrderId);
}

function simulatePay(orderId) {
  if (!isNonEmptyString(orderId)) return fail(ERROR_CODES.INVALID_PARAM);
  const orders = (storage.getData(storage.KEYS.ORDERS) || []).slice();
  const order = orders.find((item) => item.id === orderId);
  if (!order) return fail(ERROR_CODES.INVALID_PARAM, '订单不存在');
  if (order.status !== ORDER_STATUS.PENDING_PAY) return fail(ERROR_CODES.INVALID_TRANSITION);

  const now = Date.now();
  const next = Object.assign({}, order, {
    status: ORDER_STATUS.PAID,
    paidAt: now,
    timeline: (order.timeline || []).concat([
      { status: ORDER_STATUS.PAID, at: now, operator: '顾客', note: '模拟支付完成（不产生扣款）' },
    ]),
  });
  const index = orders.findIndex((item) => item.id === orderId);
  orders[index] = next;
  if (!storage.write(storage.KEYS.ORDERS, orders)) return fail(ERROR_CODES.STORAGE_FAILED);

  logger.log('order_simulated_pay', { orderId: orderId });
  return getOrderDetail(orderId);
}

function updateOrderStatus(orderId, nextStatus, reason, operator) {
  const orders = (storage.getData(storage.KEYS.ORDERS) || []).slice();
  const order = orders.find((item) => item.id === orderId);
  if (!order) return fail(ERROR_CODES.INVALID_PARAM, '订单不存在');
  const allowed = ALLOWED_TRANSITIONS[order.status] || [];
  if (allowed.indexOf(nextStatus) < 0) return fail(ERROR_CODES.INVALID_TRANSITION);
  const cancelReason = nextStatus === ORDER_STATUS.CANCELLED ? normalizeNote(reason) : '';
  if (nextStatus === ORDER_STATUS.CANCELLED && !cancelReason) {
    return fail(ERROR_CODES.INVALID_PARAM, '取消订单请填写原因');
  }

  const now = Date.now();
  const timeline = (order.timeline || []).concat([
    {
      status: nextStatus,
      at: now,
      operator: isNonEmptyString(operator) ? operator : '商家',
      note: cancelReason || STATUS_LABEL[nextStatus],
    },
  ]);
  const next = Object.assign({}, order, {
    status: nextStatus,
    cancelReason: cancelReason,
    timeline: timeline,
  });
  const index = orders.findIndex((item) => item.id === orderId);
  orders[index] = next;
  if (!storage.write(storage.KEYS.ORDERS, orders)) return fail(ERROR_CODES.STORAGE_FAILED);

  logger.log('order_status_changed', { orderId: orderId, from: order.status, to: nextStatus });
  return getOrderDetail(orderId);
}

function callWaiter(orderId, type) {
  const orders = (storage.getData(storage.KEYS.ORDERS) || []).slice();
  const order = orders.find((item) => item.id === orderId);
  if (!order) return fail(ERROR_CODES.INVALID_PARAM, '订单不存在');
  const label = type === '催单' ? '顾客催单' : '呼叫服务员';
  const now = Date.now();
  order.timeline = (order.timeline || []).concat([
    { status: order.status, at: now, operator: '顾客', note: label + '（演示已记录）' },
  ]);
  if (!storage.write(storage.KEYS.ORDERS, orders)) return fail(ERROR_CODES.STORAGE_FAILED);
  logger.log('waiter_called', { orderId: orderId, type: label });
  return ok({ message: label + '（演示已记录）' });
}

module.exports = {
  createOrder,
  simulatePay,
  getOrderList,
  getOrderDetail,
  updateOrderStatus,
  callWaiter,
};
