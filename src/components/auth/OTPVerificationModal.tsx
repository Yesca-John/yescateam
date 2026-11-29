// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
/* eslint-disable */

 // OTP Verification Modal Component
"use client";

import { useState, useRef, useEffect } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Dialog, DialogPortal, DialogOverlay, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { OTPCodeInput } from './OTPCodeInput';
import { Loader2, Smartphone, MessageSquare, X } from "lucide-react";
import { auth } from "@/lib/firebase/config";
import { signInWithCustomToken } from "firebase/auth";
import {
  initializeRecaptcha,
  sendFirebasePhoneOTP,
  verifyFirebaseSMSCode,
  cleanupRecaptcha,
} from "@/lib/auth/firebase-phone-auth";

interface OTPVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  phoneNumber: string;
  onVerificationSuccess: () => void;
  initialMethod?: "whatsapp" | "sms"; // Optional: default method for OTP verification
}

export function OTPVerificationModal({
  isOpen,
  onClose,
  phoneNumber,
  onVerificationSuccess,
  initialMethod = "whatsapp", // Default to WhatsApp (primary method)
}: OTPVerificationModalProps) {
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(300); // 5 minutes for OTP expiry
  const [resendTimeLeft, setResendTimeLeft] = useState(60); // 1 minute for resend cooldown
  const [canResend, setCanResend] = useState(false);
  const [method, setMethod] = useState<"whatsapp" | "sms">(initialMethod);
  const [isWaitingForFirebaseSMS, setIsWaitingForFirebaseSMS] = useState(initialMethod === "sms");
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const verificationInFlight = useRef(false);
  const [hasInitializedWhatsApp, setHasInitializedWhatsApp] = useState(false);

  // Auto-send WhatsApp OTP when modal opens (WhatsApp is now primary)
  useEffect(() => {
    if (isOpen && method === "whatsapp" && !hasInitializedWhatsApp && !isSending) {
      setHasInitializedWhatsApp(true);
      handleSendWhatsAppOTP();
    }
    
    // Reset state when modal closes
    if (!isOpen) {
      setHasInitializedWhatsApp(false);
      setOtp(["", "", "", "", "", ""]);
      setError(null);
      setIsVerifying(false);
      setIsSending(false);
      setMethod(initialMethod); // Reset to initial method
      setIsWaitingForFirebaseSMS(initialMethod === "sms");
      cleanupRecaptcha();
    }
  }, [isOpen, initialMethod]);

  // Timer countdown for OTP expiry
  useEffect(() => {
    if (!isOpen || timeLeft === 0) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, timeLeft]);

  // Timer countdown for resend cooldown
  useEffect(() => {
    if (!isOpen || resendTimeLeft === 0) return;

    const timer = setInterval(() => {
      setResendTimeLeft((prev) => {
        if (prev <= 1) {
          setCanResend(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, resendTimeLeft]);

  // Cleanup reCAPTCHA on unmount
  useEffect(() => {
    return () => {
      cleanupRecaptcha();
      setHasInitializedWhatsApp(false);
    };
  }, []);

  // Format time as MM:SS
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  // Verify OTP
  const handleVerifyOTP = async (otpValue: string) => {
    if (verificationInFlight.current || isSending || !/^\d{6}$/.test(otpValue)) return;
    verificationInFlight.current = true;
    setIsVerifying(true);
    setError(null);

    try {
      // Firebase SMS Flow - Firebase already authenticated the user
      if (method === "sms" && isWaitingForFirebaseSMS) {
        console.log('🔥 Verifying Firebase SMS code...');
        const firebaseResult = await verifyFirebaseSMSCode(otpValue);
        console.log('✅ Firebase SMS verified and user signed in!');
        setIsWaitingForFirebaseSMS(false);

        // Sync user data to Firestore (Firebase already signed user in)
        const response = await fetch("/api/auth/verify-firebase-sms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone_number: phoneNumber,
            firebase_uid: firebaseResult.uid,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Failed to sync user data");
        }

        console.log("✅ User data synced to Firestore!");

        // Cleanup
        cleanupRecaptcha();

        // Success! User is already signed in via Firebase Phone Auth
        onVerificationSuccess();
        return;
      }

      // WhatsApp OTP Flow - Verify with our backend
      const response = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone_number: phoneNumber,
          otp: otpValue,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Verification failed");
      }

      // Sign in with custom token
      console.log("🔐 Signing in with custom token...");
      await signInWithCustomToken(auth, data.custom_token);
      console.log("✅ User authenticated successfully!");

      // Success!
      onVerificationSuccess();
    } catch (err) {
      console.error("OTP verification error:", err);
      setError(err instanceof Error ? err.message : "Verification failed");
      setOtp(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
    } finally {
      verificationInFlight.current = false;
      setIsVerifying(false);
    }
  };

  // Send WhatsApp OTP
  const handleSendWhatsAppOTP = async () => {
    setIsSending(true);
    setError(null);

    try {
      console.log('📱 Sending WhatsApp OTP...');
      const response = await fetch("/api/auth/send-otp-whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone_number: phoneNumber }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to send WhatsApp OTP");
      }

      console.log('✅ WhatsApp OTP sent successfully');

      // Update UI
      setMethod("whatsapp");
      setIsWaitingForFirebaseSMS(false);
      setTimeLeft(300); // 5 minutes for OTP expiry
      setResendTimeLeft(60); // 1 minute for resend cooldown
      setCanResend(false);
      setOtp(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
    } catch (err) {
      console.error('WhatsApp OTP error:', err);
      setError(err instanceof Error ? err.message : "Failed to send WhatsApp OTP");
    } finally {
      setIsSending(false);
    }
  };

  // Resend OTP (based on current method)
  const handleResend = async () => {
    if (method === "whatsapp") {
      await handleSendWhatsAppOTP();
    } else {
      await handleSwitchToSMS();
    }
  };

  // Switch to SMS using Firebase Phone Auth
  const handleSwitchToSMS = async () => {
    setIsSending(true);
    setError(null);

    try {
      // Step 1: Call our backend to store OTP
      const response = await fetch("/api/auth/send-otp-sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone_number: phoneNumber }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to prepare SMS OTP");
      }

      // Step 2: Initialize Firebase reCAPTCHA
      const recaptchaContainer = document.getElementById('recaptcha-container');
      if (!recaptchaContainer) {
        // Create container if it doesn't exist
        const container = document.createElement('div');
        container.id = 'recaptcha-container';
        document.body.appendChild(container);
      }

      initializeRecaptcha(
        'recaptcha-container',
        () => console.log('reCAPTCHA verified'),
        (error) => {
          console.error('reCAPTCHA error:', error);
          setError('reCAPTCHA verification failed');
        }
      );

      // Step 3: Send SMS via Firebase
      console.log('🔥 Sending Firebase Phone Auth SMS...');
      await sendFirebasePhoneOTP(phoneNumber);
      console.log('✅ Firebase SMS sent successfully');

      // Update UI
      setMethod("sms");
      setIsWaitingForFirebaseSMS(true);
      setTimeLeft(300); // 5 minutes for OTP expiry
      setResendTimeLeft(60); // 1 minute for resend cooldown
      setCanResend(false);
      setOtp(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
    } catch (err) {
      console.error('Firebase SMS error:', err);
      setError(err instanceof Error ? err.message : "Failed to send SMS OTP");
      cleanupRecaptcha();
    } finally {
      setIsSending(false);
    }
  };

  const linkButton =
    "link-quiet justify-center px-2 text-sm disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50";

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogPortal>
        <DialogOverlay className="bg-black/40 backdrop-blur-sm" />
        <DialogPrimitive.Content
          className={[
            "site-font fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] w-full flex-col overflow-y-auto rounded-t-3xl bg-white px-5 pt-7 text-[var(--text)] shadow-[0_-12px_40px_rgb(0_0_0/0.12)] outline-none",
            "pb-[calc(1.5rem+env(safe-area-inset-bottom))]",
            "duration-300 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom",
            "sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[calc(100%-2rem)] sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:p-8 sm:shadow-[0_24px_60px_rgb(0_0_0/0.14)]",
            "sm:data-[state=open]:slide-in-from-bottom-4 sm:data-[state=closed]:slide-out-to-bottom-4 sm:data-[state=open]:fade-in-0 sm:data-[state=closed]:fade-out-0",
          ].join(" ")}
        >
          {/* Grab handle (mobile sheet only) */}
          <span
            aria-hidden
            className="mx-auto -mt-3 mb-5 block h-1 w-10 rounded-full bg-[var(--line-strong)] sm:hidden"
          />

          <div className="text-center">
            <DialogTitle className="font-display text-[1.75rem] leading-tight text-[var(--text-strong)]">
              Verify Phone Number
            </DialogTitle>
            <DialogDescription asChild>
              <div className="mt-3 space-y-3">
                <span
                  className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium ${
                    method === "whatsapp"
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-[var(--paper-deep)] text-[var(--text-strong)]"
                  }`}
                >
                  {method === "whatsapp" ? (
                    <>
                      <svg aria-hidden className="h-4 w-4 text-emerald-600" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
                      </svg>
                      <span>Check Your WhatsApp!</span>
                    </>
                  ) : (
                    <>
                      <Smartphone aria-hidden className="h-4 w-4 text-[var(--ink)]" />
                      <span>Check Your SMS!</span>
                    </>
                  )}
                </span>
                <span className="block text-sm leading-6 text-[var(--quiet)]">
                  Enter the 6-digit code sent to
                  <br />
                  <span className="mt-1 inline-block text-lg font-semibold tracking-wide text-[var(--text-strong)] tabular-nums">
                    {phoneNumber}
                  </span>
                </span>
              </div>
            </DialogDescription>
          </div>

          <div className="mt-7 space-y-5">
            {/* OTP Input */}
            <OTPCodeInput
              value={otp}
              inputRefs={inputRefs}
              onChange={(digits) => { setOtp(digits); setError(null); }}
              onComplete={handleVerifyOTP}
              disabled={isVerifying || isSending}
            />

            {/* Error Message */}
            {error && (
              <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-center text-sm leading-6 text-red-700">
                {error}
              </div>
            )}

            {/* Timer */}
            <p className="text-center text-sm text-[var(--quiet)]">
              {timeLeft > 0 ? (
                <>
                  Code expires in{" "}
                  <span className="font-semibold tabular-nums text-[var(--text-strong)]">
                    {formatTime(timeLeft)}
                  </span>
                </>
              ) : (
                <span className="text-red-700">Code expired</span>
              )}
            </p>

            {/* Verify Button */}
            <button
              type="button"
              onClick={() => handleVerifyOTP(otp.join(""))}
              disabled={otp.some((d) => !d) || isVerifying}
              className="btn-dark min-h-12 w-full justify-center text-base disabled:pointer-events-none disabled:opacity-40"
            >
              {isVerifying ? (
                <>
                  <Loader2 aria-hidden className="h-5 w-5 animate-spin motion-reduce:animate-none" />
                  Verifying...
                </>
              ) : (
                "Verify OTP"
              )}
            </button>

            {/* Resend & SMS Options */}
            <div className="flex flex-col items-center gap-x-6 sm:flex-row sm:flex-wrap sm:justify-center">
              <button
                type="button"
                onClick={handleResend}
                disabled={!canResend || isSending}
                className={linkButton}
              >
                {isSending ? (
                  <>
                    <Loader2 aria-hidden className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                    Sending...
                  </>
                ) : canResend ? (
                  <>
                    <MessageSquare aria-hidden className="h-4 w-4" />
                    Resend OTP
                  </>
                ) : (
                  <>
                    <MessageSquare aria-hidden className="h-4 w-4" />
                    <span className="tabular-nums">Resend in {resendTimeLeft}s</span>
                  </>
                )}
              </button>

              {method === "whatsapp" && (
                <button
                  type="button"
                  onClick={handleSwitchToSMS}
                  disabled={isSending}
                  className={linkButton}
                >
                  {isSending ? (
                    <>
                      <Loader2 aria-hidden className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Smartphone aria-hidden className="h-4 w-4" />
                      Send via SMS Instead
                    </>
                  )}
                </button>
              )}

              {method === "sms" && (
                <button
                  type="button"
                  onClick={handleSendWhatsAppOTP}
                  disabled={isSending}
                  className={linkButton}
                >
                  {isSending ? (
                    <>
                      <Loader2 aria-hidden className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <MessageSquare aria-hidden className="h-4 w-4" />
                      Send via WhatsApp Instead
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          <DialogPrimitive.Close className="absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--quiet)] transition-colors hover:bg-[var(--paper-deep)] hover:text-[var(--text-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-strong)] sm:right-4 sm:top-4">
            <X aria-hidden className="h-5 w-5" />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
