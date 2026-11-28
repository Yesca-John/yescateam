import { after, NextRequest, NextResponse } from 'next/server';
import { constantTimeEqual, whatsappConfig } from './config';
import { webhookSchema, assertWebhookTarget, parseWebhookEvents } from './events';
import { drainInboxEvents, queueInboxEvents } from './store';

export function verifyWebhook(request: NextRequest) {
  const { verifyToken } = whatsappConfig();
  if (!verifyToken) return new NextResponse('Webhook verification is not configured', { status: 503 });
  const token = request.nextUrl.searchParams.get('hub.verify_token') || '';
  const challenge = request.nextUrl.searchParams.get('hub.challenge');
  if (request.nextUrl.searchParams.get('hub.mode') === 'subscribe' && challenge && constantTimeEqual(token, verifyToken)) {
    return new NextResponse(challenge, { headers: { 'Content-Type': 'text/plain' } });
  }
  return new NextResponse('Forbidden', { status: 403 });
}

export async function receiveWebhook(request: NextRequest, secretPath = false) {
  const config = whatsappConfig();
  if (Number(request.headers.get('content-length')) > 3_000_000) return new NextResponse('Payload too large', { status: 413 });
  const raw = Buffer.from(await request.arrayBuffer());
  if (raw.length > 3_000_000) return new NextResponse('Payload too large', { status: 413 });
  let body;
  try { body = JSON.parse(raw.toString('utf8')); }
  catch { return new NextResponse('Invalid JSON', { status: 400 }); }
  // Test Ping proves reachability only; it never writes a conversation.
  if (body?.event === 'dualhook.test_ping' && body.source === 'dualhook.com') return NextResponse.json({ status: 'ok' });
  const parsed = webhookSchema.safeParse(body);
  if (!parsed.success) return new NextResponse('Invalid WhatsApp payload', { status: 400 });
  if (!config.phoneNumberId || (!secretPath && !config.wabaId)) {
    return new NextResponse('Configure the WhatsApp account and phone-number IDs, or use the secret callback URL', { status: 503 });
  }
  try { assertWebhookTarget(parsed.data, config.phoneNumberId, config.wabaId); }
  catch { return new NextResponse('Webhook target mismatch', { status: 403 }); }
  try {
    const events = parseWebhookEvents(parsed.data);
    // Persist before acknowledging. Meta can safely retry duplicates and failures.
    await queueInboxEvents(events);
    if (events.length) after(async () => {
      try { await drainInboxEvents(200); }
      catch { console.error('[whatsapp-webhook] Inbox projection pending; events retained for retry'); }
    });
    return NextResponse.json({ status: 'received' });
  } catch {
    console.error('[whatsapp-webhook] Could not persist incoming events');
    return new NextResponse('Temporary failure', { status: 500 });
  }
}
