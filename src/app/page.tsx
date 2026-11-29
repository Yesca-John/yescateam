import type { Metadata } from 'next';
import { Homepage } from '@/components/site/Homepage';
import { yc27CheckoutOpen } from '@/lib/registration/yc27-access';
import { CURRENT_CAMP } from '@/lib/camps/current';
import { getCampPhotos } from '@/lib/home/photos';

// Reads the server-side registration gate on every request.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: `${CURRENT_CAMP.title} – ${CURRENT_CAMP.theme} | YESCA Team`,
  description: `YESCA ${CURRENT_CAMP.title}, ${CURRENT_CAMP.dateLabel} at ${CURRENT_CAMP.venue}, ${CURRENT_CAMP.location}. Theme: ${CURRENT_CAMP.theme} Register online.`,
  alternates: { canonical: 'https://www.yescateam.com' },
};

export default async function HomePage() {
  const photos = await getCampPhotos();
  return <Homepage checkoutOpen={yc27CheckoutOpen()} photos={photos} />;
}
