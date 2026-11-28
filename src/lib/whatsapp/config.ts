import { timingSafeEqual } from 'node:crypto';

export function constantTimeEqual(received: string, expected: string): boolean {
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function whatsappConfig() {
  // The new inbox belongs exclusively to Dualhook. Legacy Meta keeps WHATSAPP_*.
  const provider = 'dualhook' as const;
  const key = process.env.DUALHOOK_API_KEY?.trim();
  const phoneNumberId = process.env.DUALHOOK_PHONE_NUMBER_ID?.trim();
  const wabaId = process.env.DUALHOOK_BUSINESS_ACCOUNT_ID?.trim();
  const verifyToken = process.env.DUALHOOK_WEBHOOK_VERIFY_TOKEN?.trim();
  const apiVersion = process.env.DUALHOOK_API_VERSION?.trim() || 'v25.0';
  const secret = process.env.DUALHOOK_WEBHOOK_SECRET?.trim() || verifyToken;
  return { provider, key, phoneNumberId, wabaId, verifyToken, apiVersion, secret };
}

export function normalizeWhatsAppPhone(value: string): string {
  const digits = value.replace(/\D/g, '');
  const phone = digits.length === 10 ? `91${digits}` : digits;
  if (!/^[1-9]\d{7,14}$/.test(phone)) throw new Error('Invalid WhatsApp phone number');
  return phone;
}
