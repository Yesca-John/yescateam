import Link from 'next/link';
import { CURRENT_CAMP, ORGANISATION } from '@/lib/camps/current';
import { InkImage } from './InkLogo';

const camp = CURRENT_CAMP;

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--line)] bg-[var(--paper-deep)]/70">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            <InkImage
              src="/images/logo.png"
              label=""
              className="size-10"
            />
            <div>
              <p className="font-semibold tracking-[0.12em] text-[var(--text-strong)]">
                YESCA TEAM
              </p>
              <p className="text-xs text-[var(--quiet)]">
                {ORGANISATION.fullName}
              </p>
            </div>
          </div>
          <p className="mt-5 max-w-sm text-sm leading-6 text-[var(--text)]">
            Building youth in Christ since {ORGANISATION.since}.
          </p>
          <div className="mt-5 flex gap-4 text-sm font-semibold">
            <a
              href={ORGANISATION.social.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--ink)] underline-offset-4 hover:underline"
            >
              Instagram
            </a>
            <a
              href={ORGANISATION.social.youtube}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--ink)] underline-offset-4 hover:underline"
            >
              YouTube
            </a>
          </div>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--quiet)]">
            Contact
          </h2>
          <ul className="mt-4 space-y-2 text-sm text-[var(--text)]">
            {camp.contact.phones.map((phone, index) => (
              <li key={phone}>
                <a
                  href={`tel:${phone}`}
                  className="hover:text-[var(--ink)] hover:underline"
                >
                  {camp.contact.phoneLabels[index]}
                </a>
              </li>
            ))}
            <li>
              <a
                href={`mailto:${camp.contact.email}`}
                className="break-all hover:text-[var(--ink)] hover:underline"
              >
                {camp.contact.email}
              </a>
            </li>
            <li className="leading-6">{camp.contact.address}</li>
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--quiet)]">
            Links
          </h2>
          <ul className="mt-4 space-y-2 text-sm text-[var(--text)]">
            {[
              ['/register', `Register for ${camp.id}`],
              ['/about', 'About'],
              ['/photo', 'Photos'],
              ['/contact', 'Contact'],
              ['/privacy-policy', 'Privacy policy'],
              ['/terms-and-conditions', 'Terms & conditions'],
            ].map(([href, label]) => (
              <li key={href}>
                <Link
                  href={href}
                  className="hover:text-[var(--ink)] hover:underline"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="border-t border-[var(--line)] px-5 py-6 text-center text-xs text-[var(--quiet)]">
        © {new Date().getFullYear()} {ORGANISATION.name}. All rights reserved.
      </p>
    </footer>
  );
}
