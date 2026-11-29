import { adminDb } from '@/lib/firebase/admin';
import { normalizeWhatsAppPhone, whatsappConfig } from './config';

// YC27 confirmation on the Dualhook WhatsApp number.
// Approved template (en, UTILITY):
//   "Your Youth camp 2027 registration is Successful.
//    Name: {{1}}
//    Member ID: {{2}}
//    YESCA TEAM"
const TEMPLATE = process.env.YC27_WHATSAPP_CONFIRMATION_TEMPLATE?.trim() || 'registeration_success2';
const LANGUAGE = process.env.YC27_WHATSAPP_CONFIRMATION_LANGUAGE?.trim() || 'en';

/**
 * Sends the YC27 confirmation for a completed order, exactly once.
 *
 * A marker document is created in a transaction before sending, so duplicate
 * callbacks, polling and parallel tabs can never send twice. Never throws: a
 * failed message must not affect the registration, which is already saved.
 */
export async function notifyYC27Confirmation(orderId: string): Promise<void> {
  const config = whatsappConfig();
  if (!config.key || !config.phoneNumberId) return;
  try {
    const order = (await adminDb.collection('camps/YC27/payments').doc(orderId).get()).data();
    if (order?.status !== 'completed' || typeof order.registration_id !== 'string') return;
    const registrationId = order.registration_id as string;
    const registration = (
      await adminDb.collection('camps/YC27/registrations').doc(registrationId).get()
    ).data();
    if (!registration) return;

    const markerRef = adminDb.collection('camps/YC27/notifications').doc(registrationId);
    const claimed = await adminDb.runTransaction(async (tx) => {
      if ((await tx.get(markerRef)).exists) return false;
      tx.create(markerRef, {
        channel: 'whatsapp',
        template: TEMPLATE,
        order_id: orderId,
        status: 'sending',
        created_at: Date.now(),
      });
      return true;
    });
    if (!claimed) return;

    const phone = normalizeWhatsAppPhone(String(registration.phone_number || ''));
    const name = String(registration.full_name || '').trim().slice(0, 60) || 'Friend';
    const memberId = String(registration.member_id || '');

    const response = await fetch(
      `https://api.dualhook.com/${config.apiVersion}/${config.phoneNumberId}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: phone,
          type: 'template',
          template: {
            name: TEMPLATE,
            language: { code: LANGUAGE },
            components: [
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: name },
                  { type: 'text', text: memberId },
                ],
              },
            ],
          },
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      },
    );
    const data = await response.json().catch(() => null);
    const messageId = data?.messages?.[0]?.id;
    await markerRef.update(
      response.ok && typeof messageId === 'string'
        ? { status: 'sent', provider_message_id: messageId, sent_at: Date.now() }
        : {
            // Kept for staff follow-up; never retried automatically.
            status: 'failed',
            error_code: String(data?.error?.code ?? response.status).slice(0, 40),
            failed_at: Date.now(),
          },
    );
  } catch {
    console.error('[yc27] WhatsApp confirmation could not be sent');
  }
}
