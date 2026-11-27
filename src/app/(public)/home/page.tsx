import type { Metadata } from 'next';
import { CampHomepage } from '@/components/home/CampHomepage';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Youth Camp 2027 | YESCA Team',
  alternates: { canonical: 'https://www.yescateam.com/home' },
};
export default function HomePage() {
  return <CampHomepage />;
}
