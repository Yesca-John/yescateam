'use client';

import { CalendarPlus, Share2 } from 'lucide-react';
import { useCampCountdown } from '@/hooks/useCampCountdown';
import { CURRENT_CAMP } from '@/lib/camps/current';

const camp = CURRENT_CAMP;
const town = camp.location.split(',')[0];

// All-day event: end date is exclusive in Google Calendar.
const ymd = (iso: string, addDays = 0) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + addDays);
  return d.toISOString().slice(0, 10).replace(/-/g, '');
};
const calendarUrl = `https://calendar.google.com/calendar/render?${new URLSearchParams({
  action: 'TEMPLATE',
  text: `YESCA ${camp.title} – ${camp.theme}`,
  dates: `${ymd(camp.startDate)}/${ymd(camp.endDate, 1)}`,
  location: `${camp.venue}, ${camp.location}`,
  details: `Register at https://www.yescateam.com/register`,
})}`;
const shareUrl = `https://wa.me/?text=${encodeURIComponent(
  `YESCA ${camp.title} – ${camp.theme}\n${camp.dateLabel} · ${camp.venue}, ${town}\nRegister: https://www.yescateam.com/register`,
)}`;

/** A digit pair that rolls up whenever its value changes. */
function Roll({ value }: { value: number }) {
  const text = String(value).padStart(2, '0');
  return (
    <span className="relative inline-block overflow-hidden align-bottom">
      <span
        key={text}
        suppressHydrationWarning
        className="roll-in inline-block tabular-nums"
      >
        {text}
      </span>
    </span>
  );
}

/**
 * A trail of footprints (the outlines from the theme film) that walks across
 * the section, one step after another, on a loop.
 */
function FootprintTrail() {
  const steps = 12;
  return (
    <div
      aria-hidden
      className="mx-auto flex max-w-6xl items-center justify-between px-5 sm:px-8"
    >
      {Array.from({ length: steps }, (_, i) => {
        const left = i % 2 === 0;
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={i}
            src={left ? '/art/foot-left.png' : '/art/foot-right.png'}
            alt=""
            width={133}
            height={290}
            className={`trail-step h-9 w-auto rotate-90 sm:h-12 ${i >= 8 ? 'hidden sm:block' : ''}`}
            style={{
              animationDelay: `${i * 0.32}s`,
              translate: `0 ${left ? -10 : 10}px`,
            }}
          />
        );
      })}
    </div>
  );
}

export function CountdownSection() {
  const time = useCampCountdown();
  return (
    <section
      aria-labelledby="countdown-title"
      className="countdown-sunrise relative isolate overflow-hidden py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid items-center gap-10 md:grid-cols-[1.1fr_1fr] md:gap-14">
          {/* Days: the big number */}
          <div className="text-center md:text-left">
            <p className="eyebrow">Every step brings us closer</p>
            <h2 id="countdown-title" className="sr-only">
              {time.days} days until {camp.id}
            </h2>
            <p
              aria-hidden
              className="mt-2 font-display leading-[0.85] tracking-[-0.04em] text-[var(--ink)]"
            >
              <span
                suppressHydrationWarning
                className="text-[clamp(7rem,30vw,13rem)] tabular-nums"
              >
                {time.days}
              </span>
            </p>
            <p className="font-display text-[clamp(1.6rem,5vw,2.4rem)] text-[var(--text-strong)]">
              days to {camp.id}
            </p>
            <p className="mt-2 text-[15px] text-[var(--quiet)]">
              {camp.dateLabel} · {camp.venue}, {town}
            </p>
          </div>

          {/* Hours, minutes, seconds + actions */}
          <div>
            <div
              role="timer"
              aria-label={`${time.hours} hours, ${time.minutes} minutes and ${time.seconds} seconds`}
              className="grid grid-cols-3 gap-3"
            >
              {(
                [
                  ['Hours', time.hours],
                  ['Minutes', time.minutes],
                  ['Seconds', time.seconds],
                ] as const
              ).map(([label, value]) => (
                <div
                  key={label}
                  aria-hidden
                  className="rounded-2xl bg-white/80 px-2 py-5 text-center shadow-[0_1px_2px_rgb(0_0_0/0.05),0_0_0_1px_rgb(0_0_0/0.05)] backdrop-blur-sm"
                >
                  <span className="block font-display text-[clamp(2.4rem,9vw,3.6rem)] leading-none text-[var(--text-strong)]">
                    <Roll value={value} />
                  </span>
                  <span className="mt-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--quiet)]">
                    {label}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <a
                href={calendarUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-dark justify-center"
              >
                <CalendarPlus aria-hidden className="size-4" />
                Add to calendar
              </a>
              <a
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-outline justify-center gap-2"
              >
                <Share2 aria-hidden className="size-4" />
                Invite a friend
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-14 sm:mt-16">
        <FootprintTrail />
      </div>
    </section>
  );
}
