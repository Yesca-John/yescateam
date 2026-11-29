// The camp the public site is promoting right now. To switch the homepage to a
// new camp, add its config file (like ./yc27.ts) and point CURRENT_CAMP and
// CAMP_LOOK at it. Everything on the homepage reads from here.
import { YC27_CAMP } from './yc27';

export const CURRENT_CAMP = YC27_CAMP;

// Per-camp colours for the watercolour site. `ink` is used for text and
// buttons, so keep it dark (4.5:1 or better on the #fbf8f3 paper). The
// pigments are the watercolour washes; any soft, mid-tone colours work.
export const CAMP_LOOK: {
  ink: string;
  inkSoft: string;
  /** Wide painting for the bottom of the hero (e.g. '/art/yc27-hero.webp').
   *  Leave undefined to use the generated watercolour landscape. */
  heroArt?: string;
  /** Camp title artwork (white on transparent PNG); shown tinted in the hero. */
  logo?: string;
  /** Wide painting at the foot of the registration pages (3:1). Falls back to heroArt. */
  registerArt?: string;
  /** Painting for the camp details section (4:5). Falls back to a crop of heroArt. */
  detailsArt?: string;
  /** Theme title film (dark): 16:9 for desktop and a square cut for
   *  phones. Held on `holdAt` seconds once played. */
  themeFilm?: {
    wide: { src: string; poster: string };
    square: { src: string; poster: string };
    holdAt: number;
  };
  pigments: Record<'terracotta' | 'ochre' | 'rose' | 'sage' | 'sky', string>;
} = {
  heroArt: '/art/hero-footsteps.webp',
  logo: '/art/yc27-logo.png',
  themeFilm: {
    wide: {
      src: '/art/yc27-theme-walk-hd.mp4',
      poster: '/art/yc27-theme-walk-hd-end.jpg',
    },
    square: {
      src: '/art/yc27-theme-walk-square-hd.mp4',
      poster: '/art/yc27-theme-walk-square-hd-end.jpg',
    },
    holdAt: 11.3,
  },
  ink: '#8b1a1a',
  inkSoft: '#a8473a',
  pigments: {
    terracotta: '#d9826a',
    ochre: '#e7b860',
    rose: '#e39d97',
    sage: '#9fba95',
    sky: '#8fb2cf',
  },
};

export const PAST_CAMPS = [
  { id: 'YC26', year: 2026, theme: 'Freedom' },
  { id: 'YC25', year: 2025, theme: 'Youth Camp 2025' },
  { id: 'YC24', year: 2024, theme: 'Youth Camp 2024' },
] as const;

export const ORGANISATION = {
  name: 'YESCA Team',
  fullName: 'Youth Evangelistic Soldiers of Christian Assemblies',
  since: 1994,
  tagline: ['30 years of building', 'Youth in faith and Christianity'],
  region: 'Andhra Pradesh & Telangana',
  social: {
    instagram: 'https://www.instagram.com/yesca_team',
    youtube: 'https://www.youtube.com/@ChristianBrethrenAssemblies',
  },
} as const;
