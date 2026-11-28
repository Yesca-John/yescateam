import { NextRequest, NextResponse } from 'next/server';
import { adminApiError, requireWhatsAppAdmin, AdminApiError } from '@/lib/auth/admin-api';
import { whatsappConfig } from '@/lib/whatsapp/config';
import { drainInboxEvents, inboxOverview, listConversations } from '@/lib/whatsapp/store';
import { recoverAcceptedSends } from '@/lib/whatsapp/transport';
import type { WhatsAppConnection } from '@/types/whatsapp';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  try {
    await requireWhatsAppAdmin(request);
    // Recovery projects retained events/receipts only. It never sends a WhatsApp message.
    await Promise.all([drainInboxEvents(100), recoverAcceptedSends()]);
    const config = whatsappConfig();
    const baseUrl = process.env.NEXT_PUBLIC_URL || request.nextUrl.origin;
    const missing = [
      ...(!config.key ? ['DUALHOOK_API_KEY'] : []),
      ...(!config.phoneNumberId ? ['DUALHOOK_PHONE_NUMBER_ID'] : []),
    ];
    const connection: WhatsAppConnection = {
      provider: config.provider, sendingReady: missing.length === 0,
      phoneNumberConfigured: Boolean(config.phoneNumberId), accountConfigured: Boolean(config.wabaId),
      verificationConfigured: Boolean(config.verifyToken),
      webhookReady: Boolean(config.phoneNumberId && config.wabaId),
      missing, webhookUrl: `${baseUrl}/api/webhooks/whatsapp/dualhook`,
      secureWebhookUrl: config.secret && config.phoneNumberId ? `${baseUrl}/api/webhooks/whatsapp/${encodeURIComponent(config.secret)}` : null,
    };
    const cursor = request.nextUrl.searchParams.get('cursor');
    if (cursor && cursor.length > 512) throw new AdminApiError(400, 'Invalid page cursor.');
    const [page, overview] = await Promise.all([listConversations(cursor), inboxOverview()]);
    return NextResponse.json({ ...page, overview, connection }, { headers: { 'Cache-Control': 'no-store, private' } });
  } catch (error) { return adminApiError(error); }
}
