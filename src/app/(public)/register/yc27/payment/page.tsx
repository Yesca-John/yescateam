import type { Metadata } from 'next';
import { YC27PaymentStatus } from '@/components/registration/YC27PaymentStatus';

export const metadata: Metadata = {
  title: 'YC27 payment and confirmation | YESCA Team',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';
export default async function PaymentPage({
  searchParams,
}: {
  searchParams: Promise<{ draft?: string; order?: string; start?: string }>;
}) {
  const params = await searchParams;
  const draftId =
    typeof params.draft === 'string' && /^[a-f0-9-]{36}$/.test(params.draft)
      ? params.draft
      : '';
  const orderId =
    typeof params.order === 'string' && /^YC27_[a-f0-9]{32}$/.test(params.order)
      ? params.order
      : '';
  return (
    <YC27PaymentStatus
      draftId={draftId}
      orderId={orderId}
      autoStart={params.start === '1'}
    />
  );
}
