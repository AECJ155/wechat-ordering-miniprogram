const { MAX_QTY_PER_ITEM, MAX_NOTE_LENGTH } = require('../config/constants');

function isPositiveInt(value) {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function isNonNegativeInt(value) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isValidQty(qty) {
  return isPositiveInt(qty) && qty <= MAX_QTY_PER_ITEM;
}

function normalizeNote(note) {
  if (typeof note !== 'string') return '';
  return note.trim().slice(0, MAX_NOTE_LENGTH);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

module.exports = {
  isPositiveInt,
  isNonNegativeInt,
  isValidQty,
  normalizeNote,
  isNonEmptyString,
};
