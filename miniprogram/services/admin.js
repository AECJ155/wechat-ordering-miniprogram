const storage = require('../repositories/storage');
const { ok, fail } = require('../utils/result');
const { ERROR_CODES, ORDER_STATUS } = require('../config/constants');
const { isNonEmptyString, isNonNegativeInt, isValidQty } = require('../utils/validate');
const { fenToYuan } = require('../utils/format');
const logger = require('../utils/logger');

function getOverview() {
  const orders = storage.getData(storage.KEYS.ORDERS) || [];
  const tables = storage.getData(storage.KEYS.TABLES) || [];
  const dishes = storage.getData(storage.KEYS.DISHES) || [];
  return ok({
    pendingPay: orders.filter((o) => o.status === ORDER_STATUS.PENDING_PAY).length,
    pendingAccept: orders.filter((o) => o.status === ORDER_STATUS.PAID).length,
    cooking: orders.filter((o) => o.status === ORDER_STATUS.COOKING).length,
    served: orders.filter((o) => o.status === ORDER_STATUS.SERVED).length,
    totalOrders: orders.length,
    diningTables: tables.filter((t) => t.status === 'dining').length,
    soldOutDishes: dishes.filter((d) => d.soldOut).length,
    totalDishes: dishes.length,
  });
}

function upsertDish(payload) {
  const input = payload || {};
  if (!isNonEmptyString(input.name)) return fail(ERROR_CODES.INVALID_PARAM, '请填写菜品名称');
  if (!isNonNegativeInt(input.price) || input.price <= 0) {
    return fail(ERROR_CODES.INVALID_PARAM, '价格须为大于 0 的整数（分）');
  }
  const categories = storage.getData(storage.KEYS.CATEGORIES) || [];
  if (!categories.some((c) => c.id === input.categoryId)) {
    return fail(ERROR_CODES.INVALID_PARAM, '请选择有效分类');
  }
  const stock = input.stock === undefined ? 50 : input.stock;
  if (!isNonNegativeInt(stock)) return fail(ERROR_CODES.INVALID_PARAM, '库存须为非负整数');

  const dishes = (storage.getData(storage.KEYS.DISHES) || []).slice();
  const now = Date.now();
  const existingIndex = dishes.findIndex((d) => d.id === input.id);
  const dish = {
    id: input.id || 'd' + now,
    categoryId: input.categoryId,
    name: input.name.trim(),
    desc: (input.desc || '').trim().slice(0, 60),
    price: input.price,
    image: '',
    emoji: input.emoji || '🍽️',
    specs: Array.isArray(input.specs) ? input.specs : [],
    soldOut: !!input.soldOut,
    stock: stock,
    sort: existingIndex >= 0 ? dishes[existingIndex].sort : dishes.length + 1,
    priceText: fenToYuan(input.price),
  };
  if (existingIndex >= 0) dishes[existingIndex] = dish;
  else dishes.push(dish);

  if (!storage.write(storage.KEYS.DISHES, dishes)) return fail(ERROR_CODES.STORAGE_FAILED);
  logger.log('admin_upsert_dish', { dishId: dish.id });
  return ok(dish);
}

function toggleSoldOut(dishId) {
  const dishes = (storage.getData(storage.KEYS.DISHES) || []).slice();
  const index = dishes.findIndex((d) => d.id === dishId);
  if (index < 0) return fail(ERROR_CODES.INVALID_PARAM, '菜品不存在');
  const next = Object.assign({}, dishes[index], { soldOut: !dishes[index].soldOut });
  dishes[index] = next;
  if (!storage.write(storage.KEYS.DISHES, dishes)) return fail(ERROR_CODES.STORAGE_FAILED);
  logger.log('admin_toggle_soldout', { dishId: dishId, soldOut: next.soldOut });
  return ok(next);
}

function setStock(dishId, stock) {
  if (!isNonNegativeInt(stock)) return fail(ERROR_CODES.INVALID_PARAM, '库存须为非负整数');
  const dishes = (storage.getData(storage.KEYS.DISHES) || []).slice();
  const index = dishes.findIndex((d) => d.id === dishId);
  if (index < 0) return fail(ERROR_CODES.INVALID_PARAM, '菜品不存在');
  dishes[index] = Object.assign({}, dishes[index], { stock: stock });
  if (!storage.write(storage.KEYS.DISHES, dishes)) return fail(ERROR_CODES.STORAGE_FAILED);
  return ok(dishes[index]);
}

function upsertTable(payload) {
  const input = payload || {};
  if (!isNonEmptyString(input.no)) return fail(ERROR_CODES.INVALID_PARAM, '请填写桌号');
  if (!isNonEmptyString(input.area)) return fail(ERROR_CODES.INVALID_PARAM, '请填写区域');
  if (!isValidQty(input.seats)) return fail(ERROR_CODES.INVALID_PARAM, '座位数需在 1~99 之间');

  const tables = (storage.getData(storage.KEYS.TABLES) || []).slice();
  const index = tables.findIndex((t) => t.id === input.id);
  const table = {
    id: input.id || 'T' + Date.now(),
    no: input.no.trim(),
    area: input.area.trim(),
    seats: input.seats,
    status: input.status === 'dining' ? 'dining' : 'idle',
  };
  if (index >= 0) tables[index] = table;
  else tables.push(table);
  if (!storage.write(storage.KEYS.TABLES, tables)) return fail(ERROR_CODES.STORAGE_FAILED);
  logger.log('admin_upsert_table', { tableId: table.id });
  return ok(table);
}

function resetDemoData() {
  const okReset = storage.resetDemoData();
  if (!okReset) return fail(ERROR_CODES.STORAGE_FAILED);
  return ok({ message: '演示数据已恢复' });
}

module.exports = {
  getOverview,
  upsertDish,
  toggleSoldOut,
  setStock,
  upsertTable,
  resetDemoData,
};
