const storage = require('../repositories/storage');
const { ok, fail } = require('../utils/result');
const { ERROR_CODES, MAX_QTY_PER_ITEM } = require('../config/constants');
const { isValidQty, normalizeNote } = require('../utils/validate');
const { fenToYuan } = require('../utils/format');
const logger = require('../utils/logger');

function resolveUnitPrice(dish, specId) {
  if (!Array.isArray(dish.specs) || dish.specs.length === 0) return dish.price;
  const spec = dish.specs.find((item) => item.id === specId);
  if (!spec) return dish.price;
  return dish.price + (Number(spec.priceDelta) || 0);
}

function resolveSpecName(dish, specId) {
  if (!Array.isArray(dish.specs) || dish.specs.length === 0) return '';
  const spec = dish.specs.find((item) => item.id === specId);
  return spec ? spec.name : '';
}

function makeKey(dishId, specId, note) {
  return dishId + '|' + (specId || '') + '|' + note;
}

function buildCartView(cart) {
  const dishes = storage.getData(storage.KEYS.DISHES) || [];
  const items = (cart && Array.isArray(cart.items) ? cart.items : []).map((item) => {
    const dish = dishes.find((d) => d.id === item.dishId);
    const unitPrice = dish ? resolveUnitPrice(dish, item.specId) : item.unitPrice;
    const subtotal = unitPrice * item.qty;
    return Object.assign({}, item, {
      name: dish ? dish.name : item.name,
      emoji: dish ? dish.emoji : '🍽️',
      specName: dish ? resolveSpecName(dish, item.specId) : item.specName || '',
      soldOut: dish ? dish.soldOut : false,
      unitPrice: unitPrice,
      unitPriceText: fenToYuan(unitPrice),
      subtotal: subtotal,
      subtotalText: fenToYuan(subtotal),
    });
  });
  const totalQty = items.reduce((sum, item) => sum + item.qty, 0);
  const totalAmount = items.reduce((sum, item) => sum + item.subtotal, 0);
  return {
    tableId: cart ? cart.tableId : null,
    items: items,
    totalQty: totalQty,
    totalAmount: totalAmount,
    totalText: fenToYuan(totalAmount),
  };
}

function getCart() {
  const cart = storage.getData(storage.KEYS.CART);
  if (!cart || !cart.tableId) return fail(ERROR_CODES.TABLE_REQUIRED);
  return ok(buildCartView(cart));
}

function addToCart(payload) {
  const input = payload || {};
  const cart = storage.getData(storage.KEYS.CART);
  if (!cart || !cart.tableId) return fail(ERROR_CODES.TABLE_REQUIRED);
  if (!isValidQty(input.qty)) return fail(ERROR_CODES.INVALID_QTY);

  const dishes = storage.getData(storage.KEYS.DISHES) || [];
  const dish = dishes.find((item) => item.id === input.dishId);
  if (!dish || dish.enabled === false) return fail(ERROR_CODES.INVALID_PARAM, '菜品已下架，请重新选择');
  if (dish.soldOut || dish.stock <= 0) return fail(ERROR_CODES.DISH_UNAVAILABLE);

  const note = normalizeNote(input.note);
  const specId = Array.isArray(dish.specs) && dish.specs.length > 0 ? (input.specId || dish.specs[0].id) : '';
  const unitPrice = resolveUnitPrice(dish, specId);
  const key = makeKey(dish.id, specId, note);

  const items = cart.items.slice();
  const existing = items.find((item) => item.key === key);
  const currentDishQty = items
    .filter((item) => item.dishId === dish.id)
    .reduce((sum, item) => sum + item.qty, 0);

  if (currentDishQty + input.qty > dish.stock) {
    return fail(ERROR_CODES.DISH_UNAVAILABLE, '库存不足，请减少数量');
  }
  if (existing) {
    const nextQty = existing.qty + input.qty;
    if (!isValidQty(nextQty)) return fail(ERROR_CODES.INVALID_QTY);
    existing.qty = nextQty;
    existing.unitPrice = unitPrice;
  } else {
    items.push({
      key: key,
      dishId: dish.id,
      specId: specId,
      name: dish.name,
      emoji: dish.emoji,
      note: note,
      qty: input.qty,
      unitPrice: unitPrice,
      updatedAt: Date.now(),
    });
  }

  const totalQty = items.reduce((sum, item) => sum + item.qty, 0);
  if (totalQty > MAX_QTY_PER_ITEM * 10) return fail(ERROR_CODES.INVALID_QTY, '购物车菜品数量过多');

  const nextCart = { tableId: cart.tableId, items: items, updatedAt: Date.now() };
  if (!storage.write(storage.KEYS.CART, nextCart)) return fail(ERROR_CODES.STORAGE_FAILED);

  logger.log('cart_add', { dishId: dish.id, qty: input.qty, tableId: cart.tableId });
  return ok(buildCartView(nextCart));
}

function updateCartItem(key, qty) {
  const cart = storage.getData(storage.KEYS.CART);
  if (!cart || !cart.tableId) return fail(ERROR_CODES.TABLE_REQUIRED);
  if (qty !== 0 && !isValidQty(qty)) return fail(ERROR_CODES.INVALID_QTY);

  const items = cart.items.slice();
  const index = items.findIndex((item) => item.key === key);
  if (index < 0) return fail(ERROR_CODES.INVALID_PARAM, '该菜品已不在购物车');

  if (qty === 0) {
    items.splice(index, 1);
  } else {
    const dish = (storage.getData(storage.KEYS.DISHES) || []).find((d) => d.id === items[index].dishId);
    const otherDishQty = items
      .filter((item) => item.dishId === items[index].dishId && item.key !== key)
      .reduce((sum, item) => sum + item.qty, 0);
    if (dish && otherDishQty + qty > dish.stock) {
      return fail(ERROR_CODES.DISH_UNAVAILABLE, '库存不足，请减少数量');
    }
    items[index] = Object.assign({}, items[index], { qty: qty });
  }

  const nextCart = { tableId: cart.tableId, items: items, updatedAt: Date.now() };
  if (!storage.write(storage.KEYS.CART, nextCart)) return fail(ERROR_CODES.STORAGE_FAILED);
  logger.log('cart_update', { key: key, qty: qty });
  return ok(buildCartView(nextCart));
}

function clearCart() {
  const cart = storage.getData(storage.KEYS.CART);
  if (!cart || !cart.tableId) return fail(ERROR_CODES.TABLE_REQUIRED);
  const nextCart = { tableId: cart.tableId, items: [], updatedAt: Date.now() };
  if (!storage.write(storage.KEYS.CART, nextCart)) return fail(ERROR_CODES.STORAGE_FAILED);
  logger.log('cart_clear', { tableId: cart.tableId });
  return ok(buildCartView(nextCart));
}

module.exports = {
  getCart,
  addToCart,
  updateCartItem,
  clearCart,
  buildCartView,
  makeKey,
};
