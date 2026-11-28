'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { formatRupees, YC27_CAMP } from '@/lib/camps/yc27';
import type { YC27PaymentView } from '@/lib/registration/yc27-payment-types';

export interface YC27PaymentPanelProps {
  load: () => Promise<YC27PaymentView>;
  start: (draftId: string) => Promise<YC27PaymentView>;
  openCheckout: (url: string) => void;
  autoStart?: boolean;
}

export function YC27PaymentPanel({
  load,
  start,
  openCheckout,
  autoStart = false,
}: YC27PaymentPanelProps) {
  const [view, setView] = useState<YC27PaymentView | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const autoStarted = useRef(false);
  const actionBusy = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const next = await load();
      setView(next);
      setError('');
      return next;
    } catch (issue) {
      setError(
        issue instanceof Error
          ? issue.message
          : 'Payment could not be checked. Please try again.',
      );
      return null;
    } finally {
      setLoading(false);
    }
  }, [load]);

  const pay = useCallback(
    async (draftId: string) => {
      if (actionBusy.current) return;
      actionBusy.current = true;
      setBusy(true);
      setError('');
      try {
        const next = await start(draftId);
        setView(next);
        if (
          next.status !== 'confirmed' &&
          next.status !== 'review_required' &&
          next.redirect_url &&
          next.payment_status === 'pending'
        )
          openCheckout(next.redirect_url);
      } catch (issue) {
        setError(
          issue instanceof Error
            ? issue.message
            : 'Payment could not be started. Check the status before trying again.',
        );
        await refresh();
      } finally {
        actionBusy.current = false;
        setBusy(false);
      }
    },
    [start, openCheckout, refresh],
  );

  useEffect(() => {
    let active = true;
    void refresh().then((next) => {
      if (
        active &&
        autoStart &&
        !autoStarted.current &&
        next?.payment_status === 'not_started' &&
        next.checkout_open
      ) {
        autoStarted.current = true;
        void pay(next.draft_id);
      }
    });
    return () => {
      active = false;
    };
  }, [refresh, pay, autoStart]);

  const needsPolling =
    view?.status === 'payment_pending' &&
    view.payment_status !== 'review_required';
  useEffect(() => {
    if (!needsPolling) return;
    let checks = 0;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (++checks > 20) {
        window.clearInterval(timer);
        return;
      }
      void refresh();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [needsPolling, refresh]);

  const confirmed = view?.status === 'confirmed';
  const review = view?.status === 'review_required';
  const pending = view?.status === 'payment_pending';
  const failed = view?.payment_status === 'failed';
  return (
    <section className="mx-auto w-full max-w-2xl rounded-3xl border border-[#ead6ca] bg-white p-6 shadow-sm sm:p-10">
      <div className="mb-6 flex items-center gap-3 text-[#8b1a1a]">
        {confirmed ? (
          <CheckCircle2 aria-hidden className="size-8" />
        ) : (
          <ShieldCheck aria-hidden className="size-8" />
        )}
        <span className="text-sm font-semibold tracking-widest">
          YESCA · YC27
        </span>
      </div>
      <h1 className="text-3xl font-bold tracking-tight text-[#3d211a] sm:text-4xl">
        {loading
          ? 'Checking your registration'
          : confirmed
            ? 'You’re registered for YC27'
            : review
              ? 'Our team will check your payment'
              : failed
                ? 'Payment was not completed'
                : pending
                  ? 'Confirming your payment'
                  : 'Your YC27 registration'}
      </h1>
      <p className="mt-3 text-sm leading-6 text-[#79584b]">
        {YC27_CAMP.dateLabel} · {YC27_CAMP.venue}, Kurnool
      </p>
      {loading && (
        <p
          role="status"
          className="mt-8 flex items-center gap-3 text-[#79584b]"
        >
          <Loader2
            aria-hidden
            className="size-5 animate-spin motion-reduce:animate-none"
          />
          Loading your saved details…
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-800"
        >
          {error}
        </p>
      )}
      {view && (
        <div className="mt-8 space-y-6">
          <p className="break-words text-xl font-semibold text-[#3d211a]">
            {view.full_name}
          </p>
          <dl className="space-y-3 rounded-2xl bg-[#fff8f3] p-5 text-sm text-[#3d211a]">
            <Row
              name="Registration"
              value={
                YC27_CAMP.registration.categories[view.registration_type].title
              }
            />
            <Row
              name="Minimum fee"
              value={formatRupees(view.fee_paise / 100)}
            />
            <Row
              name="Additional contribution"
              value={formatRupees(view.extra_contribution_paise / 100)}
            />
            <Row
              name={confirmed ? 'Amount paid' : 'Total'}
              value={formatRupees(view.total_paise / 100)}
            />
            {confirmed && (
              <>
                <Row name="Member ID" value={view.member_id || '—'} />
                <Row
                  name="Registration ID"
                  value={view.registration_id || '—'}
                />
              </>
            )}
            {view.order_id && (
              <Row name="Payment reference" value={view.order_id} />
            )}
          </dl>
          <div aria-live="polite" className="text-sm leading-6 text-[#79584b]">
            {confirmed ? (
              <p>
                Your payment is verified and your place is confirmed. Keep your
                member ID and registration ID for check-in.
              </p>
            ) : review ? (
              <p>
                Please contact the camp team with the payment reference below.
                Do not pay again while we check it.
              </p>
            ) : failed ? (
              <p>
                PhonePe has reported that this payment failed. You can try again
                using your saved registration details.
              </p>
            ) : pending ? (
              <p>
                {view.warning ||
                  'We’re waiting for PhonePe to confirm the payment. If money was debited, please wait and check the status. Do not start another payment.'}
              </p>
            ) : (
              <p>
                Your details have been saved. Payment is required to confirm
                your place.
              </p>
            )}
            {view.registration_type === 'faithbox' && (
              <p className="mt-3">
                Please bring your Faithbox. Our staff will confirm and collect
                it at camp.
              </p>
            )}
            {view.payment_status === 'duplicate_paid' && (
              <p className="mt-3 font-semibold">
                An additional payment needs review. Contact our team with this
                reference.
              </p>
            )}
          </div>
          {!confirmed && !review && (
            <div className="flex flex-col gap-3 sm:flex-row">
              {view.can_retry && view.checkout_open && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void pay(view.draft_id)}
                  className="min-h-12 rounded-full bg-[#8b1a1a] px-6 font-semibold text-white hover:bg-[#6d1717] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8b1a1a] disabled:opacity-60"
                >
                  {busy
                    ? 'Opening PhonePe…'
                    : `Pay ${formatRupees(view.total_paise / 100)} with PhonePe`}
                </button>
              )}
              {pending && view.redirect_url && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openCheckout(view.redirect_url!)}
                  className="min-h-12 rounded-full border border-[#8b1a1a] px-6 font-semibold text-[#8b1a1a] hover:bg-[#fff8f3] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8b1a1a]"
                >
                  Continue existing payment
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => void refresh()}
                className="min-h-12 rounded-full border border-[#ead6ca] px-6 font-semibold text-[#3d211a] hover:bg-[#fff8f3] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8b1a1a]"
              >
                Check payment status
              </button>
            </div>
          )}
        </div>
      )}
      {!view && !loading && (
        <button
          type="button"
          onClick={() => void refresh()}
          className="mt-6 min-h-12 rounded-full border border-[#ead6ca] px-6 text-[#3d211a]"
        >
          Try again
        </button>
      )}
      <div className="mt-8 border-t border-[#ead6ca] pt-6 text-sm leading-6 text-[#79584b]">
        Need help?{' '}
        <a
          className="font-semibold text-[#8b1a1a] underline underline-offset-4"
          href={`tel:${YC27_CAMP.contact.phones[0]}`}
        >
          {YC27_CAMP.contact.phoneLabels[0]}
        </a>
        <br />
        <Link
          className="mt-4 inline-block underline underline-offset-4"
          href="/home"
        >
          Back to camp
        </Link>
      </div>
    </section>
  );
}
function Row({ name, value }: { name: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-6 gap-y-1">
      <dt>{name}</dt>
      <dd className="min-w-0 max-w-full break-all font-semibold tabular-nums">
        {value}
      </dd>
    </div>
  );
}
