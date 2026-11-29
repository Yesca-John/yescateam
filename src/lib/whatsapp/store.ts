import { createHash } from 'node:crypto';
import { FieldValue, FieldPath, type DocumentData } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin';
import { nextDeliveryStatus, type InboxEvent } from './events';
import type { InboxConversation, InboxMessage, InboxOverview } from '@/types/whatsapp';

export const WA = {
  conversations: 'whatsapp_conversations', messages: 'whatsapp_messages',
  events: 'whatsapp_webhook_events', outbox: 'whatsapp_outbox', settings: 'whatsapp_settings',
};
export function documentId(value: string) { return createHash('sha256').update(value).digest('hex'); }
const statsRef = () => adminDb.collection(WA.settings).doc('stats');

export async function applyInboxEvent(event: InboxEvent, queuedId?: string) {
  const eventRef = adminDb.collection(WA.events).doc(queuedId || documentId(event.eventId));
  await adminDb.runTransaction(async transaction => {
    const eventDoc = await transaction.get(eventRef);
    if (eventDoc.data()?.state === 'processed') return;
    const done = () => transaction.set(eventRef, { state: 'processed', processedAt: Date.now() }, { merge: true });

    if (event.kind === 'contact') {
      const ref = adminDb.collection(WA.conversations).doc(event.phone);
      const current = (await transaction.get(ref)).data();
      const contactRef = adminDb.collection('whatsapp_contacts').doc(event.phone);
      const previousContact = (await transaction.get(contactRef)).data();
      // Contact sync alone must not create empty conversations.
      if (!previousContact?.updatedAt || previousContact.updatedAt <= event.timestamp) transaction.set(contactRef, {
        phone: event.phone, name: event.name, updatedAt: event.timestamp,
      }, { merge: true });
      if (current && (!current.contactUpdatedAt || current.contactUpdatedAt <= event.timestamp)) {
        transaction.update(ref, { contactName: event.name, contactUpdatedAt: event.timestamp });
      }
      done(); return;
    }

    const messageId = event.kind === 'message' ? event.message.id : event.messageId;
    const messageRef = adminDb.collection(WA.messages).doc(documentId(messageId));
    const existing = (await transaction.get(messageRef)).data();

    if (event.kind === 'edit') {
      // Keep a tombstone even when an edit arrives before the original.
      const ref = existing?.phone ? adminDb.collection(WA.conversations).doc(existing.phone) : null;
      const conversation = ref ? (await transaction.get(ref)).data() : null;
      if (!existing?.editedAt || existing.editedAt <= event.timestamp) {
        transaction.set(messageRef, { id: event.messageId, text: event.text, editedAt: event.timestamp }, { merge: true });
        if (ref && conversation?.lastMessageId === event.messageId) transaction.update(ref, { lastMessage: event.text.slice(0, 300) });
      }
      done(); return;
    }

    if (event.kind === 'status') {
      const status = nextDeliveryStatus(existing?.status || 'unknown', event.status);
      transaction.set(messageRef, {
        id: event.messageId, ...(event.phone ? { phone: event.phone } : {}), status,
        statusAt: Math.max(existing?.statusAt || 0, event.timestamp),
        error: status === 'failed' ? event.error : null,
      }, { merge: true });
      if (existing?._stored && (existing.status === 'failed') !== (status === 'failed')) {
        transaction.set(statsRef(), { failed: FieldValue.increment(status === 'failed' ? 1 : -1) }, { merge: true });
      }
      done(); return;
    }

    const message = event.message;
    const conversationRef = adminDb.collection(WA.conversations).doc(message.phone);
    const conversationDoc = await transaction.get(conversationRef);
    const contactDoc = await transaction.get(adminDb.collection('whatsapp_contacts').doc(message.phone));
    const conversation = conversationDoc.data();
    const isNew = !existing?._stored;
    const newLiveInbound = message.direction === 'inbound' && !event.historical && !existing?._liveInbound;
    const status = nextDeliveryStatus(existing?.status || 'unknown', message.status);
    const text = existing?.editedAt || existing?.source === 'otp' ? existing.text : message.text;
    // API sends, app echoes, and imported history with the same wamid are one message.
    transaction.set(messageRef, {
      ...message, text, status, error: status === 'failed' ? existing?.error || message.error || null : null,
      source: existing?._stored && existing.source !== 'history' ? existing.source : message.source,
      _stored: true, _liveInbound: Boolean(existing?._liveInbound || newLiveInbound), statusAt: existing?.statusAt || message.timestamp,
      ...(existing?.editedAt ? { editedAt: existing.editedAt } : {}),
    }, { merge: true });

    const patch: DocumentData = {};
    if (!conversationDoc.exists) Object.assign(patch, {
      phone: message.phone, contactName: event.contactName || contactDoc.data()?.name || null,
      lastMessage: '', lastMessageAt: 0, lastInboundAt: 0, lastDirection: message.direction,
      unreadCount: 0, status: 'open', messageCount: 0,
    });
    if (event.contactName && !conversation?.contactName) patch.contactName = event.contactName;
    if (message.timestamp >= (conversation?.lastMessageAt || 0)) Object.assign(patch, {
      lastMessage: text.slice(0, 300), lastMessageAt: message.timestamp,
      lastMessageId: message.id, lastDirection: message.direction,
    });
    // Imported history is visible, but never opens a new 24-hour service window.
    if (message.direction === 'inbound' && !event.historical) {
      patch.lastInboundAt = Math.max(conversation?.lastInboundAt || 0, message.timestamp);
      if (newLiveInbound) { patch.unreadCount = (conversation?.unreadCount || 0) + 1; patch.status = 'open'; }
    }
    if (isNew) patch.messageCount = (conversation?.messageCount || 0) + 1;
    transaction.set(conversationRef, patch, { merge: true });
    if (isNew || newLiveInbound) transaction.set(statsRef(), {
      conversations: FieldValue.increment(isNew && !conversationDoc.exists ? 1 : 0),
      inbound: FieldValue.increment(isNew && message.direction === 'inbound' ? 1 : 0),
      outbound: FieldValue.increment(isNew && message.direction === 'outbound' ? 1 : 0),
      unread: FieldValue.increment(newLiveInbound ? 1 : 0),
      failed: FieldValue.increment(isNew && status === 'failed' ? 1 : 0),
    }, { merge: true });
    done();
  });
}

export async function queueInboxEvents(events: InboxEvent[]) {
  const writer = adminDb.bulkWriter();
  writer.onWriteError(error => error.code !== 6 && error.failedAttempts < 3);
  const results = events.map(event => writer.create(
    adminDb.collection(WA.events).doc(documentId(event.eventId)),
    { event, state: 'pending', receivedAt: Date.now() },
  ).catch(error => { if (error.code !== 6) throw error; }));
  await Promise.all([writer.close(), Promise.all(results)]);
}

export async function drainInboxEvents(limit = 100) {
  const queued = await adminDb.collection(WA.events).where('state', '==', 'pending').limit(limit).get();
  // Small batches keep large coexistence history imports from exhausting connections.
  for (let i = 0; i < queued.docs.length; i += 8) {
    await Promise.all(queued.docs.slice(i, i + 8).map(doc => applyInboxEvent(doc.data().event as InboxEvent, doc.id)));
  }
}

export async function recordOutbound(message: InboxMessage) {
  await applyInboxEvent({ kind: 'message', eventId: `outbound:${message.id}`, message, contactName: null, historical: false });
}

export function publicMessage(data: DocumentData): InboxMessage {
  const { id, phone, direction, type, text, timestamp, status, source,
    templateName, mediaId, mimeType, filename, error, actorName, replyTo } = data;
  return { id, phone, direction, type, text, timestamp, status, source,
    templateName: templateName || null, mediaId: mediaId || null, mimeType: mimeType || null,
    filename: filename || null, error: error || null, actorName: actorName || null, replyTo: replyTo || null };
}

export async function listConversations(cursor?: string | null) {
  let query = adminDb.collection(WA.conversations).orderBy('lastMessageAt', 'desc').orderBy(FieldPath.documentId(), 'desc').limit(51);
  if (cursor) {
    let decoded;
    try { decoded = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')); } catch { throw new Error('Invalid cursor'); }
    if (!Number.isFinite(decoded.time) || !/^[1-9]\d{7,14}$/.test(decoded.phone)) throw new Error('Invalid cursor');
    query = query.startAfter(decoded.time, decoded.phone);
  }
  const snapshot = await query.get();
  const docs = snapshot.docs.slice(0, 50);
  const items = docs.map(doc => doc.data() as InboxConversation);
  const last = items.at(-1);
  return {
    items, hasMore: snapshot.size > 50,
    nextCursor: snapshot.size > 50 && last ? Buffer.from(JSON.stringify({ time: last.lastMessageAt, phone: last.phone })).toString('base64url') : null,
  };
}

export async function inboxOverview(): Promise<InboxOverview> {
  const data = (await statsRef().get()).data() || {};
  return { conversations: data.conversations || 0, unread: data.unread || 0,
    inbound: data.inbound || 0, outbound: data.outbound || 0, failed: data.failed || 0 };
}
