import type { Metadata } from 'next';
import { AboutContent } from '@/components/site/AboutContent';

export const metadata: Metadata = {
  title: 'About Youth Camp 2027 | YESCA Team',
  description:
    'Youth Evangelistic Soldiers of Christian Assemblies: building youth in Christ since 1994 through the annual Youth Camp, retreats, student conferences and follow-up ministry.',
  alternates: { canonical: 'https://www.yescateam.com/about' },
};

export default function AboutPage() {
  return <AboutContent />;
}
