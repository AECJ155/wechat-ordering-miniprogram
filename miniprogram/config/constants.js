const ORDER_STATUS = {
  PENDING_PAY: 'pending_pay',
  PAID: 'paid',
  COOKING: 'cooking',
  SERVED: 'served',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

const STATUS_LABEL = {
  pending_pay: '待支付',
  paid: '已支付待接单',
  cooking: '制作中',
  served: '已出餐',
  completed: '已完成',
  cancelled: '已取消',
};

const STATUS_COLOR = {
  pending_pay: 'warn',
  paid: 'primary',
  cooking: 'primary',
  served: 'success',
  completed: 'muted',
  cancelled: 'danger',
};

const ALLOWED_TRANSITIONS = {
  pending_pay: ['paid', 'cancelled'],
  paid: ['cooking', 'cancelled'],
  cooking: ['served'],
  served: ['completed'],
  completed: [],
  cancelled: [],
};

const ERROR_CODES = {
  STORAGE_FAILED: 'E001',
  DISH_UNAVAILABLE: 'E002',
  INVALID_QTY: 'E003',
  INVALID_TRANSITION: 'E004',
  TABLE_REQUIRED: 'E005',
  INVALID_PARAM: 'E006',
  DATA_CORRUPTED: 'E007',
};

const ERROR_MESSAGES = {
  E001: '保存失败，请清理缓存后重试',
  E002: '该菜品暂不可点，请选择其他菜品',
  E003: '数量需在 1~99 之间',
  E004: '当前订单状态不支持此操作',
  E005: '请先选择桌号',
  E006: '请检查填写内容',
  E007: '演示数据异常，已恢复初始数据',
};

const MAX_QTY_PER_ITEM = 99;
const MAX_NOTE_LENGTH = 60;

module.exports = {
  ORDER_STATUS,
  STATUS_LABEL,
  STATUS_COLOR,
  ALLOWED_TRANSITIONS,
  ERROR_CODES,
  ERROR_MESSAGES,
  MAX_QTY_PER_ITEM,
  MAX_NOTE_LENGTH,
};
