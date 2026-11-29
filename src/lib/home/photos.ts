import { client } from '@/sanity/lib/client';
import { urlFor } from '@/sanity/lib/image';

export type CampPhoto = { src: string; alt: string };

/**
 * Camp photographs managed in Sanity Studio (the "carousel3d" document).
 * Cropped to portrait for the homepage collage and photo wall.
 * Never throws: the homepage still renders without photos.
 */
export async function getCampPhotos(): Promise<CampPhoto[]> {
  try {
    const fields = Array.from(
      { length: 14 },
      (_, i) => `card${i + 1}{image1,text}`,
    ).join(',');
    const carousel = await client.fetch(
      `*[_type == "carousel3d"][0]{${fields}}`,
      {},
      { next: { revalidate: 300 } },
    );
    const seen = new Set<string>();
    return Array.from({ length: 14 }, (_, i) => {
      const card = carousel?.[`card${i + 1}`];
      const ref = card?.image1?.asset?._ref;
      // The same picture is sometimes used on more than one card.
      if (!ref || seen.has(ref)) return null;
      seen.add(ref);
      return {
        src: urlFor(card.image1)
          .width(640)
          .height(800)
          .fit('crop')
          .quality(78)
          .auto('format')
          .url(),
        alt: String(card.image1.alt || card.text || 'YESCA camp photograph').slice(0, 200),
      };
    }).filter((photo): photo is CampPhoto => photo !== null);
  } catch {
    return [];
  }
}
