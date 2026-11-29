'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Reveals the camp theme word by word when it scrolls into view.
 * Without JavaScript, or with reduced motion, the words are simply shown.
 */
export function ThemeReveal({
  theme,
  themeTelugu,
}: {
  theme: string;
  themeTelugu: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'static' | 'waiting' | 'shown'>('static');

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = element.getBoundingClientRect();
    // Already on screen when the page loads: leave it as is.
    if (box.top < window.innerHeight * 0.85) return;
    setState('waiting');
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setState('shown');
          observer.disconnect();
        }
      },
      { threshold: 0.45 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const words = theme.trim().split(/\s+/);
  return (
    <div ref={root} data-reveal={state} className="theme-reveal">
      <h2
        id="theme-title"
        aria-label={theme}
        className="font-display text-[clamp(3.4rem,13vw,8.5rem)] leading-[0.98] tracking-[-0.025em] text-[var(--text-strong)]"
      >
        {words.map((word, index) => (
          <span
            key={`${word}-${index}`}
            aria-hidden
            className="reveal-word"
            style={{ transitionDelay: `${index * 140}ms` }}
          >
            {word}
            {index < words.length - 1 ? ' ' : ''}
          </span>
        ))}
      </h2>
      <p
        lang="te"
        className="reveal-word font-telugu mt-5 text-[clamp(1.6rem,5vw,2.6rem)] text-[var(--ink)]"
        style={{ transitionDelay: `${words.length * 140 + 120}ms` }}
      >
        {themeTelugu}
      </p>
    </div>
  );
}
