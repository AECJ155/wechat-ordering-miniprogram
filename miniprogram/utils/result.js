const { ERROR_MESSAGES } = require('../config/constants');

function ok(data) {
  return { ok: true, data };
}

function fail(code, message) {
  return {
    ok: false,
    error: {
      code: code || 'E006',
      message: message || ERROR_MESSAGES[code] || '操作失败，请稍后重试',
    },
  };
}

function messageOf(code) {
  return ERROR_MESSAGES[code] || '操作失败，请稍后重试';
}

module.exports = { ok, fail, messageOf };
