const storage = require('../repositories/storage');
const { ok, fail } = require('../utils/result');
const { ERROR_CODES } = require('../config/constants');
const { isNonEmptyString } = require('../utils/validate');
const logger = require('../utils/logger');

function getTables() {
  const tables = storage.getData(storage.KEYS.TABLES);
  return ok(tables);
}

function getCurrentTableId() {
  const cart = storage.getData(storage.KEYS.CART);
  return cart && cart.tableId ? cart.tableId : null;
}

function getCurrentTable() {
  const tableId = getCurrentTableId();
  if (!tableId) return null;
  const tables = storage.getData(storage.KEYS.TABLES);
  return tables.find((item) => item.id === tableId) || null;
}

function selectTable(tableId) {
  if (!isNonEmptyString(tableId)) return fail(ERROR_CODES.TABLE_REQUIRED);
  const tables = storage.getData(storage.KEYS.TABLES);
  const target = tables.find((item) => item.id === tableId);
  if (!target) return fail(ERROR_CODES.TABLE_REQUIRED, '桌号不存在，请重新选择');

  const cart = storage.getData(storage.KEYS.CART);
  const now = Date.now();
  const changes = {};
  if (!cart || cart.tableId !== tableId) {
    changes[storage.KEYS.CART] = { tableId: tableId, items: [], updatedAt: now };
  }
  if (target.status !== 'dining') {
    changes[storage.KEYS.TABLES] = tables.map((item) =>
      item.id === tableId ? Object.assign({}, item, { status: 'dining' }) : item
    );
  }

  if (Object.keys(changes).length > 0 && !storage.commit(changes)) {
    return fail(ERROR_CODES.STORAGE_FAILED);
  }

  logger.log('table_selected', { tableId: tableId });
  return ok(target);
}

module.exports = { getTables, getCurrentTableId, getCurrentTable, selectTable };
