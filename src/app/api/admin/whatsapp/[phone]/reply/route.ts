import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { adminDb } from '@/lib/firebase/admin';
import { adminApiError, requireWhatsAppAdmin, AdminApiError } from '@/lib/auth/admin-api';
import { WA } from '@/lib/whatsapp/store';
import { dispatchWhatsApp, WhatsAppSendError } from '@/lib/whatsapp/transport';

export const runtime = 'nodejs';

export async function POST(request: NextRequest, context: { params: Promise<{ phone: string }> }) {
  try {
    const actor = await requireWhatsAppAdmin(request);
    const { phone } = await context.params;
    if (!/^[1-9]\d{7,14}$/.test(phone)) throw new AdminApiError(400, 'Invalid phone number.');
    const body = z.object({ text: z.string().trim().min(1).max(4096), requestId: z.string().uuid() }).strict().safeParse(await request.json());
    if (!body.success) throw new AdminApiError(400, 'Enter a message of up to 4,096 characters.');
    const conversation = (await adminDb.collection(WA.conversations).doc(phone).get()).data();
    if (!conversation) throw new AdminApiError(404, 'Conversation not found.');
    if (!conversation.lastInboundAt || Date.now() - conversation.lastInboundAt >= 24 * 60 * 60 * 1000) {
      throw new AdminApiError(409, 'The 24-hour reply window has ended. Ask the contact to message YESCA again before replying here.');
    }
    const result = await dispatchWhatsApp({ to: phone, type: 'text', text: { body: body.data.text, preview_url: false } }, {
      preview: body.data.text, source: 'admin', actorName: actor.name, requestKey: `${actor.uid}:${body.data.requestId}`,
    });
    return NextResponse.json({ success: true, messageId: result.messageId });
  } catch (error) {
    if (error instanceof WhatsAppSendError) return NextResponse.json({ error: error.message }, { status: error.status });
    return adminApiError(error);
  }
}
