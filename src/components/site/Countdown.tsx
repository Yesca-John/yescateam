'use client';

import { useCampCountdown } from '@/hooks/useCampCountdown';

/** Compact "45d 06h 12m 09s" countdown for the hero ticket strip. */
export function Countdown() {
  const time = useCampCountdown();
  const units = [
    ['d', time.days],
    ['h', time.hours],
    ['m', time.minutes],
    ['s', time.seconds],
  ] as const;
  return (
    <p
      role="timer"
      aria-label={`${time.days} days and ${time.hours} hours to go`}
      className="flex items-baseline gap-2.5 font-display"
    >
      {units.map(([short, value]) => (
        <span key={short} aria-hidden className="flex items-baseline">
          <span
            suppressHydrationWarning
            className="text-[1.9rem] leading-none tabular-nums"
          >
            {String(value).padStart(2, '0')}
          </span>
          <span className="ml-0.5 font-[family-name:var(--font-manrope)] text-xs font-semibold opacity-70">
            {short}
          </span>
        </span>
      ))}
    </p>
  );
}
