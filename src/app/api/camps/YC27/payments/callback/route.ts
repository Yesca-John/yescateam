import { authenticateYC27Callback } from '@/lib/payment/yc27-phonepe';
import {
  reconcileYC27Order,
  yc27OrderIdSchema,
} from '@/lib/registration/yc27-store';
import { yc27Failure, yc27Reply } from '@/lib/registration/yc27-http';

export const runtime = 'nodejs';
export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > 32000)
    return yc27Reply({ error: 'Callback too large.' }, 413);
  let orderId: string;
  try {
    orderId = authenticateYC27Callback(raw, request.headers);
    if (!yc27OrderIdSchema.safeParse(orderId).success) throw new Error();
  } catch {
    return yc27Reply({ error: 'Invalid payment callback.' }, 401);
  }
  try {
    const checked = await reconcileYC27Order(orderId);
    return checked
      ? yc27Reply({ received: true })
      : yc27Reply({ error: 'Verification in progress. Please retry.' }, 503);
  } catch (error) {
    return yc27Failure(error);
  }
}
