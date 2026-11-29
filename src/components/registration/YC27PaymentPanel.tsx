'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock3,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { YC27SuccessPass } from './YC27SuccessPass';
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
  const tone = loading
    ? 'neutral'
    : confirmed
      ? 'success'
      : failed
        ? 'failure'
        : review || pending
          ? 'pending'
          : 'neutral';
  const StatusIcon = loading
    ? Loader2
    : confirmed
      ? CheckCircle2
      : failed
        ? XCircle
        : review
          ? ShieldAlert
          : pending
            ? Clock3
            : ShieldCheck;
  const toneCircle = {
    neutral: 'bg-[var(--paper-deep)] text-[var(--ink)]',
    success: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
    pending: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
    failure: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  }[tone];
  const toneNote = {
    neutral: 'bg-[var(--paper)] text-[var(--text)]',
    success: 'border border-emerald-200 bg-emerald-50 text-emerald-800',
    pending: 'border border-amber-200 bg-amber-50 text-amber-900',
    failure: 'border border-red-200 bg-red-50 text-red-800',
  }[tone];
  return (
    <div className="mx-auto w-full max-w-xl">
    {confirmed && view && (
      <YC27SuccessPass
        fullName={view.full_name}
        memberId={view.member_id}
        registrationId={view.registration_id}
        registrationType={view.registration_type}
      />
    )}
    <section className={`card w-full p-6 text-[var(--text)] sm:p-9 ${confirmed ? 'mt-6' : ''}`}>
      {confirmed ? (
        <h2 className="font-display text-2xl text-[var(--text-strong)]">
          Your receipt
        </h2>
      ) : (
      <div className="flex flex-col items-start gap-5">
        <span
          className={`inline-flex size-14 shrink-0 items-center justify-center rounded-full ${toneCircle}`}
        >
          <StatusIcon
            aria-hidden
            className={`size-7 ${loading ? 'animate-spin motion-reduce:animate-none' : ''}`}
          />
        </span>
        <div>
          <p className="eyebrow">YESCA · YC27</p>
          <h1 className="mt-2 font-display text-[2rem] leading-[1.1] tracking-[-0.01em] text-[var(--text-strong)] sm:text-[2.5rem]">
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
          <p className="mt-3 text-sm leading-6 text-[var(--quiet)]">
            {YC27_CAMP.dateLabel} · {YC27_CAMP.venue}, Kurnool
          </p>
        </div>
      </div>
      )}
      {loading && (
        <p
          role="status"
          className="mt-8 flex items-center gap-3 text-sm text-[var(--quiet)]"
        >
          <Loader2
            aria-hidden
            className="size-4 animate-spin motion-reduce:animate-none"
          />
          Loading your saved details…
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="mt-6 rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700"
        >
          {error}
        </p>
      )}
      {view && (
        <div className="mt-8 space-y-6">
          <div className={confirmed ? 'hidden' : ''}>
            <p className="detail-label">Registered name</p>
            <p className="mt-1 break-words text-xl font-medium text-[var(--text-strong)]">
              {view.full_name}
            </p>
          </div>
          <dl className="divide-y divide-[var(--line)] border-y border-[var(--line)] text-sm">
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
              strong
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
              <Row name="Payment reference" value={view.order_id} mono />
            )}
          </dl>
          <div
            aria-live="polite"
            className={`rounded-2xl px-4 py-3.5 text-sm leading-6 ${toneNote}`}
          >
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
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              {view.can_retry && view.checkout_open && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void pay(view.draft_id)}
                  className="btn-dark min-h-12 w-full justify-center disabled:pointer-events-none disabled:opacity-50 sm:w-auto"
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
                  className="btn-dark min-h-12 w-full justify-center disabled:pointer-events-none disabled:opacity-50 sm:w-auto"
                >
                  Continue existing payment
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => void refresh()}
                className="btn-outline min-h-12 w-full justify-center disabled:pointer-events-none disabled:opacity-50 sm:w-auto"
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
          className="btn-outline mt-6 min-h-12 w-full justify-center sm:w-auto"
        >
          Try again
        </button>
      )}
      <div className="mt-8 border-t border-[var(--line)] pt-6 text-sm leading-6 text-[var(--quiet)]">
        <p>
          Need help? Call{' '}
          <a
            className="font-medium text-[var(--ink)] underline decoration-[var(--ink)]/30 underline-offset-4 hover:decoration-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-strong)]"
            href={`tel:${YC27_CAMP.contact.phones[0]}`}
          >
            {YC27_CAMP.contact.phoneLabels[0]}
          </a>{' '}
          or email{' '}
          <a
            className="break-all font-medium text-[var(--ink)] underline decoration-[var(--ink)]/30 underline-offset-4 hover:decoration-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-strong)]"
            href={`mailto:${YC27_CAMP.contact.email}`}
          >
            {YC27_CAMP.contact.email}
          </a>
        </p>
        <Link className="link-quiet mt-2" href="/">
          Back to camp
        </Link>
      </div>
    </section>
    </div>
  );
}
function Row({
  name,
  value,
  strong = false,
  mono = false,
}: {
  name: string;
  value: string;
  strong?: boolean;
  mono?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3">
      <dt className="text-[var(--quiet)]">{name}</dt>
      <dd
        className={`min-w-0 max-w-full break-all tabular-nums text-[var(--text-strong)] ${
          strong ? 'font-display text-lg' : 'font-medium'
        } ${mono ? 'font-mono text-xs' : ''}`}
      >
        {value}
      </dd>
    </div>
  );
}
