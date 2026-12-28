const listeners = {};

function on(event, handler) {
  if (!listeners[event]) listeners[event] = [];
  listeners[event].push(handler);
  return () => off(event, handler);
}

function off(event, handler) {
  const list = listeners[event];
  if (!list) return;
  listeners[event] = list.filter((item) => item !== handler);
}

function emit(event, payload) {
  const list = listeners[event] || [];
  list.slice().forEach((handler) => {
    try {
      handler(payload);
    } catch (err) {
      console.error('[event]', event, err);
    }
  });
}

module.exports = { on, off, emit, EVENT_STORAGE_CHANGED: 'storage:changed' };
