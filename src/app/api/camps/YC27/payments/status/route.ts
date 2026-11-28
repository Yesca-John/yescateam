import { requireYC27Actor } from '@/lib/registration/yc27-access';
import {
  getYC27PaymentView,
  ownedYC27DraftForOrder,
} from '@/lib/registration/yc27-store';
import { yc27Body, yc27Failure, yc27Reply } from '@/lib/registration/yc27-http';

export const runtime = 'nodejs';
export async function POST(request: Request) {
  try {
    const actor = await requireYC27Actor(request);
    const body = await yc27Body(request);
    const draftId =
      body.draft_id || (await ownedYC27DraftForOrder(actor, body.order_id));
    return yc27Reply(await getYC27PaymentView(actor, draftId, true));
  } catch (error) {
    return yc27Failure(error);
  }
}
