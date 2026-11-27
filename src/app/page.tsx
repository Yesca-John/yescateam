import type { Metadata } from 'next';
import Image from 'next/image';
import { YC27_CAMP } from '@/lib/camps/yc27';

export const metadata: Metadata = {
  title: 'YC27 is coming soon | YESCA Team',
  description: `We’re preparing for Youth Camp 2027. ${YC27_CAMP.dateLabel}, ${YC27_CAMP.venue}, Kurnool. ${YC27_CAMP.theme}`,
  alternates: { canonical: 'https://www.yescateam.com' },
};

export default function ComingSoonPage() {
  return (
    <main className="relative flex min-h-svh flex-col overflow-hidden bg-[#891e24] text-[#fff7ed]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_85%_100%,#df7540_0%,transparent_65%)]"
      />
      <header className="relative mx-auto flex w-full max-w-6xl items-center gap-3 px-6 py-8 sm:px-10">
        <Image
          src="/images/logo.png"
          alt="YESCA Team logo"
          width={52}
          height={52}
          priority
          className="size-12 object-contain"
        />
        <div>
          <p className="text-lg font-bold tracking-[0.12em]">YESCA TEAM</p>
          <p className="mt-1 text-xs text-[#ffe1c9]">
            Building youth in Christ since 1994
          </p>
        </div>
      </header>
      <div className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-12 sm:px-10 sm:py-16">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[#ffdc97]">
          Youth Camp 2027
        </p>
        <h1 className="mt-6 max-w-4xl text-6xl font-bold leading-[0.98] tracking-tight sm:text-8xl lg:text-9xl">
          YC27 is
          <br />
          coming soon.
        </h1>
        <div className="mt-8 border-l-2 border-[#ffdc97] pl-5 sm:mt-10">
          <p className="text-2xl font-semibold sm:text-3xl">
            {YC27_CAMP.theme}
          </p>
          <p
            lang="te"
            className="mt-3 text-xl leading-relaxed text-[#ffe1c9] sm:text-2xl"
          >
            {YC27_CAMP.themeTelugu}
          </p>
        </div>
        <p className="mt-8 max-w-md text-base leading-7 text-[#ffe1c9]">
          We’re getting ready for our next camp. Our updated website and
          registration details will be here soon.
        </p>
        <div className="mt-10 flex flex-col gap-4 text-sm sm:flex-row sm:gap-10">
          <p>
            <span className="mb-1 block text-xs uppercase tracking-widest text-[#ffdc97]">
              Save the dates
            </span>
            <span className="text-lg font-semibold">{YC27_CAMP.dateLabel}</span>
          </p>
          <p>
            <span className="mb-1 block text-xs uppercase tracking-widest text-[#ffdc97]">
              See you in
            </span>
            <span className="text-lg font-semibold">
              Kurnool, Andhra Pradesh
            </span>
          </p>
        </div>
      </div>
      <footer className="relative mx-auto flex w-full max-w-6xl flex-col gap-3 border-t border-white/20 px-6 py-6 text-sm text-[#ffe1c9] sm:flex-row sm:items-center sm:justify-between sm:px-10">
        <p>Stay connected with YESCA.</p>
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          <a
            className="rounded underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
            href={`tel:${YC27_CAMP.contact.phones[0]}`}
          >
            {YC27_CAMP.contact.phoneLabels[0]}
          </a>
          <a
            className="rounded underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
            href={`mailto:${YC27_CAMP.contact.email}`}
          >
            {YC27_CAMP.contact.email}
          </a>
        </div>
      </footer>
    </main>
  );
}
