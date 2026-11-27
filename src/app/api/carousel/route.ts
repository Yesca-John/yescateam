import { NextResponse } from 'next/server';
import { client } from '@/sanity/lib/client';
import { urlFor } from '@/sanity/lib/image';

// Public carousel content only. Same-origin delivery also works in local previews.
export async function GET() {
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
    const images = Array.from({ length: 14 }, (_, i) => {
      const card = carousel?.[`card${i + 1}`];
      if (!card?.image1?.asset) return null;
      return {
        src: urlFor(card.image1)
          .width(400)
          .height(300)
          .quality(75)
          .auto('format')
          .url(),
        alt: String(
          card.image1.alt || card.text || 'YESCA camp photograph',
        ).slice(0, 200),
      };
    }).filter(Boolean);
    return NextResponse.json(
      { images },
      {
        headers: {
          'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
        },
      },
    );
  } catch {
    return NextResponse.json(
      { error: 'Camp photographs are temporarily unavailable.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
