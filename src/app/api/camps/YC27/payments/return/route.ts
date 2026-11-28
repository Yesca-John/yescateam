import { NextResponse } from 'next/server';
import { yc27OrderIdSchema } from '@/lib/registration/yc27-store';

// PhonePe can redirect with GET or POST. Never trust its browser-supplied status,
// create records here, or forward the callback body into the success page.
function redirect(request: Request) {
  const order = new URL(request.url).searchParams.get('order');
  const url = new URL('/register/yc27/payment', request.url);
  if (yc27OrderIdSchema.safeParse(order).success)
    url.searchParams.set('order', order!);
  return NextResponse.redirect(url, 303);
}
export const GET = redirect;
export const POST = redirect;
