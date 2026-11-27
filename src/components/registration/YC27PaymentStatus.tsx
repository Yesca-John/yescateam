'use client';

import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '@/lib/firebase/config';
import { OTPVerificationModal } from '@/components/auth/OTPVerificationModal';
import { YC27PaymentPanel } from './YC27PaymentPanel';
import type { YC27PaymentView } from '@/lib/registration/yc27-payment-types';

export function YC27PaymentStatus({
  draftId,
  orderId,
  autoStart,
}: {
  draftId: string;
  orderId: string;
  autoStart: boolean;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [phone, setPhone] = useState('');
  const [verifyPhone, setVerifyPhone] = useState<string | null>(null);
  const [verifyAgain, setVerifyAgain] = useState(false);
  useEffect(
    () =>
      onAuthStateChanged(auth, (current) => {
        setUser(current);
        setReady(true);
      }),
    [],
  );

  const call = useCallback(
    async (path: string, body: unknown): Promise<YC27PaymentView> => {
      if (!user)
        throw new Error('Please verify your phone to view this registration.');
      const response = await fetch(`/api/camps/YC27/payments${path}`, {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${await user.getIdToken()}`,
        },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(
          result.error || 'Payment could not be checked. Please try again.',
        );
      return result;
    },
    [user],
  );
  const load = useCallback(
    () =>
      call('/status', draftId ? { draft_id: draftId } : { order_id: orderId }),
    [call, draftId, orderId],
  );
  const start = useCallback((id: string) => call('', { draft_id: id }), [call]);
  const openCheckout = useCallback((url: string) => {
    const target = new URL(url);
    if (
      target.protocol !== 'https:' ||
      !(
        target.hostname === 'phonepe.com' ||
        target.hostname.endsWith('.phonepe.com')
      )
    )
      throw new Error('Invalid PhonePe checkout URL.');
    window.location.assign(target.href);
  }, []);

  return (
    <main className="min-h-screen bg-[#fff8f3] px-4 pb-16 pt-28 sm:pt-36">
      {ready && user && !verifyAgain ? (
        <>
          <YC27PaymentPanel
            load={load}
            start={start}
            openCheckout={openCheckout}
            autoStart={autoStart}
          />
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => setVerifyAgain(true)}
              className="min-h-12 px-4 text-sm text-[#8b1a1a] underline underline-offset-4"
            >
              Verify the registration phone again
            </button>
          </div>
        </>
      ) : (
        <section className="mx-auto max-w-lg rounded-3xl border border-[#ead6ca] bg-white p-6 text-[#3d211a] sm:p-10">
          <h1 className="text-3xl font-bold">Your YC27 payment</h1>
          {!ready ? (
            <p role="status" className="mt-4">
              Loading your session…
            </p>
          ) : (
            <form
              className="mt-6 space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (/^[6-9]\d{9}$/.test(phone)) setVerifyPhone(`+91${phone}`);
              }}
            >
              <p className="text-sm leading-6">
                Verify the phone number used for this registration to view your
                payment and confirmation.
              </p>
              <label
                className="block text-sm font-semibold"
                htmlFor="payment-phone"
              >
                Mobile number
              </label>
              <input
                id="payment-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                required
                pattern="[6-9][0-9]{9}"
                maxLength={10}
                value={phone}
                onChange={(event) =>
                  setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))
                }
                className="min-h-12 w-full rounded-xl border border-[#ead6ca] px-4 focus-visible:outline-2 focus-visible:outline-[#8b1a1a]"
              />
              <button
                type="submit"
                className="min-h-12 rounded-full bg-[#8b1a1a] px-6 font-semibold text-white"
              >
                Verify phone
              </button>
            </form>
          )}
        </section>
      )}
      {verifyPhone && (
        <OTPVerificationModal
          isOpen
          phoneNumber={verifyPhone}
          onClose={() => setVerifyPhone(null)}
          onVerificationSuccess={() => {
            setVerifyPhone(null);
            setUser(auth.currentUser);
            setVerifyAgain(false);
          }}
        />
      )}
    </main>
  );
}
