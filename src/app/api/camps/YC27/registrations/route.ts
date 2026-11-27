import { requireYC27Actor } from '@/lib/registration/yc27-access';
import { saveYC27Draft } from '@/lib/registration/yc27-store';
import { yc27Body, yc27Failure, yc27Reply } from '@/lib/registration/yc27-http';

export const runtime = 'nodejs';
export async function POST(request: Request) {
  try {
    const actor = await requireYC27Actor(request);
    return yc27Reply(await saveYC27Draft(actor, await yc27Body(request)));
  } catch (error) {
    return yc27Failure(error);
  }
}
