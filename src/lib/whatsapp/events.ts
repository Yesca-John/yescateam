import { z } from 'zod';
import type { InboxMessage, MessageStatus } from '@/types/whatsapp';

const text = z.string().max(32000).optional();
const media = z.object({ id: text, mime_type: text, caption: text, filename: text }).passthrough();
const messageSchema = z.object({
  id: text, from: text, to: text, timestamp: text, type: text,
  text: z.object({ body: text }).optional(),
  button: z.object({ text }).passthrough().optional(),
  interactive: z.object({
    button_reply: z.object({ title: text }).passthrough().optional(),
    list_reply: z.object({ title: text }).passthrough().optional(),
  }).passthrough().optional(),
  image: media.optional(), video: media.optional(), audio: media.optional(), document: media.optional(),
  sticker: media.optional(), media_placeholder: z.object({ type: text }).passthrough().optional(),
  context: z.object({ id: text }).passthrough().optional(),
  location: z.object({ latitude: z.number(), longitude: z.number(), name: text, address: text }).optional(),
  revoke: z.object({ original_message_id: z.string() }).optional(),
  edit: z.object({ original_message_id: z.string(), message: z.record(z.string(), z.unknown()) }).optional(),
}).passthrough();
const statusSchema = z.object({
  id: z.string(), status: z.string(), timestamp: text, recipient_id: text,
  errors: z.array(z.object({ code: z.number().optional(), title: text, message: text }).passthrough()).optional(),
}).passthrough();
const valueSchema = z.object({
  metadata: z.object({ phone_number_id: text, display_phone_number: text }).passthrough().optional(),
  contacts: z.array(z.object({ wa_id: text, profile: z.object({ name: text }).optional() }).passthrough()).optional(),
  messages: z.array(messageSchema).optional(), message_echoes: z.array(messageSchema).optional(),
  statuses: z.array(statusSchema).optional(),
  history: z.array(z.object({
    threads: z.array(z.object({ id: z.string(), messages: z.array(messageSchema).optional() }).passthrough()).optional(),
  }).passthrough()).optional(),
  state_sync: z.array(z.object({
    action: z.string(), type: z.string(),
    contact: z.object({ phone_number: text, full_name: text, first_name: text }).passthrough().optional(),
    metadata: z.object({ timestamp: text }).passthrough().optional(),
  }).passthrough()).optional(),
}).passthrough();

export const webhookSchema = z.object({
  object: z.literal('whatsapp_business_account'),
  entry: z.array(z.object({ id: z.string(), changes: z.array(z.object({ field: z.string(), value: valueSchema })) })),
});
export type WebhookPayload = z.infer<typeof webhookSchema>;
type Message = z.infer<typeof messageSchema>;

export type InboxEvent =
  | { kind: 'message'; eventId: string; message: InboxMessage; contactName: string | null; historical: boolean }
  | { kind: 'status'; eventId: string; messageId: string; phone: string; status: MessageStatus; timestamp: number; error: string | null }
  | { kind: 'contact'; eventId: string; phone: string; name: string | null; timestamp: number }
  | { kind: 'edit'; eventId: string; messageId: string; text: string; timestamp: number };

export const MESSAGE_FIELDS = new Set(['messages', 'message_echoes', 'smb_message_echoes', 'history', 'smb_app_state_sync']);

export function assertWebhookTarget(payload: WebhookPayload, phoneId: string, wabaId?: string) {
  for (const entry of payload.entry) {
    if (wabaId && entry.id !== wabaId) throw new Error('Webhook account mismatch');
    for (const change of entry.changes) {
      if (MESSAGE_FIELDS.has(change.field) && change.value.metadata?.phone_number_id !== phoneId) {
        throw new Error('Webhook phone-number mismatch');
      }
    }
  }
}

function digits(value?: string) { return value?.replace(/\D/g, '') || ''; }
function time(value?: string) { const n = Number(value); return Number.isFinite(n) && n > 0 ? n * 1000 : Date.now(); }

export function messageText(message: Message): string {
  const attachment = message.image || message.video || message.audio || message.document || message.sticker;
  if (message.type === 'location' && message.location) {
    return [message.location.name, message.location.address, `${message.location.latitude}, ${message.location.longitude}`].filter(Boolean).join('\n');
  }
  return message.text?.body || message.button?.text || message.interactive?.button_reply?.title
    || message.interactive?.list_reply?.title || attachment?.caption || attachment?.filename
    || (message.type === 'media_placeholder' ? '[Historical media]' : `[${message.type || 'Unsupported message'}]`);
}

export function nextDeliveryStatus(current: MessageStatus, incoming: MessageStatus): MessageStatus {
  const rank: Record<MessageStatus, number> = { unknown: 0, accepted: 1, sent: 2, failed: 2, delivered: 3, read: 4 };
  if (rank[incoming] > rank[current]) return incoming;
  if (incoming === 'failed' && current !== 'delivered' && current !== 'read') return incoming;
  return current;
}

export function parseWebhookEvents(payload: WebhookPayload): InboxEvent[] {
  const events: InboxEvent[] = [];
  for (const entry of payload.entry) for (const { field, value } of entry.changes) {
    const addMessage = (message: Message, phone: string, direction: 'inbound' | 'outbound', historical = false) => {
      if (!/^[1-9]\d{7,14}$/.test(phone)) return;
      if (message.type === 'revoke' && message.revoke) {
        events.push({ kind: 'edit', eventId: `${message.id || message.revoke.original_message_id}:revoke:${message.timestamp || ''}`, messageId: message.revoke.original_message_id, text: '[Message deleted]', timestamp: time(message.timestamp) });
        return;
      }
      if (message.type === 'edit' && message.edit) {
        const edited = messageSchema.safeParse(message.edit.message);
        if (edited.success) events.push({ kind: 'edit', eventId: `${message.id || message.edit.original_message_id}:edit:${message.timestamp || ''}:${messageText(edited.data)}`, messageId: message.edit.original_message_id, text: messageText(edited.data), timestamp: time(message.timestamp) });
        return;
      }
      if (!message.id) return;
      const attachment = message.image || message.video || message.audio || message.document || message.sticker;
      events.push({
        kind: 'message', eventId: `${historical ? 'history' : 'message'}:${message.id}`, historical,
        contactName: value.contacts?.find(c => digits(c.wa_id) === phone)?.profile?.name || null,
        message: {
          id: message.id, phone, direction, type: message.type || 'unknown', text: messageText(message),
          timestamp: time(message.timestamp), status: direction === 'inbound' ? 'unknown' : 'sent',
          source: historical ? 'history' : direction === 'inbound' ? 'contact' : field === 'smb_message_echoes' ? 'business_app' : 'api',
          mediaId: attachment?.id || null, mimeType: attachment?.mime_type || null,
          filename: attachment?.filename || null, replyTo: message.context?.id || null,
        },
      });
    };
    if (field === 'messages') {
      for (const m of value.messages || []) addMessage(m, digits(m.from), 'inbound');
      for (const s of value.statuses || []) {
        if (!['sent', 'delivered', 'read', 'failed'].includes(s.status)) continue;
        events.push({ kind: 'status', eventId: `status:${s.id}:${s.status}:${s.timestamp || ''}`, messageId: s.id,
          phone: digits(s.recipient_id), status: s.status as MessageStatus, timestamp: time(s.timestamp),
          error: s.errors?.map(e => `${e.code || ''} ${e.message || e.title || 'Delivery failed'}`.trim()).join('; ') || null });
      }
    } else if (field === 'smb_message_echoes' || field === 'message_echoes') {
      for (const m of value.message_echoes || value.messages || []) addMessage(m, digits(m.to), 'outbound');
    } else if (field === 'history') {
      const businessPhone = digits(value.metadata?.display_phone_number);
      for (const chunk of value.history || []) for (const thread of chunk.threads || []) for (const m of thread.messages || []) {
        const phone = digits(thread.id);
        const direction = digits(m.from) === phone && digits(m.from) !== businessPhone ? 'inbound' : 'outbound';
        addMessage(m, phone, direction, true);
      }
    } else if (field === 'smb_app_state_sync') {
      for (const state of value.state_sync || []) {
        const phone = digits(state.contact?.phone_number);
        if (state.type !== 'contact' || !/^[1-9]\d{7,14}$/.test(phone)) continue;
        const name = state.action === 'remove' ? null : state.contact?.full_name || state.contact?.first_name || null;
        events.push({ kind: 'contact', eventId: `contact:${entry.id}:${phone}:${state.action}:${state.metadata?.timestamp || ''}:${name || ''}`, phone, name, timestamp: time(state.metadata?.timestamp) });
      }
    }
  }
  return events;
}
