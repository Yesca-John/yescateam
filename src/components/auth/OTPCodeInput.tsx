'use client';

import { useEffect, type RefObject } from 'react';
import { Input } from '@/components/ui/input';
import { applyOTPInput, OTP_LENGTH } from '@/lib/auth/otp-input';

interface OTPCodeInputProps {
  value: string[];
  onChange: (value: string[]) => void;
  onComplete: (code: string) => void;
  inputRefs: RefObject<(HTMLInputElement | null)[]>;
  disabled?: boolean;
}

export function OTPCodeInput({
  value,
  onChange,
  onComplete,
  inputRefs,
  disabled,
}: OTPCodeInputProps) {
  useEffect(() => {
    if (!disabled) inputRefs.current[0]?.focus();
  }, [disabled, inputRefs]);

  function enter(index: number, text: string) {
    if (disabled) return;
    const next = applyOTPInput(value, index, text);
    if (!next) return;
    onChange(next.digits);
    inputRefs.current[next.focusIndex]?.focus();
    if (next.completeCode) onComplete(next.completeCode);
  }

  return (
    <div
      role="group"
      aria-label="One-time verification code"
      className="flex w-full justify-center gap-2 sm:gap-2.5"
    >
      {value.map((digit, index) => (
        <Input
          key={index}
          ref={(element) => {
            inputRefs.current[index] = element;
          }}
          type="text"
          inputMode="numeric"
          // Mobile Paste/autofill can arrive as input/change without a paste event.
          // Allow the whole code through, then distribute it into the six boxes.
          maxLength={OTP_LENGTH}
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          aria-label={`OTP digit ${index + 1}`}
          value={digit}
          onChange={(event) => enter(index, event.target.value)}
          onPaste={(event) => {
            event.preventDefault();
            const text = event.clipboardData.getData('text');
            if (text.replace(/\D/g, '')) enter(index, text);
          }}
          onFocus={(event) => event.currentTarget.select()}
          onKeyDown={(event) => {
            if (event.key === 'Backspace' && !digit && index > 0) {
              event.preventDefault();
              inputRefs.current[index - 1]?.focus();
            } else if (
              event.key === 'ArrowLeft' ||
              event.key === 'ArrowRight'
            ) {
              event.preventDefault();
              inputRefs.current[
                Math.max(
                  0,
                  Math.min(
                    OTP_LENGTH - 1,
                    index + (event.key === 'ArrowLeft' ? -1 : 1),
                  ),
                )
              ]?.focus();
            }
          }}
          className="h-14 w-0 min-w-0 max-w-[3.25rem] flex-1 rounded-xl border-[var(--line-strong)] bg-white px-0 text-center font-display text-2xl text-[var(--text-strong)] shadow-none caret-[var(--ink)] md:text-2xl focus-visible:border-[var(--text-strong)] focus-visible:ring-4 focus-visible:ring-black/5 disabled:opacity-60"
          disabled={disabled}
          autoFocus={index === 0}
        />
      ))}
    </div>
  );
}
