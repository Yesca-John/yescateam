'use client';

import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { CampPhoto } from '@/lib/home/photos';

/** A row of rounded photos you can swipe, with arrow buttons on desktop. */
export function PhotoRow({ photos }: { photos: CampPhoto[] }) {
  const row = useRef<HTMLUListElement>(null);
  const move = (direction: 1 | -1) => {
    const element = row.current;
    if (!element) return;
    element.scrollBy({
      left: direction * element.clientWidth * 0.8,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    });
  };
  return (
    <div>
      <ul
        ref={row}
        aria-label="Photos from past camps"
        className="photo-row flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-2"
      >
        {photos.map((photo) => (
          <li
            key={photo.src}
            className="w-[70%] shrink-0 snap-start sm:w-[42%] md:w-[30%] lg:w-[23%]"
          >
            {/* Sanity's CDN already serves sized, compressed images. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo.src}
              alt={photo.alt}
              loading="lazy"
              width={640}
              height={800}
              className="aspect-[4/5] w-full rounded-2xl object-cover"
            />
          </li>
        ))}
      </ul>
      <div className="mt-5 hidden justify-end gap-2 sm:flex">
        <button
          type="button"
          onClick={() => move(-1)}
          aria-label="Previous photos"
          className="inline-flex size-10 items-center justify-center rounded-full bg-[var(--paper-deep)] text-[var(--text-strong)] transition hover:bg-[var(--line)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
        >
          <ChevronLeft className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => move(1)}
          aria-label="Next photos"
          className="inline-flex size-10 items-center justify-center rounded-full bg-[var(--paper-deep)] text-[var(--text-strong)] transition hover:bg-[var(--line)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  );
}
