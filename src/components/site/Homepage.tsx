import Link from 'next/link';
import {
  ArrowRight,
  CalendarDays,
  Mail,
  MapPin,
  Phone,
  Users,
} from 'lucide-react';
import { formatRupees } from '@/lib/camps/yc27';
import {
  CAMP_LOOK,
  CURRENT_CAMP,
  ORGANISATION,
} from '@/lib/camps/current';
import type { CampPhoto } from '@/lib/home/photos';
import { PaintedLandscape } from './Watercolor';
import { CountdownSection } from './CountdownSection';
import { InkImage } from './InkLogo';
import { PhotoRow } from './PhotoRow';
import { SiteFooter } from './SiteFooter';
import { ThemeReveal } from './ThemeReveal';
import { ThemeFilm } from './ThemeFilm';
import { HERO_LANDSCAPE } from './washes';

const camp = CURRENT_CAMP;
const categories = camp.registration.categories;
const town = camp.location.split(',')[0];
const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${camp.venue}, ${camp.location}`)}`;

export function Homepage({
  checkoutOpen,
  photos,
}: {
  checkoutOpen: boolean;
  photos: CampPhoto[];
}) {
  return (
    <div className="site-paper">
      {/* =============================================================== HERO */}
      {/* Exactly one screen tall. The painting is pinned to the bottom edge of
          the viewport; its empty sky sits behind the text, and the bottom
          padding keeps the text clear of the painted scenery. */}
      <section
        aria-labelledby="hero-title"
        className="relative -mt-16 flex min-h-svh flex-col overflow-hidden pb-[24svh] pt-16 md:pb-[min(20vw,40svh)]"
      >
        {/* Phones: one centred column. Desktop: the camp logo on the left,
            the words and buttons on the right, both above the painting. */}
        <div className="relative z-10 mx-auto flex w-full max-w-3xl flex-col items-center px-5 pt-[clamp(1rem,4svh,3rem)] text-center sm:px-8 md:max-w-6xl md:flex-row md:items-center md:justify-center md:gap-12 md:pt-[clamp(1.5rem,7svh,5rem)] md:text-left lg:gap-16">
          <h1 id="hero-title" className="rise shrink-0">
            <span className="sr-only">
              YESCA {camp.title} — {ORGANISATION.fullName}
            </span>
            {CAMP_LOOK.logo ? (
              <InkImage
                src={CAMP_LOOK.logo}
                label=""
                color="var(--ink)"
                className="aspect-[1576/998] w-[min(64vw,30svh,320px)] md:w-[min(480px,35vw,56svh)]"
              />
            ) : (
              <span className="font-display text-6xl text-[var(--ink)]">
                {camp.title}
              </span>
            )}
          </h1>

          <div className="flex flex-col items-center md:items-start md:border-l md:border-[var(--line-strong)] md:py-2 md:pl-12 lg:pl-16">
            <p className="rise rise-1 mt-[clamp(0.75rem,2.4svh,1.5rem)] max-w-[22rem] text-[11px] font-semibold uppercase leading-5 tracking-[0.24em] text-[var(--quiet)] sm:max-w-none sm:text-xs md:mt-0 md:text-xs md:tracking-[0.2em] lg:whitespace-nowrap lg:text-[13px]">
              {ORGANISATION.fullName}
            </p>

            <p className="rise rise-2 mt-3 font-display text-[clamp(1.3rem,4.6vw,1.85rem)] leading-tight text-[var(--text-strong)] md:mt-5 md:text-[clamp(1.9rem,2.8vw,2.75rem)] md:leading-[1.12] lg:whitespace-nowrap">
              {ORGANISATION.tagline[0]}
              <span className="block text-[var(--ink)]">
                {ORGANISATION.tagline[1]}
              </span>
            </p>

            <div className="rise rise-3 mt-[clamp(1rem,3svh,1.75rem)] grid w-full max-w-sm grid-cols-2 gap-3 md:w-auto md:grid-cols-[auto_auto]">
              <Link href="/register" className="btn-dark justify-center md:min-h-[3.4rem] md:px-10 md:text-base">
                Register
              </Link>
              <Link href="/signin" className="btn-outline justify-center md:min-h-[3.4rem] md:px-10 md:text-base">
                Sign in
              </Link>
            </div>
            <p className="rise rise-4 mt-3 text-sm text-[var(--quiet)] md:mt-4 md:text-base">
              {camp.shortDateLabel} · {town}
            </p>
          </div>
        </div>

        {/* Pinned to the bottom of the screen and always full width; the
            height is capped instead of the width so it never leaves a gap. */}
        <div className="absolute inset-x-0 bottom-0 h-[40svh] min-h-[240px] md:h-[min(33.333vw,64svh)] md:min-h-0">
          <PaintedLandscape
            scene={HERO_LANDSCAPE}
            image={CAMP_LOOK.heroArt}
            className="absolute inset-0"
          />
        </div>
      </section>

      {/* ============================================================== ABOUT */}
      <section aria-labelledby="about-title" className="py-20 sm:py-28">
        <div className="mx-auto max-w-3xl px-5 text-center sm:px-8">
          <p className="eyebrow">About us</p>
          <h2 id="about-title" className="heading mt-3">
            Building youth in Christ since {ORGANISATION.since}
          </h2>
          <p className="mt-5 text-[17px] leading-8 text-[var(--text)]">
            {ORGANISATION.name} — {ORGANISATION.fullName} — is a youth ministry
            serving churches across {ORGANISATION.region}. Every January we
            gather young people for a camp of worship, Bible teaching,
            fellowship and play, to grow in the Word of God and in service.
          </p>
          <Link href="/about" className="link-quiet mt-5">
            Read more <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
        {photos.length > 0 && (
          <div className="mx-auto mt-12 max-w-7xl px-5 sm:px-8">
            <PhotoRow photos={photos} />
          </div>
        )}
      </section>

      {/* ========================================================== THE THEME */}
      {/* The title film is dark, so this section is a black band between the
          light ones. Wide cut on desktop, square cut on phones; each plays
          once in view and holds on the full title. */}
      <section
        aria-labelledby="theme-title"
        className="bg-black py-16 text-center text-white sm:py-24"
      >
        <div className="mx-auto max-w-6xl sm:px-8">
          <p className="eyebrow px-5 !text-[#c9a46a]">The {camp.id} theme</p>
          <h2 id="theme-title" className="sr-only">
            {camp.theme} — {camp.themeTelugu}
          </h2>
          {CAMP_LOOK.themeFilm ? (
            <div className="mt-2 sm:mt-4">
              <div className="mx-auto max-w-[560px] md:hidden">
                <ThemeFilm
                  src={CAMP_LOOK.themeFilm.square.src}
                  poster={CAMP_LOOK.themeFilm.square.poster}
                  holdAt={CAMP_LOOK.themeFilm.holdAt}
                  aspect="aspect-square"
                  label={`${camp.themeTelugu} — ${camp.theme}`}
                />
              </div>
              <div className="hidden md:block">
                <ThemeFilm
                  src={CAMP_LOOK.themeFilm.wide.src}
                  poster={CAMP_LOOK.themeFilm.wide.poster}
                  holdAt={CAMP_LOOK.themeFilm.holdAt}
                  label={`${camp.themeTelugu} — ${camp.theme}`}
                />
              </div>
            </div>
          ) : (
            <div className="mt-6">
              <ThemeReveal theme={camp.theme} themeTelugu={camp.themeTelugu} />
            </div>
          )}
        </div>
      </section>

      {/* ====================================================== REGISTRATION */}
      <section
        id="registration"
        aria-labelledby="registration-title"
        className="scroll-mt-20 py-20 sm:py-28"
      >
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">Registration</p>
            <h2 id="registration-title" className="heading mt-3">
              Register for {camp.id}
            </h2>
            <p className="mt-4 text-[17px] leading-7 text-[var(--text)]">
              Verify your phone, add your details and pay online.
              {checkoutOpen ? '' : ' Payments open soon.'}
            </p>
          </div>
          <div className="mt-10 grid gap-4 md:mt-12 md:grid-cols-3">
            <PlanCard
              title={categories.normal.title}
              telugu={categories.normal.titleTelugu}
              price={categories.normal.minimum}
              note="For every young person attending camp."
              href="/register"
              cta="Register"
              featured
            />
            <PlanCard
              title={categories.faithbox.title}
              telugu={categories.faithbox.titleTelugu}
              price={categories.faithbox.minimum}
              note="For Faithbox holders. Bring your Faithbox — it is collected at check-in."
              href="/register?type=faithbox"
              cta="Register with Faithbox"
            />
            <PlanCard
              title={categories.kids.title}
              telugu={categories.kids.titleTelugu}
              price={categories.kids.minimum}
              note="Children are registered at the venue on arrival."
            />
          </div>
          <p className="mt-8 text-center text-[15px] text-[var(--text)]">
            Already registered?{' '}
            <Link href="/signin" className="link-quiet">
              Sign in
            </Link>
          </p>
        </div>
      </section>

      {/* ========================================================== COUNTDOWN */}
      <CountdownSection />

      {/* ======================================================= CAMP DETAILS */}
      <section aria-labelledby="details-title" className="py-20 sm:py-28">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 sm:px-8 md:grid-cols-2 md:gap-14">
          {/* A painted scene; until the camp has its own, a crop of the hero art. */}
          <figure className="relative overflow-hidden rounded-[1.75rem] shadow-[0_30px_60px_-40px_rgb(60_40_25/0.6)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={CAMP_LOOK.detailsArt ?? CAMP_LOOK.heroArt}
              alt=""
              loading="lazy"
              className={`aspect-[4/3] w-full object-cover ${CAMP_LOOK.detailsArt ? '' : 'object-[86%_88%]'}`}
            />
            <div
              aria-hidden
              className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/55 to-transparent"
            />
            <figcaption className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-8">
              <span className="block text-xs font-semibold uppercase tracking-[0.2em] text-white/80">
                {camp.id} · {camp.shortDateLabel}
              </span>
              <span className="mt-1 block font-display text-[clamp(2rem,5vw,2.8rem)] leading-tight">
                See you in {town}
              </span>
            </figcaption>
          </figure>

          <div>
            <p className="eyebrow">Camp details</p>
            <h2 id="details-title" className="heading mt-3">
              Everything you need to know
            </h2>
            <dl className="mt-8 divide-y divide-[var(--line)] border-y border-[var(--line)]">
              <DetailRow
                icon={<CalendarDays className="size-5" />}
                label="Dates"
                value={camp.dateLabel}
                detail={camp.dayLabel}
              />
              <DetailRow
                icon={<MapPin className="size-5" />}
                label="Venue"
                value={camp.venue}
                detail={camp.location}
                action={
                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link-quiet text-sm"
                  >
                    Open in Maps <ArrowRight aria-hidden className="size-3.5" />
                  </a>
                }
              />
              <DetailRow
                icon={<Users className="size-5" />}
                label="Who can come"
                value={`Ages ${camp.registration.minimumAge}–${camp.registration.maximumAge}`}
                detail={`Kids register at the venue (${formatRupees(categories.kids.minimum)}).`}
              />
              <DetailRow
                icon={<Phone className="size-5" />}
                label="Contact"
                value={
                  <span className="flex flex-wrap gap-x-4">
                    {camp.contact.phones.map((phone, index) => (
                      <a key={phone} href={`tel:${phone}`} className="hover:underline">
                        {camp.contact.phoneLabels[index]}
                      </a>
                    ))}
                  </span>
                }
                detail={
                  <a
                    href={`mailto:${camp.contact.email}`}
                    className="inline-flex items-center gap-1.5 break-all hover:underline"
                  >
                    <Mail aria-hidden className="size-4 shrink-0" />
                    {camp.contact.email}
                  </a>
                }
              />
            </dl>
            <div className="mt-8">
              <Link href="/register" className="btn-dark">
                Register for {camp.id} <ArrowRight aria-hidden className="size-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}

/* ------------------------------------------------------------------ parts */

function DetailRow({
  icon,
  label,
  value,
  detail,
  action,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  detail: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex gap-4 py-5">
      <span
        aria-hidden
        className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--paper-deep)] text-[var(--ink)]"
      >
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="detail-label">{label}</dt>
        <dd className="mt-1 font-display text-xl leading-snug text-[var(--text-strong)]">
          {value}
        </dd>
        <dd className="mt-0.5 text-sm leading-6 text-[var(--quiet)]">{detail}</dd>
        {action && <dd className="mt-1">{action}</dd>}
      </div>
    </div>
  );
}

function PlanCard({
  title,
  telugu,
  price,
  note,
  href,
  cta,
  featured = false,
}: {
  title: string;
  telugu: string;
  price: number;
  note: string;
  href?: string;
  cta?: string;
  featured?: boolean;
}) {
  return (
    <article
      className={`card flex flex-col p-6 sm:p-7 ${featured ? 'ring-1 ring-[var(--text-strong)]/15' : ''}`}
    >
      <h3 className="text-[15px] font-semibold text-[var(--text-strong)]">
        {title}
      </h3>
      <p lang="te" className="font-telugu text-sm text-[var(--quiet)]">
        {telugu}
      </p>
      <p className="mt-5 flex items-baseline gap-2">
        {href && <span className="text-sm text-[var(--quiet)]">from</span>}
        <span className="font-display text-5xl text-[var(--text-strong)]">
          {formatRupees(price)}
        </span>
      </p>
      <p className="mt-3 flex-1 text-[15px] leading-6 text-[var(--text)]">
        {note}
      </p>
      {href && cta ? (
        <Link
          href={href}
          className={`mt-6 justify-center ${featured ? 'btn-dark' : 'btn-soft'}`}
        >
          {cta}
        </Link>
      ) : (
        <p className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--paper-deep)] text-sm font-medium text-[var(--quiet)]">
          Register at the venue
        </p>
      )}
    </article>
  );
}
