'use client';

import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '@/lib/firebase/config';
import { Loader2, Smartphone } from 'lucide-react';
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
    <main className="site-paper flex min-h-screen flex-col pt-8 sm:pt-12">
      <div className="flex-1 px-4">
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
                className="link-quiet px-4 text-sm"
              >
                Verify the registration phone again
              </button>
            </div>
          </>
        ) : (
          <section className="card mx-auto w-full max-w-xl p-6 text-[var(--text)] sm:p-9">
            <span className="inline-flex size-14 items-center justify-center rounded-full bg-[var(--paper-deep)] text-[var(--ink)]">
              <Smartphone aria-hidden className="size-7" />
            </span>
            <p className="eyebrow mt-5">YESCA · YC27</p>
            <h1 className="mt-2 font-display text-[2rem] leading-[1.1] tracking-[-0.01em] text-[var(--text-strong)] sm:text-[2.5rem]">
              Your YC27 payment
            </h1>
            {!ready ? (
              <p
                role="status"
                className="mt-6 flex items-center gap-3 text-sm text-[var(--quiet)]"
              >
                <Loader2
                  aria-hidden
                  className="size-4 animate-spin motion-reduce:animate-none"
                />
                Loading your session…
              </p>
            ) : (
              <form
                className="mt-4 space-y-5"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (/^[6-9]\d{9}$/.test(phone)) setVerifyPhone(`+91${phone}`);
                }}
              >
                <p className="text-sm leading-6 text-[var(--text)]">
                  Verify the phone number used for this registration to view your
                  payment and confirmation.
                </p>
                <div>
                  <label
                    className="mb-2 block text-sm font-medium text-[var(--text-strong)]"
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
                    placeholder="10-digit mobile number"
                    className="min-h-14 w-full rounded-2xl border border-[var(--line)] bg-white px-4 text-lg tracking-wide text-[var(--text-strong)] tabular-nums outline-none transition-[border-color,box-shadow] placeholder:text-base placeholder:tracking-normal placeholder:text-[var(--quiet)] focus-visible:border-[var(--text-strong)] focus-visible:ring-4 focus-visible:ring-black/5"
                  />
                </div>
                <button
                  type="submit"
                  className="btn-dark min-h-12 w-full justify-center sm:w-auto"
                >
                  Verify phone
                </button>
              </form>
            )}
          </section>
        )}
      </div>
      <div aria-hidden className="relative mt-12 h-[200px] sm:h-[280px]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/art/hero-footsteps.webp"
          alt=""
          aria-hidden
          className="absolute inset-0 h-full w-full object-cover object-bottom"
          style={{
            maskImage: 'linear-gradient(to bottom, transparent, #000 45%)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 45%)',
          }}
        />
      </div>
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
