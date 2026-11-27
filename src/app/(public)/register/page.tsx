import type { Metadata } from 'next';
import { RegistrationForm } from '@/components/registration/RegistrationForm';
import { yc27CheckoutOpen } from '@/lib/registration/yc27-access';
import {
  YC27_CAMP,
  formatRupees,
  isYC27RegistrationType,
} from '@/lib/camps/yc27';

export const metadata: Metadata = {
  title: 'YC27 registration | YESCA Team',
  description: `Normal registration from ${formatRupees(YC27_CAMP.registration.categories.normal.minimum)} and Faithbox registration from ${formatRupees(YC27_CAMP.registration.categories.faithbox.minimum)}. ${YC27_CAMP.dateLabel}, ${YC27_CAMP.location}.`,
  alternates: { canonical: 'https://www.yescateam.com/register' },
};
export const dynamic = 'force-dynamic';

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string | string[] }>;
}) {
  const { type } = await searchParams;
  const registrationType = isYC27RegistrationType(type) ? type : 'normal';
  return (
    <RegistrationForm
      key={registrationType}
      registrationType={registrationType}
      checkoutOpen={yc27CheckoutOpen()}
    />
  );
}
