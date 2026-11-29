'use client';

import { useCampCountdown } from '@/hooks/useCampCountdown';

/** Large four-box countdown for its own section. */
export function BigCountdown() {
  const time = useCampCountdown();
  const units = [
    ['Days', time.days],
    ['Hours', time.hours],
    ['Minutes', time.minutes],
    ['Seconds', time.seconds],
  ] as const;
  return (
    <div
      role="timer"
      aria-label={`${time.days} days, ${time.hours} hours and ${time.minutes} minutes to go`}
      className="grid grid-cols-4 gap-2.5 sm:gap-4"
    >
      {units.map(([label, value]) => (
        <div
          key={label}
          aria-hidden
          className="card flex flex-col items-center px-1 py-5 sm:py-8"
        >
          <span
            suppressHydrationWarning
            className="font-display text-[clamp(2.1rem,9vw,4.5rem)] leading-none tabular-nums text-[var(--text-strong)]"
          >
            {String(value).padStart(2, '0')}
          </span>
          <span className="mt-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--quiet)] sm:text-xs sm:tracking-[0.18em]">
            {label}
          </span>
        </div>
      ))}
    </div>
  );
}
