'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Plays the theme title film once when it scrolls into view, then holds on
 * the finished lockup (before the film's own fade-out). With reduced motion,
 * or before it plays, the finished frame is shown as a still.
 */
export function ThemeFilm({
  src,
  poster,
  holdAt,
  label,
  aspect = 'aspect-video',
}: {
  aspect?: string;
  src: string;
  poster: string;
  /** Seconds into the film where the full title is on screen. */
  holdAt: number;
  label: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [mode, setMode] = useState<'still' | 'film'>('still');

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const hold = () => {
      if (element.currentTime >= holdAt) {
        element.pause();
        element.currentTime = holdAt;
      }
    };
    element.addEventListener('timeupdate', hold);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        setMode('film');
        element.currentTime = 0;
        element.play().catch(() => setMode('still'));
      },
      { threshold: 0.6 },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      element.removeEventListener('timeupdate', hold);
    };
  }, [holdAt]);

  return (
    <div
      className={`relative w-full overflow-hidden ${aspect}`}
      // Feather the film's edges into the black section so no box shows.
      style={{
        maskImage:
          'radial-gradient(ellipse 72% 70% at 50% 50%, #000 62%, transparent 100%)',
        WebkitMaskImage:
          'radial-gradient(ellipse 72% 70% at 50% 50%, #000 62%, transparent 100%)',
      }}
    >
      <video
        ref={video}
        src={src}
        muted
        playsInline
        preload="metadata"
        aria-label={label}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${mode === 'film' ? 'opacity-100' : 'opacity-0'}`}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={poster}
        alt={mode === 'still' ? label : ''}
        aria-hidden={mode === 'film' || undefined}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${mode === 'still' ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
}
