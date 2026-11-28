const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

function createValidationError(message) {
  const err = new Error(message);
  err.statusCode = 400;
  err.code = 'VALIDATION_ERROR';
  return err;
}

function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

function requireUuid(value, fieldName) {
  if (!isValidUuid(value)) {
    throw createValidationError(`${fieldName} must be a valid UUID.`);
  }
  return value.trim();
}

function requireNonEmptyString(value, fieldName, { min = 1, max = 500 } = {}) {
  if (typeof value !== 'string') {
    throw createValidationError(`${fieldName} is required.`);
  }
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    throw createValidationError(`${fieldName} must be between ${min} and ${max} characters.`);
  }
  return trimmed;
}

function optionalString(value, { max = 2000 } = {}) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw createValidationError('Invalid text field.');
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > max) {
    throw createValidationError(`Text exceeds maximum length of ${max} characters.`);
  }
  return trimmed;
}

function requireDate(value, fieldName) {
  if (typeof value !== 'string' || !DATE_REGEX.test(value.trim())) {
    throw createValidationError(`${fieldName} must be in YYYY-MM-DD format.`);
  }
  const parsed = new Date(`${value.trim()}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw createValidationError(`${fieldName} is not a valid calendar date.`);
  }
  return value.trim();
}

function requireTime(value, fieldName) {
  if (typeof value !== 'string' || !TIME_REGEX.test(value.trim())) {
    throw createValidationError(`${fieldName} must be in HH:MM format.`);
  }
  const normalized = value.trim().slice(0, 5);
  return `${normalized}:00`;
}

function timeToMinutes(timeStr) {
  const [hh, mm] = timeStr.split(':').map(Number);
  return hh * 60 + mm;
}

function requireIntInRange(value, fieldName, min, max) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < min || num > max) {
    throw createValidationError(`${fieldName} must be an integer between ${min} and ${max}.`);
  }
  return num;
}

function requireNumberInRange(value, fieldName, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) {
    throw createValidationError(`${fieldName} must be a number between ${min} and ${max}.`);
  }
  return num;
}

function requireEnum(value, fieldName, allowedValues) {
  if (!allowedValues.includes(value)) {
    throw createValidationError(`${fieldName} must be one of: ${allowedValues.join(', ')}.`);
  }
  return value;
}

module.exports = {
  createValidationError,
  isValidUuid,
  requireUuid,
  requireNonEmptyString,
  optionalString,
  requireDate,
  requireTime,
  timeToMinutes,
  requireIntInRange,
  requireNumberInRange,
  requireEnum
};
