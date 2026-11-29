'use client';

import { useEffect, useRef, useState } from 'react';
import {
  paintLandscape,
  paintWatercolor,
  type Landscape,
  type Wash,
} from '@/lib/watercolor';

// Paint is soft, so canvases are painted at reduced resolution and scaled up
// by CSS. This keeps painting fast on phones without visible loss.
const RENDER_SCALE = 0.6;

type Painter = (canvas: HTMLCanvasElement, w: number, h: number) => void;

/** Paints once the page is idle, and again only if the width changes. */
function usePainting(paint: Painter, key: string) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const painter = useRef(paint);
  painter.current = paint;

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let lastWidth = 0;
    let handle: number | undefined;
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const run = () => {
      const box = element.getBoundingClientRect();
      if (!box.width || !box.height) return;
      if (lastWidth && Math.abs(box.width - lastWidth) < 2) return;
      lastWidth = box.width;
      painter.current(element, box.width * RENDER_SCALE, box.height * RENDER_SCALE);
      setReady(true);
    };
    const schedule = () => {
      if (handle !== undefined) {
        if (w.cancelIdleCallback) w.cancelIdleCallback(handle);
        else clearTimeout(handle);
      }
      handle = w.requestIdleCallback
        ? w.requestIdleCallback(run, { timeout: 500 })
        : window.setTimeout(run, 50);
    };
    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(element);
    return () => observer.disconnect();
  }, [key]);

  return { canvas, ready };
}

const fade = (mask: string) => ({ maskImage: mask, WebkitMaskImage: mask });

/** Soft watercolour blots behind the parent. */
export function Watercolor({
  washes,
  className = '',
}: {
  washes: Wash[];
  className?: string;
}) {
  const key = JSON.stringify(washes);
  const { canvas, ready } = usePainting(
    (c, w, h) => paintWatercolor(c, w, h, washes),
    key,
  );
  return (
    <canvas
      ref={canvas}
      aria-hidden
      style={fade(
        'linear-gradient(to bottom, transparent, #000 14%, #000 86%, transparent)',
      )}
      className={`pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-[1200ms] ease-out motion-reduce:transition-none ${ready ? 'opacity-100' : 'opacity-0'} ${className}`}
    />
  );
}

/**
 * A painted landscape that fades up into the page. If the camp supplies its
 * own artwork (`image`), that is shown instead with the same fade.
 */
export function PaintedLandscape({
  scene,
  image,
  className = '',
}: {
  scene: Landscape;
  image?: string;
  className?: string;
}) {
  const key = JSON.stringify(scene);
  const { canvas, ready } = usePainting(
    (c, w, h) => paintLandscape(c, w, h, scene),
    key,
  );
  const mask = fade('linear-gradient(to bottom, transparent, #000 32%)');
  if (image)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={image}
        alt=""
        aria-hidden
        style={mask}
        className={`pointer-events-none h-full w-full object-cover object-bottom ${className}`}
      />
    );
  return (
    <canvas
      ref={canvas}
      aria-hidden
      style={mask}
      className={`pointer-events-none h-full w-full transition-opacity duration-[1400ms] ease-out motion-reduce:transition-none ${ready ? 'opacity-100' : 'opacity-0'} ${className}`}
    />
  );
}
