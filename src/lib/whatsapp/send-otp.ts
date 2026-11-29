// WhatsApp OTP, sent from the YESCA Dualhook WhatsApp number (DUALHOOK_* in
// .env.local). OTP messages are sent directly and never recorded in the admin
// inbox, so codes are not stored anywhere readable.
import { normalizeWhatsAppPhone, whatsappConfig } from './config';

// Approved AUTHENTICATION template on the Dualhook account:
//   "*{{1}}* is your verification code. For your security, do not share this code."
//   footer "Expires in 10 minutes." + "Copy code" URL button (code as parameter).
const OTP_TEMPLATE_NAME = process.env.WHATSAPP_TEMPLATE_NAME?.trim() || 'otp_auth';
const OTP_TEMPLATE_LANGUAGE = process.env.WHATSAPP_TEMPLATE_LANGUAGE?.trim() || 'en_US';

interface WhatsAppOTPResponse {
  success: boolean;
  messageId?: string;
  error?: string;
}

/** Sends the OTP with the approved authentication template via Dualhook. */
export async function sendWhatsAppOTPWithTemplate(
  phoneNumber: string,
  otp: string,
  templateName: string = OTP_TEMPLATE_NAME,
): Promise<WhatsAppOTPResponse> {
  try {
    const config = whatsappConfig();
    if (!config.key || !config.phoneNumberId) {
      throw new Error('WhatsApp (Dualhook) is not configured');
    }
    if (!/^\d{4,8}$/.test(otp)) throw new Error('Invalid OTP');
    const to = normalizeWhatsAppPhone(phoneNumber);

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
          to,
          type: 'template',
          template: {
            name: templateName,
            language: { code: OTP_TEMPLATE_LANGUAGE },
            components: [
              { type: 'body', parameters: [{ type: 'text', text: otp }] },
              {
                type: 'button',
                sub_type: 'url',
                index: '0',
                parameters: [{ type: 'text', text: otp }],
              },
            ],
          },
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      },
    );
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      // Never log the payload: it contains the code.
      const code = data?.error?.code;
      throw new Error(
        code ? `WhatsApp rejected the OTP (${String(code).slice(0, 40)})` : 'WhatsApp rejected the OTP',
      );
    }
    const messageId = data?.messages?.[0]?.id;
    return { success: true, messageId: typeof messageId === 'string' ? messageId : undefined };
  } catch (error) {
    console.error('[whatsapp] OTP send failed:', error instanceof Error ? error.message : 'unknown');
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/** Kept for existing callers; OTPs always use the approved template. */
export async function sendWhatsAppOTP(phoneNumber: string, otp: string) {
  return sendWhatsAppOTPWithTemplate(phoneNumber, otp);
}
