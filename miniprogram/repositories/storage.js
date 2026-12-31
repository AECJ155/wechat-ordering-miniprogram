const KEYS = require('../config/storage-keys');
const { createSeedData } = require('../config/seed');
const events = require('../utils/events');
const logger = require('../utils/logger');

const ALL_KEYS = [
  KEYS.SETTINGS,
  KEYS.TABLES,
  KEYS.CATEGORIES,
  KEYS.DISHES,
  KEYS.CART,
  KEYS.ORDERS,
  KEYS.ORDER_ITEMS,
  KEYS.USERS,
];

function read(key) {
  try {
    const value = wx.getStorageSync(key);
    if (value === '' || value === undefined || value === null) return null;
    return value;
  } catch (err) {
    logger.warn('storage_read_failed', { key: key });
    return null;
  }
}

function write(key, value) {
  try {
    wx.setStorageSync(key, value);
    events.emit(events.EVENT_STORAGE_CHANGED, { keys: [key] });
    return true;
  } catch (err) {
    logger.warn('storage_write_failed', { key: key });
    return false;
  }
}

function commit(changes) {
  const keys = Object.keys(changes);
  const before = {};
  keys.forEach((key) => {
    before[key] = read(key);
  });

  try {
    keys.forEach((key) => {
      wx.setStorageSync(key, changes[key]);
    });
    events.emit(events.EVENT_STORAGE_CHANGED, { keys: keys });
    return true;
  } catch (err) {
    // 回滚到变更前快照，尽量避免半写入状态
    keys.forEach((key) => {
      try {
        if (before[key] === null) wx.removeStorageSync(key);
        else wx.setStorageSync(key, before[key]);
      } catch (rollbackErr) {
        logger.warn('storage_rollback_failed', { key: key });
      }
    });
    logger.warn('storage_commit_failed', { keys: keys });
    return false;
  }
}

let repairFlag = false;

function isHealthySnapshot() {
  const tables = read(KEYS.TABLES);
  const categories = read(KEYS.CATEGORIES);
  const dishes = read(KEYS.DISHES);
  const orders = read(KEYS.ORDERS);
  const cart = read(KEYS.CART);
  return (
    Array.isArray(tables) && tables.length > 0 &&
    Array.isArray(categories) && categories.length > 0 &&
    Array.isArray(dishes) && dishes.length > 0 &&
    Array.isArray(orders) &&
    !!cart && Array.isArray(cart.items)
  );
}

function ensureInitialized() {
  const settings = read(KEYS.SETTINGS);
  const versionMatch = !!settings && settings.version === KEYS.SCHEMA_VERSION;
  if (versionMatch && isHealthySnapshot()) {
    return true;
  }
  const seed = createSeedData();
  const okInit = commit(seed);
  if (versionMatch && okInit) repairFlag = true;
  logger.log(versionMatch ? 'storage_data_repaired' : 'storage_initialized', {
    version: KEYS.SCHEMA_VERSION,
    ok: okInit,
  });
  return okInit;
}

function resetDemoData() {
  const seed = createSeedData();
  const okReset = commit(seed);
  logger.log('storage_reset', { ok: okReset });
  return okReset;
}

function getData(key) {
  ensureInitialized();
  return read(key);
}

function isDataHealthy() {
  ensureInitialized();
  return isHealthySnapshot();
}

function consumeRepairFlag() {
  const flag = repairFlag;
  repairFlag = false;
  return flag;
}

module.exports = {
  KEYS,
  ALL_KEYS,
  read,
  write,
  commit,
  ensureInitialized,
  resetDemoData,
  getData,
  isDataHealthy,
  consumeRepairFlag,
};
