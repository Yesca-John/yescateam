import { NextResponse } from 'next/server';
import { YC27_CAMP } from '@/lib/camps/yc27';
import { yc27CheckoutOpen } from '@/lib/registration/yc27-access';

export function GET() {
  return NextResponse.json(
    {
      ...YC27_CAMP,
      registration: {
        ...YC27_CAMP.registration,
        open: yc27CheckoutOpen(),
        paymentsReady: true,
      },
    },
    {
      headers: { 'Cache-Control': 'no-store' },
    },
  );
}
