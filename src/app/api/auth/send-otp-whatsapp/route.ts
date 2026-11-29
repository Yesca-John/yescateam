// Send OTP via WhatsApp API Route
import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';
import { generateOTP, hashOTP, formatPhoneNumber, isValidIndianPhone } from '@/lib/auth/otp-utils';
import { sendWhatsAppOTPWithTemplate } from '@/lib/whatsapp/send-otp';

const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes

export async function POST(request: NextRequest) {
  try {
    const { phone_number } = await request.json();

    // Validate phone number
    if (!phone_number || !isValidIndianPhone(phone_number)) {
      return NextResponse.json(
        { error: 'Invalid Indian phone number. Must be 10 digits starting with 6-9.' },
        { status: 400 }
      );
    }

    const formattedPhone = formatPhoneNumber(phone_number);
    const timestamp = Date.now();
    const started = performance.now();

    const otpRef = adminDb.collection('otp_verifications').doc(formattedPhone);

    // RATE LIMITING DISABLED
    // if (otpDoc.exists) {
    //   const data = otpDoc.data()!;
    //   const hourAgo = timestamp - (60 * 60 * 1000);
    //   
    //   // Count requests in last hour
    //   const recentRequests = data.request_history?.filter((t: number) => t > hourAgo).length || 0;
    //   
    //   if (recentRequests >= MAX_OTP_REQUESTS_PER_HOUR) {
    //     return NextResponse.json(
    //       { error: 'Too many OTP requests. Please try again after an hour.' },
    //       { status: 429 }
    //     );
    //   }

    //   // Check if there's a recent unexpired OTP
    //   if (data.expires_at && data.expires_at > timestamp && !data.verified) {
    //     const remainingTime = Math.ceil((data.expires_at - timestamp) / 1000);
    //     return NextResponse.json(
    //       { 
    //         error: `Please wait ${remainingTime} seconds before requesting a new OTP.`,
    //         remainingTime 
    //       },
    //       { status: 429 }
    //     );
    //   }
    // }

    const otp = generateOTP();

    // Get IP for tracking
    const ip = request.headers.get('x-forwarded-for') ||
               request.headers.get('x-real-ip') ||
               'unknown';

    // Saving the hashed code and sending the WhatsApp message run at the same
    // time, so the user waits for the slower of the two rather than both
    // added together. Both finish before we respond, so the code is always
    // stored before anyone can submit it.
    const store = (async () => {
      const t = performance.now();
      const hashedOTP = await hashOTP(otp);
      // Replaces any previous code for this phone, as before.
      await otpRef.set({
        otp: hashedOTP,
        phone_number: formattedPhone,
        method: 'whatsapp',
        verified: false,
        attempts: 0,
        created_at: timestamp,
        expires_at: timestamp + OTP_EXPIRY_MS,
        ip_address: ip,
        request_history: [timestamp],
      });
      return performance.now() - t;
    })();
    const send = (async () => {
      const t = performance.now();
      const result = await sendWhatsAppOTPWithTemplate(formattedPhone, otp);
      return { result, ms: performance.now() - t };
    })();
    const [storeMs, { result: whatsappResult, ms: sendMs }] = await Promise.all([store, send]);
    console.log(
      `[otp] whatsapp ${Math.round(sendMs)}ms · store ${Math.round(storeMs)}ms · total ${Math.round(performance.now() - started)}ms · ok=${whatsappResult.success}`,
    );

    if (!whatsappResult.success) {
      console.error('Failed to send WhatsApp OTP:', whatsappResult.error);
      
      // Delete the OTP record if WhatsApp sending failed
      await otpRef.delete();
      
      return NextResponse.json(
        { 
          error: 'Failed to send OTP via WhatsApp',
          details: whatsappResult.error,
          suggestion: 'Please try SMS instead or contact support'
        },
        { status: 500 }
      );
    }

    console.log(`✅ WhatsApp OTP sent successfully! Message ID: ${whatsappResult.messageId}`);

    return NextResponse.json({
      success: true,
      message: 'OTP sent via WhatsApp',
      phone_number: formattedPhone,
      expires_in: OTP_EXPIRY_MS / 1000, // seconds
      message_id: whatsappResult.messageId,
    });

  } catch (error) {
    console.error('Send WhatsApp OTP error:', error);
    return NextResponse.json(
      { 
        error: 'Failed to send OTP', 
        details: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500 }
    );
  }
}
