const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('../whatsapp/harness.cjs');
const { applyOTPInput } = loadTs('src/lib/auth/otp-input.ts');
const empty = () => ['', '', '', '', '', ''];

test('copied six-digit OTP fills every box from any focused box', () => {
  for (let index = 0; index < 6; index++) {
    const result = applyOTPInput(
      ['9', '8', '7', '6', '5', '4'],
      index,
      '012345',
    );
    assert.deepEqual(result.digits, ['0', '1', '2', '3', '4', '5']);
    assert.equal(result.completeCode, '012345');
    assert.equal(result.focusIndex, 5);
  }
});

test('mobile keyboard Paste and SMS autofill retain all six digits', () => {
  assert.equal(applyOTPInput(empty(), 0, '654321').completeCode, '654321');
  assert.equal(applyOTPInput(empty(), 0, '123 456\n').completeCode, '123456');
  assert.equal(applyOTPInput(empty(), 0, '123-456').completeCode, '123456');
});

test('partial paste preserves the prefix and clears stale trailing digits', () => {
  const result = applyOTPInput(['1', '2', '9', '9', '9', '9'], 2, '34');
  assert.deepEqual(result.digits, ['1', '2', '3', '4', '', '']);
  assert.equal(result.completeCode, null);
  assert.equal(result.focusIndex, 4);
});

test('typing, replacing and deleting individual digits preserve normal editing', () => {
  assert.deepEqual(applyOTPInput(empty(), 0, '1').digits, [
    '1',
    '',
    '',
    '',
    '',
    '',
  ]);
  assert.equal(
    applyOTPInput(['1', '2', '3', '', '5', '6'], 3, '4').completeCode,
    '123456',
  );
  assert.equal(
    applyOTPInput(['1', '2', '3', '4', '5', '6'], 2, '9').completeCode,
    '129456',
  );
  assert.deepEqual(
    applyOTPInput(['1', '2', '3', '4', '5', '6'], 2, '').digits,
    ['1', '2', '', '4', '5', '6'],
  );
  assert.equal(applyOTPInput(empty(), 0, 'no code'), null);
});
