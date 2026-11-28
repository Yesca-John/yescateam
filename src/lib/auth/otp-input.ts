export const OTP_LENGTH = 6;

// Supports clipboard paste, mobile keyboard Paste and one-time-code autofill.
// A complete copied code replaces the entire value, whichever box is focused.
export function applyOTPInput(
  current: readonly string[],
  index: number,
  value: string,
) {
  const incoming = value.replace(/\D/g, '').slice(0, OTP_LENGTH);
  if (value && !incoming) return null;
  const start = incoming.length === OTP_LENGTH ? 0 : index;
  const digits = Array.from({ length: OTP_LENGTH }, (_, i) => current[i] || '');
  if (!incoming) digits[start] = '';
  else {
    if (incoming.length > 1) digits.fill('', start);
    for (
      let offset = 0;
      offset < incoming.length && start + offset < OTP_LENGTH;
      offset++
    )
      digits[start + offset] = incoming[offset];
  }
  return {
    digits,
    focusIndex: Math.min(start + incoming.length, OTP_LENGTH - 1),
    completeCode: digits.every((digit) => /^\d$/.test(digit))
      ? digits.join('')
      : null,
  };
}
