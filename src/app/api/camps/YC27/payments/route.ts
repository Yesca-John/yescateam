import { requireYC27Actor } from '@/lib/registration/yc27-access';
import { startYC27Payment } from '@/lib/registration/yc27-store';
import { yc27Body, yc27Failure, yc27Reply } from '@/lib/registration/yc27-http';

export const runtime = 'nodejs';
export async function POST(request: Request) {
  try {
    const actor = await requireYC27Actor(request);
    const body = await yc27Body(request);
    return yc27Reply(await startYC27Payment(actor, body.draft_id));
  } catch (error) {
    return yc27Failure(error);
  }
}
