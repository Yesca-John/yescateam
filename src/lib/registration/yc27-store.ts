import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { adminDb } from '@/lib/firebase/admin';
import { notifyYC27Confirmation } from '@/lib/whatsapp/yc27-confirmation';
import { YC27_CAMP } from '@/lib/camps/yc27';
import {
  contributionBreakdown,
  normalizeMemberName,
  yc27DetailsSchema,
  type YC27Details,
} from './yc27';
import {
  YC27Error,
  requireYC27Checkout,
  yc27CheckoutOpen,
  type YC27Actor,
} from './yc27-access';
import {
  createYC27PhonePeOrder,
  getYC27PhonePeStatus,
  phonePeVersion,
  type PhonePeVersion,
  type VerifiedPhonePeStatus,
} from '@/lib/payment/yc27-phonepe';

const base = 'camps/YC27';
const collection = (name: string) => adminDb.collection(`${base}/${name}`);
const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex');
const timestamp = () => new Date().toISOString();
const memberIdSchema = z.string().regex(/^YESCA\d{4,10}$/);
const draftIdSchema = z.string().uuid();
export const yc27OrderIdSchema = z.string().regex(/^YC27_[a-f0-9]{32}$/);
const submissionSchema = z.object({
  camp_id: z.literal('YC27'),
  member_id: memberIdSchema.nullable(),
  registration_type: z.enum(['normal', 'faithbox']),
  details: yc27DetailsSchema,
  extra_contribution_paise: z
    .number()
    .int()
    .min(0)
    .max(YC27_CAMP.registration.maximumTotal * 100)
    .refine((value) => value % 100 === 0),
  faithbox_declared: z.boolean(),
});

type DraftState = 'draft' | 'payment_pending' | 'confirmed' | 'review_required';
type OrderState =
  | 'initiating'
  | 'pending'
  | 'unknown'
  | 'failed'
  | 'completed'
  | 'review_required'
  | 'duplicate_paid';
interface Draft {
  draft_id: string;
  owner_uid: string;
  verified_phone: string;
  member_id: string | null;
  identity_key: string;
  details: YC27Details;
  registration_type: 'normal' | 'faithbox';
  fee_paise: number;
  extra_contribution_paise: number;
  total_paise: number;
  faithbox_declared: boolean;
  member_link_review_required: boolean;
  status: DraftState;
  active_order_id: string | null;
  registration_id: string | null;
  created_at: string;
  updated_at: string;
}
interface Order {
  merchant_order_id: string;
  draft_id: string;
  owner_uid: string;
  gateway_version: PhonePeVersion;
  gateway_merchant: string;
  provider_order_id: string | null;
  total_paise: number;
  status: OrderState;
  redirect_url: string | null;
  created_at: string;
  updated_at: string;
  last_checked_at?: number;
  check_lease_until?: number;
  registration_id?: string;
  member_id?: string;
  failure_code?: string;
}
const strings = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
const samePhone = (stored: unknown, phone: string) =>
  stored === phone || stored === `+91${phone}`;

// Saved form data is immutable while a payment may still complete. Edits resume only
// after the gateway has positively reported that the active order failed.
export async function saveYC27Draft(actor: YC27Actor, input: unknown) {
  requireYC27Checkout();
  const parsed = submissionSchema.safeParse(input);
  if (!parsed.success)
    throw new YC27Error('Please check your registration details.');
  const data = parsed.data;
  if (data.details.phone_number !== actor.phone)
    throw new YC27Error('Please verify the phone number in this form.', 403);
  if (data.registration_type === 'faithbox' && !data.faithbox_declared)
    throw new YC27Error('Please confirm that you have a Faithbox.');
  if (
    data.extra_contribution_paise / 100 +
      YC27_CAMP.registration.categories[data.registration_type].minimum >
    YC27_CAMP.registration.maximumTotal
  )
    throw new YC27Error('The total contribution exceeds the allowed limit.');
  const money = contributionBreakdown(
    data.registration_type,
    data.extra_contribution_paise / 100,
  );
  const identityKey = hash(
    data.member_id
      ? `member:${data.member_id}`
      : `new:${actor.phone}:${normalizeMemberName(data.details.full_name)}`,
  );
  const claimRef = collection('registration_claims').doc(identityKey);
  const freshId = randomUUID();
  return adminDb.runTransaction(async (tx) => {
    const claim = await tx.get(claimRef);
    const draftRef = collection('registration_drafts').doc(
      claim.data()?.draft_id || freshId,
    );
    const saved = await tx.get(draftRef);
    const existing = saved.data() as Draft | undefined;
    if (existing && existing.owner_uid !== actor.uid)
      throw new YC27Error(
        'This attendee already has a YC27 registration in progress. Please contact the camp team.',
        409,
      );
    if (
      existing &&
      (existing.status !== 'draft' ||
        existing.active_order_id ||
        existing.registration_id)
    )
      return publicDraft(existing);
    if (data.member_id) {
      const member = await tx.get(
        adminDb.collection('members').doc(data.member_id),
      );
      if (
        !member.exists ||
        !samePhone(member.data()?.phone_number, actor.phone)
      )
        throw new YC27Error(
          'Please select a profile linked to your verified phone.',
          403,
        );
      if (!data.details.dob && member.data()?.dob)
        throw new YC27Error(
          'Please keep or correct your saved date of birth before paying.',
        );
      const registered = await tx.get(
        collection('registrations').doc(`YC27-${data.member_id}`),
      );
      // Also protect against YC27 records imported through a different ID scheme.
      const previous = await tx.get(
        collection('registrations')
          .where('member_id', '==', data.member_id)
          .limit(1),
      );
      if (registered.exists || !previous.empty) {
        const paidRegistration = registered.exists
          ? registered.data()
          : previous.docs[0].data();
        if (
          paidRegistration?.owner_uid === actor.uid &&
          draftIdSchema.safeParse(paidRegistration.draft_id).success
        ) {
          const recovered = (
            await tx.get(
              collection('registration_drafts').doc(paidRegistration.draft_id),
            )
          ).data() as Draft | undefined;
          if (
            recovered?.owner_uid === actor.uid &&
            recovered.verified_phone === actor.phone &&
            recovered.status === 'confirmed'
          )
            return publicDraft(recovered);
        }
        throw new YC27Error(
          'This member is already registered for YC27. Please contact the camp team if you need the receipt.',
          409,
        );
      }
    } else {
      const [national, international] = await Promise.all([
        tx.get(
          adminDb
            .collection('members')
            .where('phone_number', '==', actor.phone)
            .limit(100),
        ),
        tx.get(
          adminDb
            .collection('members')
            .where('phone_number', '==', `+91${actor.phone}`)
            .limit(100),
        ),
      ]);
      if (
        [...national.docs, ...international.docs].some(
          (doc) =>
            normalizeMemberName(String(doc.data().full_name || '')) ===
            normalizeMemberName(data.details.full_name),
        )
      )
        throw new YC27Error(
          'A saved profile with this name was found. Please verify again and select your profile.',
          409,
        );
    }
    const campRef = adminDb.collection('camps').doc('YC27');
    const camp = await tx.get(campRef);
    const now = timestamp();
    const draft: Draft = {
      draft_id: draftRef.id,
      owner_uid: actor.uid,
      verified_phone: actor.phone,
      member_id: data.member_id,
      identity_key: identityKey,
      details: data.details,
      registration_type: data.registration_type,
      ...money,
      faithbox_declared: data.registration_type === 'faithbox',
      member_link_review_required:
        !data.member_id && data.details.attended_yc26 === 'yes',
      status: 'draft',
      active_order_id: null,
      registration_id: null,
      created_at: existing?.created_at || now,
      updated_at: now,
    };
    if (!camp.exists)
      tx.create(campRef, {
        camp_id: 'YC27',
        title: YC27_CAMP.title,
        year: 2027,
        theme: YC27_CAMP.theme,
        theme_telugu: YC27_CAMP.themeTelugu,
        location: `${YC27_CAMP.venue}, ${YC27_CAMP.location}`,
        start_date: YC27_CAMP.startDate,
        end_date: YC27_CAMP.endDate,
        registration_fee: {
          normal: YC27_CAMP.registration.categories.normal.minimum,
          faith_box: YC27_CAMP.registration.categories.faithbox.minimum,
          child: YC27_CAMP.registration.categories.kids.minimum,
        },
        status: 'upcoming',
        created_at: now,
      });
    tx.set(draftRef, draft);
    tx.set(claimRef, {
      draft_id: draft.draft_id,
      owner_uid: actor.uid,
      updated_at: now,
    });
    return publicDraft(draft);
  });
}

function publicDraft(draft: Draft) {
  return {
    draft_id: draft.draft_id,
    status: draft.status,
    order_id: draft.active_order_id,
    registration_id: draft.registration_id,
  };
}
export async function startYC27Payment(actor: YC27Actor, id: unknown) {
  requireYC27Checkout();
  if (!draftIdSchema.safeParse(id).success)
    throw new YC27Error('Invalid registration reference.');
  const draftRef = collection('registration_drafts').doc(id as string);
  const orderId = `YC27_${randomUUID().replaceAll('-', '')}`;
  const version = phonePeVersion();
  const reservation = await adminDb.runTransaction(async (tx) => {
    const snapshot = await tx.get(draftRef);
    const draft = snapshot.data() as Draft | undefined;
    if (
      !draft ||
      draft.owner_uid !== actor.uid ||
      draft.verified_phone !== actor.phone
    )
      throw new YC27Error('Registration not found for this phone.', 404);
    if (draft.status === 'confirmed' || draft.status === 'review_required')
      return { created: false, draft };
    if (draft.active_order_id) {
      const active = await tx.get(
        collection('payments').doc(draft.active_order_id),
      );
      if (!active.exists || active.data()?.status !== 'failed')
        return { created: false, draft };
    }
    const now = timestamp();
    const order: Order = {
      merchant_order_id: orderId,
      draft_id: draft.draft_id,
      owner_uid: actor.uid,
      gateway_version: version,
      gateway_merchant:
        process.env[
          version === 'v1' ? 'PHONEPE_MERCHANT_ID' : 'PHONEPE_CLIENT_ID'
        ]!.trim(),
      provider_order_id: null,
      total_paise: draft.total_paise,
      status: 'initiating',
      redirect_url: null,
      created_at: now,
      updated_at: now,
    };
    tx.create(collection('payments').doc(orderId), {
      ...order,
      camp_id: 'YC27',
      amount: order.total_paise / 100,
      payment_method: 'phonepe',
      payment_status: 'pending',
    });
    tx.update(draftRef, {
      status: 'payment_pending',
      active_order_id: orderId,
      updated_at: now,
    });
    return { created: true, draft, order };
  });
  if (!reservation.created || !reservation.order)
    return getYC27PaymentView(actor, id);
  const order = reservation.order;
  try {
    const created = await createYC27PhonePeOrder({
      orderId,
      amount: order.total_paise,
      phone: actor.phone,
      version,
    });
    await adminDb.runTransaction(async (tx) => {
      const ref = collection('payments').doc(orderId);
      const latest = await tx.get(ref);
      if (['initiating', 'unknown', 'pending'].includes(latest.data()?.status))
        tx.update(ref, {
          status: 'pending',
          redirect_url: created.redirectUrl,
          provider_order_id: created.providerOrderId,
          updated_at: timestamp(),
        });
    });
  } catch {
    // A timeout can mean that PhonePe accepted the order. Never issue a second
    // charge until the status API has reported the first order as FAILED.
    await adminDb.runTransaction(async (tx) => {
      const ref = collection('payments').doc(orderId);
      const latest = await tx.get(ref);
      if (latest.data()?.status === 'initiating')
        tx.update(ref, { status: 'unknown', updated_at: timestamp() });
    });
  }
  return getYC27PaymentView(actor, id);
}

// Only trusted status-API output enters this function. Callbacks are merely a
// signal to re-query PhonePe; browser redirects and request bodies cannot pay.
async function finalizeYC27Payment(
  orderId: string,
  verified: VerifiedPhonePeStatus,
) {
  return adminDb.runTransaction(async (tx) => {
    const orderRef = collection('payments').doc(orderId);
    const order = (await tx.get(orderRef)).data() as Order | undefined;
    if (!order) throw new YC27Error('Payment not found.', 404);
    if (order.status === 'completed' || order.status === 'duplicate_paid')
      return;
    const draftRef = collection('registration_drafts').doc(order.draft_id);
    const draft = (await tx.get(draftRef)).data() as Draft | undefined;
    if (!draft) throw new Error('Missing saved registration');
    const now = timestamp();
    const mismatch =
      verified.merchantOrderId !== orderId ||
      (verified.state === 'completed' &&
        verified.amount !== order.total_paise) ||
      order.total_paise !== draft.total_paise;
    if (mismatch) {
      tx.update(orderRef, {
        status: 'review_required',
        payment_status:
          verified.state === 'completed' && verified.merchantOrderId === orderId
            ? 'completed'
            : 'pending',
        verified_amount_paise: verified.amount,
        verified_transaction_id: verified.transactionId,
        failure_code: 'verification_mismatch',
        updated_at: now,
      });
      if (draft.status !== 'confirmed')
        tx.update(draftRef, { status: 'review_required', updated_at: now });
      return;
    }
    if (verified.state === 'pending') {
      if (order.status !== 'review_required' && order.status !== 'failed')
        tx.update(orderRef, { status: 'pending', updated_at: now });
      return;
    }
    if (verified.state === 'failed') {
      if (order.status === 'review_required') return;
      tx.update(orderRef, {
        status: 'failed',
        payment_status: 'failed',
        updated_at: now,
      });
      if (draft.active_order_id === orderId && draft.status !== 'confirmed')
        tx.update(draftRef, { status: 'draft', updated_at: now });
      return;
    }
    if (!verified.transactionId)
      throw new Error('Missing verified payment transaction');
    const transactionRef = collection('provider_transactions').doc(
      hash(`${order.gateway_merchant}:${verified.transactionId}`),
    );
    const transaction = await tx.get(transactionRef);
    if (transaction.exists && transaction.data()?.order_id !== orderId)
      throw new Error('Payment transaction already allocated');
    // A delayed success from an older attempt must not overwrite a confirmed
    // registration. Keep the extra paid order explicitly visible for staff review.
    if (draft.status === 'confirmed') {
      tx.update(orderRef, {
        status: 'duplicate_paid',
        payment_status: 'completed',
        transaction_id: verified.transactionId,
        registration_id: draft.registration_id,
        updated_at: now,
        refund_review_required: true,
      });
      tx.set(transactionRef, { order_id: orderId, draft_id: draft.draft_id });
      return;
    }
    const countersRef = adminDb.collection('settings').doc('counters');
    const counters = (await tx.get(countersRef)).data() || {};
    const memberCounter = Math.max(
      Number(counters.memberCounter || 0),
      Number(counters.member_counter || 0),
    );
    const sequence =
      Math.max(
        Number(counters.yc27RegistrationCounter || 0),
        Number(counters.registration_counter_YC27 || 0),
      ) + 1;
    if (
      !Number.isSafeInteger(memberCounter) ||
      memberCounter < 0 ||
      !Number.isSafeInteger(sequence)
    )
      throw new Error('Invalid registration counters');
    const memberId =
      draft.member_id || `YESCA${String(memberCounter + 1).padStart(4, '0')}`;
    const memberRef = adminDb.collection('members').doc(memberId);
    const member = await tx.get(memberRef);
    const memberData = member.data();
    if (
      draft.member_id &&
      (!member.exists ||
        !samePhone(memberData?.phone_number, draft.verified_phone))
    ) {
      tx.update(orderRef, {
        status: 'review_required',
        payment_status: 'completed',
        failure_code: 'member_link_changed',
        transaction_id: verified.transactionId,
        updated_at: now,
      });
      tx.update(draftRef, { status: 'review_required', updated_at: now });
      return;
    }
    if (!draft.member_id && member.exists) {
      tx.update(orderRef, {
        status: 'review_required',
        payment_status: 'completed',
        transaction_id: verified.transactionId,
        failure_code: 'member_counter_collision',
        updated_at: now,
      });
      tx.update(draftRef, { status: 'review_required', updated_at: now });
      return;
    }
    const registrationId = `YC27-${memberId}`;
    const registrationRef = collection('registrations').doc(registrationId);
    const registration = await tx.get(registrationRef);
    if (registration.exists) {
      tx.update(orderRef, {
        status: 'duplicate_paid',
        payment_status: 'completed',
        transaction_id: verified.transactionId,
        registration_id: registrationId,
        refund_review_required: true,
        updated_at: now,
      });
      tx.update(draftRef, {
        status: 'confirmed',
        registration_id: registrationId,
        updated_at: now,
      });
      tx.set(transactionRef, { order_id: orderId, draft_id: draft.draft_id });
      return;
    }
    const userRef = adminDb.collection('users').doc(draft.owner_uid);
    const user = await tx.get(userRef);
    const details = draft.details;
    const profile = {
      ...details,
      believer: details.believer === 'yes',
      dob: details.dob || memberData?.dob || null,
      baptism_date: details.baptism_date || null,
      member_id: memberId,
      registered_camps: [
        ...new Set([...strings(memberData?.registered_camps), 'YC27']),
      ],
      last_registered_camp: 'YC27',
      age_as_of: YC27_CAMP.startDate,
      updated_at: now,
    };
    // Self-declared YC26 attendance is only a review flag, never verified history.
    const { attended_yc26: _selfDeclared, ...permanentProfile } = profile;
    void _selfDeclared;
    if (member.exists) tx.update(memberRef, permanentProfile);
    else
      tx.create(memberRef, {
        ...permanentProfile,
        attended_camps: [],
        created_at: now,
      });
    tx.create(registrationRef, {
      ...details,
      registration_id: registrationId,
      member_id: memberId,
      camp_id: 'YC27',
      owner_uid: draft.owner_uid,
      registration_type: draft.registration_type,
      registration_date: now,
      yc27_registration_number: sequence,
      yc27_attended_number: null,
      fee_paise: draft.fee_paise,
      extra_contribution_paise: draft.extra_contribution_paise,
      total_paise: draft.total_paise,
      payment_status: 'completed',
      payment_amount: draft.total_paise / 100,
      payment_method: 'phonepe',
      payment_transaction_id: orderId,
      payment_completed_at: now,
      attendance_status: 'registered',
      group_name: null,
      collected_faithbox: draft.registration_type === 'faithbox' ? false : null,
      faithbox_declared: draft.faithbox_declared,
      faithbox_collected_at: null,
      id_card_printed: false,
      id_card_printed_at: null,
      registered_by: 'online',
      member_link_review_required: draft.member_link_review_required,
      draft_id: draft.draft_id,
      created_at: now,
      updated_at: now,
    });
    tx.update(orderRef, {
      status: 'completed',
      payment_status: 'completed',
      member_id: memberId,
      registration_id: registrationId,
      transaction_id: verified.transactionId,
      provider_order_id: verified.providerOrderId,
      paid_at: now,
      updated_at: now,
    });
    tx.update(draftRef, {
      status: 'confirmed',
      member_id: memberId,
      registration_id: registrationId,
      completed_order_id: orderId,
      updated_at: now,
    });
    tx.set(
      countersRef,
      {
        ...(!draft.member_id
          ? {
              memberCounter: memberCounter + 1,
              member_counter: memberCounter + 1,
            }
          : {}),
        yc27RegistrationCounter: sequence,
        registration_counter_YC27: sequence,
        lastUpdated: now,
      },
      { merge: true },
    );
    tx.set(
      userRef,
      {
        member_ids: [
          ...new Set([
            ...strings(user.data()?.member_ids),
            ...(typeof user.data()?.member_id === 'string'
              ? [user.data()!.member_id]
              : []),
            memberId,
          ]),
        ],
        ...(!user.data()?.member_id ? { member_id: memberId } : {}),
        updated_at: now,
      },
      { merge: true },
    );
    tx.set(
      adminDb.collection(`users/${draft.owner_uid}/member_links`).doc(memberId),
      {
        member_id: memberId,
        phone_number: draft.verified_phone,
        verified_via: 'YC27_paid_registration',
        updated_at: now,
      },
    );
    tx.set(transactionRef, { order_id: orderId, draft_id: draft.draft_id });
    tx.create(adminDb.collection('audit_logs').doc(`YC27_${orderId}`), {
      action: 'yc27_registration_paid',
      actor_type: 'system',
      actor_id: 'phonepe_status_verification',
      camp_id: 'YC27',
      member_id: memberId,
      registration_id: registrationId,
      order_id: orderId,
      amount_paise: draft.total_paise,
      timestamp: now,
    });
  });
}

export async function reconcileYC27Order(id: string) {
  if (!yc27OrderIdSchema.safeParse(id).success)
    throw new YC27Error('Invalid payment reference.');
  const ref = collection('payments').doc(id);
  // A short durable lease prevents tabs, polling and duplicate callbacks from
  // hammering the gateway. It is never used to expire/declare a payment failed.
  const order = await adminDb.runTransaction(async (tx) => {
    const data = (await tx.get(ref)).data() as Order | undefined;
    if (!data) throw new YC27Error('Payment not found.', 404);
    if (
      data.status === 'completed' ||
      data.status === 'duplicate_paid' ||
      data.status === 'review_required'
    )
      return { done: true as const };
    if (
      (data.check_lease_until || 0) > Date.now() ||
      (data.last_checked_at || 0) > Date.now() - 8000
    )
      return { done: false as const };
    tx.update(ref, { check_lease_until: Date.now() + 20000 });
    return data;
  });
  if ('done' in order) return order.done;
  try {
    const verified = await getYC27PhonePeStatus(order);
    await finalizeYC27Payment(id, verified);
    await ref.update({ check_lease_until: 0, last_checked_at: Date.now() });
    // Sent at most once per registration; never throws.
    await notifyYC27Confirmation(id);
    return true;
  } catch {
    await ref.update({ check_lease_until: 0, last_checked_at: Date.now() });
    throw new YC27Error(
      'Payment verification is taking longer. Please check again; do not pay again yet.',
      503,
    );
  }
}

export async function getYC27PaymentView(
  actor: YC27Actor,
  draftId: unknown,
  refresh = false,
) {
  if (!draftIdSchema.safeParse(draftId).success)
    throw new YC27Error('Invalid registration reference.');
  const ref = collection('registration_drafts').doc(draftId as string);
  let draft = (await ref.get()).data() as Draft | undefined;
  if (
    !draft ||
    draft.owner_uid !== actor.uid ||
    draft.verified_phone !== actor.phone
  )
    throw new YC27Error('Registration not found for this phone.', 404);
  let warning = '';
  if (refresh && draft.active_order_id) {
    try {
      await reconcileYC27Order(draft.active_order_id);
    } catch (error) {
      if (!(error instanceof YC27Error) || error.status !== 503) throw error;
      warning = error.message;
    }
    draft = (await ref.get()).data() as Draft;
  }
  const order = draft.active_order_id
    ? ((
        await collection('payments').doc(draft.active_order_id).get()
      ).data() as Order | undefined)
    : undefined;
  const registration = draft.registration_id
    ? (
        await collection('registrations').doc(draft.registration_id).get()
      ).data()
    : null;
  return {
    ...publicDraft(draft),
    full_name: draft.details.full_name,
    registration_type: draft.registration_type,
    fee_paise: draft.fee_paise,
    extra_contribution_paise: draft.extra_contribution_paise,
    total_paise: draft.total_paise,
    payment_status: order?.status || 'not_started',
    redirect_url: order?.redirect_url || null,
    can_retry:
      draft.status === 'draft' && (!order || order.status === 'failed'),
    member_id: registration?.member_id || null,
    registration_number: registration?.yc27_registration_number || null,
    warning,
    checkout_open: yc27CheckoutOpen(),
  };
}

export async function ownedYC27DraftForOrder(
  actor: YC27Actor,
  orderId: unknown,
) {
  if (!yc27OrderIdSchema.safeParse(orderId).success)
    throw new YC27Error('Invalid payment reference.');
  const order = (
    await collection('payments')
      .doc(orderId as string)
      .get()
  ).data() as Order | undefined;
  if (!order || order.owner_uid !== actor.uid)
    throw new YC27Error('Payment not found for this phone.', 404);
  return order.draft_id;
}
