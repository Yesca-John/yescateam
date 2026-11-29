import { randomUUID } from 'node:crypto';
import { adminDb } from '@/lib/firebase/admin';
import { normalizeWhatsAppPhone, whatsappConfig } from './config';
import { documentId, recordOutbound, WA } from './store';
import type { InboxMessage, MessageSource } from '@/types/whatsapp';

export class WhatsAppSendError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}

interface SendContext {
  preview: string;
  source: MessageSource;
  templateName?: string;
  actorName?: string;
  requestKey?: string;
}

export async function dispatchWhatsApp(payload: Record<string, unknown> & { to: string; type: string }, context: SendContext) {
  const config = whatsappConfig();
  if (!config.key || !config.phoneNumberId) throw new WhatsAppSendError('WhatsApp sending is not configured yet.', 503);
  if (!/^v\d+\.\d+$/.test(config.apiVersion) || !/^\d+$/.test(config.phoneNumberId)) {
    throw new WhatsAppSendError('WhatsApp connection settings are invalid.', 503);
  }
  const phone = normalizeWhatsAppPhone(payload.to);
  const requestId = context.requestKey ? documentId(context.requestKey) : randomUUID();
  const receiptRef = adminDb.collection(WA.outbox).doc(requestId);
  const message: InboxMessage = {
    id: `local:${requestId}`, phone, direction: 'outbound', type: payload.type,
    text: context.preview, source: context.source, timestamp: Date.now(), status: 'unknown',
    templateName: context.templateName || null, actorName: context.actorName || null,
  };
  const priorId = await adminDb.runTransaction(async tx => {
    const prior = (await tx.get(receiptRef)).data();
    if (prior) {
      if (prior.message.phone !== phone || prior.message.text !== message.text) throw new WhatsAppSendError('This request ID was already used for another message.', 409);
      if (prior.providerId) return prior.providerId as string;
      throw new WhatsAppSendError('This send was already attempted. Refresh the conversation to check its status before sending again.', 409);
    }
    tx.create(receiptRef, { state: 'sending', message, createdAt: Date.now() });
    return null;
  });
  if (priorId) return { messageId: priorId };

  const host = 'https://api.dualhook.com';
  let accepted = false;
  try {
    const response = await fetch(`${host}/${config.apiVersion}/${config.phoneNumberId}/messages`, {
      method: 'POST', headers: { Authorization: `Bearer ${config.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, to: phone, messaging_product: 'whatsapp', recipient_type: 'individual' }),
      cache: 'no-store', signal: AbortSignal.timeout(15000),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const code = data?.error?.code;
      // Keep provider tokens and request payloads out of logs, records, and error messages.
      const detail = code ? `WhatsApp rejected this message (${String(code).slice(0, 80)}).` : 'WhatsApp rejected this message.';
      throw new WhatsAppSendError(detail, response.status === 429 ? 429 : 502);
    }
    const messageId = data?.messages?.[0]?.id;
    if (typeof messageId !== 'string' || !messageId) throw new Error('No provider receipt');
    accepted = true;
    Object.assign(message, { id: messageId, status: 'accepted' });
    // Persist acceptance before the inbox projection. Recovery never resends to WhatsApp.
    await receiptRef.update({ state: 'accepted', providerId: messageId, message });
    try {
      await recordOutbound(message);
      await receiptRef.update({ state: 'recorded' });
    } catch { console.error('[whatsapp] Accepted message is awaiting inbox projection'); }
    return { messageId };
  } catch (error) {
    if (accepted) {
      // Sending again after an accepted response could duplicate a real message.
      console.error('[whatsapp] Accepted send receipt could not be saved');
      return { messageId: message.id };
    }
    const definiteFailure = error instanceof WhatsAppSendError;
    message.status = definiteFailure ? 'failed' : 'unknown';
    message.error = definiteFailure ? error.message : 'Delivery is unconfirmed. Check WhatsApp before sending again.';
    await receiptRef.update({ state: definiteFailure ? 'failed' : 'unknown', message }).catch(() => {});
    await recordOutbound(message).catch(() => {});
    throw definiteFailure ? error : new WhatsAppSendError(message.error, 504);
  }
}

export async function recoverAcceptedSends() {
  const receipts = await adminDb.collection(WA.outbox).where('state', '==', 'accepted').limit(25).get();
  await Promise.all(receipts.docs.map(async doc => {
    await recordOutbound(doc.data().message as InboxMessage);
    await doc.ref.update({ state: 'recorded' });
  }));
}
