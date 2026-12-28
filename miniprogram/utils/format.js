function fenToYuan(fen) {
  const value = Number(fen) || 0;
  return (value / 100).toFixed(2);
}

function pad2(num) {
  return num < 10 ? '0' + num : '' + num;
}

function formatTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

function formatDateTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return (
    d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
    ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes())
  );
}

module.exports = { fenToYuan, formatTime, formatDateTime };
