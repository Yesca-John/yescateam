import { adminAuth } from '@/lib/firebase/admin';
import { phonePeReady } from '@/lib/payment/yc27-phonepe';

export class YC27Error extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export interface YC27Actor {
  uid: string;
  phone: string;
}
export async function requireYC27Actor(request: Request): Promise<YC27Actor> {
  const header = request.headers.get('authorization');
  if (!header?.startsWith('Bearer '))
    throw new YC27Error('Please verify your phone first.', 401);
  try {
    const token = await adminAuth.verifyIdToken(header.slice(7), true);
    const user = await adminAuth.getUser(token.uid);
    if (user.disabled || !/^\+91[6-9]\d{9}$/.test(user.phoneNumber || ''))
      throw new YC27Error('Please verify your Indian mobile number.', 403);
    return { uid: token.uid, phone: user.phoneNumber!.slice(3) };
  } catch (error) {
    if (error instanceof YC27Error) throw error;
    throw new YC27Error(
      'Your session has expired. Please verify your phone again.',
      401,
    );
  }
}
export function yc27CheckoutOpen() {
  return process.env.YC27_REGISTRATION_OPEN === 'true' && phonePeReady();
}
export function requireYC27Checkout() {
  if (!yc27CheckoutOpen())
    throw new YC27Error(
      'YC27 payments are not open yet. Please check back soon.',
      503,
    );
}
