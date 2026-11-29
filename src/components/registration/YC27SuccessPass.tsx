'use client';

import { CalendarPlus, MessageCircle, Share2 } from 'lucide-react';
import { YC27_CAMP } from '@/lib/camps/yc27';
import { CAMP_LOOK } from '@/lib/camps/current';
import { campCalendarUrl, campShareUrl } from '@/lib/camps/links';
import { InkImage } from '@/components/site/InkLogo';

const CONFETTI = ['#e7b860', '#f5eee2', '#d9826a', '#c9a46a', '#f5eee2', '#e7b860'];

/**
 * The confirmed-registration "camp pass": a dark ticket in the style of the
 * theme film, with the attendee's name and member ID, a footprint trail and a
 * one-off burst of confetti. Purely presentational.
 */
export function YC27SuccessPass({
  fullName,
  memberId,
  registrationId,
  registrationType,
}: {
  fullName: string;
  memberId: string | null;
  registrationId: string | null;
  registrationType: 'normal' | 'faithbox';
}) {
  const firstName = fullName.trim().split(/\s+/)[0] || fullName;
  return (
    <div>
      <div className="success-pass relative isolate overflow-hidden rounded-[1.75rem] bg-[#141110] text-[#f5eee2] shadow-[0_40px_80px_-40px_rgb(20_15_10/0.7)]">
        {/* One-off confetti burst */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          {Array.from({ length: 28 }, (_, i) => (
            <span
              key={i}
              className="confetti"
              style={{
                left: `${(i * 37) % 100}%`,
                background: CONFETTI[i % CONFETTI.length],
                animationDelay: `${(i % 7) * 0.12}s`,
                animationDuration: `${2.4 + (i % 5) * 0.35}s`,
                rotate: `${(i * 47) % 360}deg`,
              }}
            />
          ))}
        </div>
        {/* Soft lamp-light glow, like the theme film */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_60%_at_50%_0%,#2b2622,transparent_70%)]"
        />

        <div className="p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            {CAMP_LOOK.logo ? (
              <InkImage
                src={CAMP_LOOK.logo}
                label="YESCA Youth Camp 2027"
                color="#f5eee2"
                className="aspect-[1576/998] w-28 sm:w-32"
              />
            ) : (
              <span className="font-display text-2xl">{YC27_CAMP.id}</span>
            )}
            <span className="pass-stamp rounded-full border border-[#c9a46a]/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#e7c98f]">
              Confirmed
            </span>
          </div>

          <h1 className="pass-rise mt-7 font-display text-[clamp(2.2rem,9vw,3.2rem)] leading-[1.02]">
            You’re in, {firstName}!
          </h1>
          <p className="pass-rise mt-3 text-[15px] leading-6 text-[#f5eee2]/75" style={{ animationDelay: '120ms' }}>
            Your place at {YC27_CAMP.title} is confirmed. We can’t wait to walk
            this with you.
          </p>
          <p
            lang="te"
            className="pass-rise font-telugu mt-5 text-2xl text-[#e7c98f]"
            style={{ animationDelay: '220ms' }}
          >
            {YC27_CAMP.themeTelugu}
          </p>
          <p className="pass-rise text-sm uppercase tracking-[0.24em] text-[#f5eee2]/70" style={{ animationDelay: '260ms' }}>
            {YC27_CAMP.theme}
          </p>
        </div>

        {/* Tear line with punched notches */}
        <div aria-hidden className="relative mx-6 border-t-2 border-dashed border-[#f5eee2]/20 sm:mx-8">
          <span className="absolute -left-[38px] -top-[13px] size-6 rounded-full bg-[var(--paper)] sm:-left-[46px]" />
          <span className="absolute -right-[38px] -top-[13px] size-6 rounded-full bg-[var(--paper)] sm:-right-[46px]" />
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-5 p-6 sm:p-8">
          <div className="col-span-2">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f5eee2]/55">
              Member ID
            </dt>
            <dd className="mt-1 font-display text-[clamp(2rem,8vw,2.6rem)] leading-none tracking-wide">
              {memberId || '—'}
            </dd>
          </div>
          <PassItem label="Registration" value={registrationId || '—'} />
          <PassItem
            label="Type"
            value={registrationType === 'faithbox' ? 'Faithbox' : 'Normal'}
          />
          <PassItem label="Dates" value={YC27_CAMP.shortDateLabel} />
          <PassItem label="Venue" value={`${YC27_CAMP.venue}, Kurnool`} />
        </dl>

        {/* Footprint trail */}
        <div aria-hidden className="flex items-center justify-between px-6 pb-6 opacity-70 sm:px-8">
          {Array.from({ length: 9 }, (_, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={i}
              src={i % 2 ? '/art/foot-right.png' : '/art/foot-left.png'}
              alt=""
              width={133}
              height={290}
              className="trail-step h-7 w-auto rotate-90 invert"
              style={{ animationDelay: `${i * 0.32}s`, translate: `0 ${i % 2 ? 6 : -6}px` }}
            />
          ))}
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <a
          href={campCalendarUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-dark justify-center"
        >
          <CalendarPlus aria-hidden className="size-4" />
          Add to calendar
        </a>
        <a
          href={campShareUrl('I’m going to ')}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-outline justify-center gap-2"
        >
          <Share2 aria-hidden className="size-4" />
          Invite friends
        </a>
      </div>
      <p className="mt-4 flex items-center justify-center gap-2 text-center text-sm text-[var(--quiet)]">
        <MessageCircle aria-hidden className="size-4 shrink-0 text-emerald-700" />
        A confirmation is on its way to your WhatsApp.
      </p>
    </div>
  );
}

function PassItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f5eee2]/55">
        {label}
      </dt>
      <dd className="mt-1 break-words text-[15px] font-medium">{value}</dd>
    </div>
  );
}
