import type { Landscape, Wash } from '@/lib/watercolor';
import { CAMP_LOOK } from '@/lib/camps/current';

const p = CAMP_LOOK.pigments;

// Where the paint goes in each part of the page. Positions are fractions of
// the section, so they work at every screen size. Colours come from the camp.
//
// Keep it restrained: washes sit at the edges and behind pictures, never
// behind body text, and each one tops out around 25–35% colour.
export const HERO_WASHES: Wash[] = [
  // Behind the photo collage.
  { x: 0.8, y: 0.42, r: 0.3, color: p.ochre, seed: 11, stretch: 1.15, alpha: 0.011, rough: 0.32 },
  { x: 0.92, y: 0.2, r: 0.16, color: p.rose, seed: 23, alpha: 0.01, rough: 0.3 },
  // A quiet corner accent.
  { x: -0.02, y: 0.02, r: 0.13, color: p.sky, seed: 53, alpha: 0.009, rough: 0.3 },
];

export const WALL_WASHES: Wash[] = [
  { x: 0.92, y: 0.15, r: 0.2, color: p.sky, seed: 61, stretch: 1.6, alpha: 0.009, rough: 0.3 },
];

export const TICKET_WASHES: Record<'normal' | 'faithbox' | 'kids', Wash[]> = {
  normal: [{ x: 0.95, y: 0.05, r: 0.3, color: p.terracotta, seed: 71, alpha: 0.012, rough: 0.3 }],
  faithbox: [{ x: 0.95, y: 0.05, r: 0.3, color: p.ochre, seed: 79, alpha: 0.013, rough: 0.3 }],
  kids: [{ x: 0.95, y: 0.05, r: 0.3, color: p.sage, seed: 83, alpha: 0.013, rough: 0.3 }],
};

export const CLOSING_WASHES: Wash[] = [
  { x: 0.5, y: 0.5, r: 0.36, color: p.ochre, seed: 97, stretch: 2.1, alpha: 0.01, rough: 0.32 },
  { x: 0.36, y: 0.55, r: 0.2, color: p.rose, seed: 89, stretch: 1.6, alpha: 0.008, rough: 0.3 },
];

export const ABOUT_WASHES: Wash[] = [
  { x: 0.42, y: 0.5, r: 0.36, color: p.sage, seed: 107, alpha: 0.011, rough: 0.32 },
];

// The painted landscape under the hero: far hills to near, then a path
// winding up from the viewer. Change the colours per camp.
export const HERO_LANDSCAPE: Landscape = {
  birds: { color: '#5d5550', seed: 5, count: 9 },
  ridges: [
    { base: 0.5, amplitude: 0.2, color: '#b7c7d4', seed: 3, hills: 2.2, alpha: 0.05, layers: 20 },
    { base: 0.62, amplitude: 0.14, color: '#a4b5a6', seed: 9, hills: 3, alpha: 0.055, layers: 20 },
    { base: 0.74, amplitude: 0.09, color: '#b5b38a', seed: 14, hills: 2.4, alpha: 0.06, layers: 22 },
    { base: 0.86, amplitude: 0.06, color: p.terracotta, seed: 21, hills: 1.6, alpha: 0.055, layers: 22 },
  ],
  path: { color: '#f6efe2', seed: 31, from: 0.5, to: 0.55 },
};

// A soft sunrise behind the countdown.
export const COUNTDOWN_WASHES: Wash[] = [
  { x: 0.18, y: 0.42, r: 0.3, color: p.ochre, seed: 113, stretch: 1.5, alpha: 0.014, rough: 0.32 },
  { x: 0.3, y: 0.55, r: 0.18, color: p.rose, seed: 127, stretch: 1.3, alpha: 0.011, rough: 0.3 },
  { x: 0.92, y: 0.25, r: 0.16, color: p.sky, seed: 131, alpha: 0.01, rough: 0.3 },
];
