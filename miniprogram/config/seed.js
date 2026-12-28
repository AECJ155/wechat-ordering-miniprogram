const KEYS = require('./storage-keys');
const { VERSION } = require('./version');

function createSeedData() {
  const now = Date.now();

  const tables = [
    { id: 'T01', no: 'A01', area: '大厅', seats: 4, status: 'idle' },
    { id: 'T02', no: 'A02', area: '大厅', seats: 4, status: 'idle' },
    { id: 'T03', no: 'A03', area: '大厅', seats: 4, status: 'idle' },
    { id: 'T04', no: 'A04', area: '大厅', seats: 6, status: 'idle' },
    { id: 'T05', no: 'B01', area: '靠窗', seats: 2, status: 'idle' },
    { id: 'T06', no: 'B02', area: '靠窗', seats: 2, status: 'idle' },
    { id: 'T07', no: 'C01', area: '包间', seats: 8, status: 'idle' },
    { id: 'T08', no: 'C02', area: '包间', seats: 10, status: 'idle' },
  ];

  const categories = [
    { id: 'c1', name: '招牌热菜', sort: 1 },
    { id: 'c2', name: '清淡素菜', sort: 2 },
    { id: 'c3', name: '汤羹', sort: 3 },
    { id: 'c4', name: '主食', sort: 4 },
    { id: 'c5', name: '饮品', sort: 5 },
  ];

  const portionSpecs = [
    { id: 'small', name: '小份', priceDelta: 0 },
    { id: 'large', name: '大份', priceDelta: 1200 },
  ];

  const drinkSpecs = [
    { id: 'normal', name: '常温', priceDelta: 0 },
    { id: 'ice', name: '加冰', priceDelta: 0 },
  ];

  const dishes = [
    { id: 'd01', categoryId: 'c1', name: '宫保鸡丁', desc: '花生米香脆，鸡丁滑嫩', price: 3800, image: '', emoji: '🍗', specs: portionSpecs, soldOut: false, stock: 30, sort: 1 },
    { id: 'd02', categoryId: 'c1', name: '红烧肉', desc: '肥而不腻，入口即化', price: 4800, image: '', emoji: '🥩', specs: portionSpecs, soldOut: false, stock: 20, sort: 2 },
    { id: 'd03', categoryId: 'c1', name: '水煮鱼', desc: '麻辣鲜香，现杀活鱼', price: 6800, image: '', emoji: '🐟', specs: portionSpecs, soldOut: false, stock: 12, sort: 3 },
    { id: 'd04', categoryId: 'c1', name: '麻婆豆腐', desc: '嫩滑入味，下饭首选', price: 2600, image: '', emoji: '🌶️', specs: [], soldOut: false, stock: 40, sort: 4 },
    { id: 'd05', categoryId: 'c2', name: '清炒时蔬', desc: '当季鲜蔬，清脆爽口', price: 1800, image: '', emoji: '🥬', specs: [], soldOut: false, stock: 50, sort: 1 },
    { id: 'd06', categoryId: 'c2', name: '蒜蓉西兰花', desc: '蒜香浓郁，营养均衡', price: 2200, image: '', emoji: '🥦', specs: [], soldOut: false, stock: 40, sort: 2 },
    { id: 'd07', categoryId: 'c2', name: '凉拌黄瓜', desc: '开胃爽口，清爽解腻', price: 1200, image: '', emoji: '🥒', specs: [], soldOut: false, stock: 60, sort: 3 },
    { id: 'd08', categoryId: 'c2', name: '番茄炒蛋', desc: '酸甜适中，家常经典', price: 2000, image: '', emoji: '🍅', specs: [], soldOut: false, stock: 45, sort: 4 },
    { id: 'd09', categoryId: 'c3', name: '番茄蛋汤', desc: '鲜香暖胃', price: 1400, image: '', emoji: '🥣', specs: [], soldOut: false, stock: 50, sort: 1 },
    { id: 'd10', categoryId: 'c3', name: '紫菜蛋花汤', desc: '清淡鲜美', price: 1200, image: '', emoji: '🍲', specs: [], soldOut: false, stock: 50, sort: 2 },
    { id: 'd11', categoryId: 'c3', name: '菌菇老鸡汤', desc: '慢炖三小时，汤色醇厚', price: 4200, image: '', emoji: '🍄', specs: [], soldOut: false, stock: 15, sort: 3 },
    { id: 'd12', categoryId: 'c3', name: '冬瓜排骨汤', desc: '清润解暑', price: 3200, image: '', emoji: '🥣', specs: [], soldOut: false, stock: 20, sort: 4 },
    { id: 'd13', categoryId: 'c4', name: '米饭', desc: '东北五常大米', price: 300, image: '', emoji: '🍚', specs: [], soldOut: false, stock: 200, sort: 1 },
    { id: 'd14', categoryId: 'c4', name: '扬州炒饭', desc: '粒粒分明，配料丰富', price: 2200, image: '', emoji: '🍛', specs: [], soldOut: false, stock: 40, sort: 2 },
    { id: 'd15', categoryId: 'c4', name: '葱油拌面', desc: '葱香扑鼻，劲道爽滑', price: 1800, image: '', emoji: '🍜', specs: [], soldOut: false, stock: 40, sort: 3 },
    { id: 'd16', categoryId: 'c4', name: '手工水饺', desc: '现包现煮，皮薄馅足', price: 2400, image: '', emoji: '🥟', specs: portionSpecs, soldOut: false, stock: 30, sort: 4 },
    { id: 'd17', categoryId: 'c5', name: '柠檬茶', desc: '现切柠檬，清爽解腻', price: 1600, image: '', emoji: '🍋', specs: drinkSpecs, soldOut: false, stock: 60, sort: 1 },
    { id: 'd18', categoryId: 'c5', name: '酸梅汤', desc: '古法熬制，酸甜开胃', price: 1400, image: '', emoji: '🥤', specs: drinkSpecs, soldOut: false, stock: 60, sort: 2 },
    { id: 'd19', categoryId: 'c5', name: '鲜磨豆浆', desc: '无添加，醇香顺滑', price: 1000, image: '', emoji: '🥛', specs: [], soldOut: false, stock: 60, sort: 3 },
    { id: 'd20', categoryId: 'c5', name: '冰镇可乐', desc: '冰爽畅快', price: 800, image: '', emoji: '🧊', specs: [], soldOut: false, stock: 80, sort: 4 },
  ];

  const users = [
    { id: 'u01', nickname: '顾客演示', role: 'customer' },
    { id: 'u02', nickname: '商家演示', role: 'staff' },
  ];

  return {
    [KEYS.SETTINGS]: {
      version: KEYS.SCHEMA_VERSION,
      appVersion: VERSION,
      shopName: '鹏城小馆',
      initializedAt: now,
      demoMode: true,
    },
    [KEYS.TABLES]: tables,
    [KEYS.CATEGORIES]: categories,
    [KEYS.DISHES]: dishes,
    [KEYS.CART]: { tableId: null, items: [], updatedAt: now },
    [KEYS.ORDERS]: [],
    [KEYS.ORDER_ITEMS]: [],
    [KEYS.USERS]: users,
  };
}

module.exports = { createSeedData };
