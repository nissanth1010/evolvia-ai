const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isValidUuid,
  requireUuid,
  requireDate,
  requireTime,
  timeToMinutes,
  requireNumberInRange,
  requireEnum
} = require('../utils/validation');

test('isValidUuid validates v4 UUIDs and rejects invalid strings', () => {
  assert.equal(isValidUuid('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(isValidUuid('not-a-uuid'), false);
  assert.throws(() => requireUuid('bad', 'Subject'), /valid UUID/);
});

test('requireDate validates YYYY-MM-DD format', () => {
  assert.equal(requireDate('2026-06-01', 'Exam date'), '2026-06-01');
  assert.throws(() => requireDate('01-06-2026', 'Exam date'), /YYYY-MM-DD/);
});

test('requireTime normalizes HH:MM and timeToMinutes converts accurately', () => {
  assert.equal(requireTime('09:30', 'Start time'), '09:30:00');
  assert.equal(timeToMinutes('09:30:00'), 570);
  assert.throws(() => requireTime('25:00', 'Start time'), /HH:MM/);
});

test('requireNumberInRange enforces bounds for marks', () => {
  assert.equal(requireNumberInRange(85.5, 'Obtained marks', 0, 100), 85.5);
  assert.throws(() => requireNumberInRange(105, 'Obtained marks', 0, 100), /between 0 and 100/);
});

test('requireEnum rejects unsupported values', () => {
  assert.equal(requireEnum('Tamil', 'Language', ['English', 'Tamil']), 'Tamil');
  assert.throws(() => requireEnum('French', 'Language', ['English', 'Tamil']), /must be one of/);
});
