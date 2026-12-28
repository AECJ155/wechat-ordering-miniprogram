function log(action, detail) {
  try {
    console.info(JSON.stringify({
      ts: Date.now(),
      level: 'info',
      action: action,
      detail: detail || {},
    }));
  } catch (err) {
    // 日志失败不影响主流程
  }
}

function warn(action, detail) {
  try {
    console.warn(JSON.stringify({
      ts: Date.now(),
      level: 'warn',
      action: action,
      detail: detail || {},
    }));
  } catch (err) {
    // 日志失败不影响主流程
  }
}

module.exports = { log, warn };
