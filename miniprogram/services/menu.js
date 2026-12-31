const storage = require('../repositories/storage');
const { ok, fail } = require('../utils/result');
const { ERROR_CODES } = require('../config/constants');
const { fenToYuan } = require('../utils/format');

function decorateDish(dish) {
  return Object.assign({}, dish, {
    priceText: fenToYuan(dish.price),
    hasSpecs: Array.isArray(dish.specs) && dish.specs.length > 0,
    soldOutText: dish.soldOut ? '已售罄' : '',
  });
}

function getMenu() {
  const categories = storage.getData(storage.KEYS.CATEGORIES);
  const dishes = storage.getData(storage.KEYS.DISHES);
  if (!Array.isArray(categories) || !Array.isArray(dishes)) {
    return fail(ERROR_CODES.DATA_CORRUPTED);
  }

  const sortedCategories = categories
    .slice()
    .filter((category) => category.enabled !== false)
    .sort((a, b) => a.sort - b.sort);
  const grouped = sortedCategories.map((category) => ({
    id: category.id,
    name: category.name,
    dishes: dishes
      .filter((dish) => dish.categoryId === category.id && dish.enabled !== false)
      .sort((a, b) => a.sort - b.sort)
      .map(decorateDish),
  }));

  return ok({ categories: grouped });
}

function getDishById(id) {
  const dishes = storage.getData(storage.KEYS.DISHES);
  const dish = dishes.find((item) => item.id === id);
  if (!dish || dish.enabled === false) return fail(ERROR_CODES.INVALID_PARAM, '菜品不存在');
  return ok(decorateDish(dish));
}

module.exports = { getMenu, getDishById, decorateDish };
