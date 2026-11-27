const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadTs, FakeDb } = require('../whatsapp/harness.cjs');

const actor = { uid: 'verified-family', phone: '9000000001' };
const details = {
  full_name: 'Sample Attendee',
  phone_number: actor.phone,
  gender: 'M',
  age: 24,
  dob: '2003-01-13',
  believer: 'yes',
  church_name: 'Sample church',
  address: 'Sample town',
  attended_yc26: 'no',
};
const submission = (extra = {}) => ({
  camp_id: 'YC27',
  member_id: null,
  registration_type: 'normal',
  details,
  extra_contribution_paise: 20000,
  faithbox_declared: false,
  ...extra,
});
function harness() {
  process.env.YC27_REGISTRATION_OPEN = 'true';
  process.env.PHONEPE_MERCHANT_ID = 'TEST-MERCHANT';
  const db = new FakeDb();
  db.write('settings/counters', {
    memberCounter: 20,
    yc26RegistrationCounter: 652,
  });
  let creates = 0,
    checks = 0,
    createError = false,
    statusError = false;
  const statuses = new Map();
  const gateway = {
    phonePeReady: () => true,
    phonePeVersion: () => 'v1',
    createYC27PhonePeOrder: async (input) => {
      creates++;
      statuses.set(input.orderId, {
        merchantOrderId: input.orderId,
        state: 'pending',
        amount: input.amount,
        providerOrderId: null,
        transactionId: null,
      });
      if (createError) throw new Error('ambiguous network timeout');
      return {
        redirectUrl: 'https://mercury.phonepe.com/test-checkout',
        providerOrderId: null,
        merchantId: 'TEST-MERCHANT',
      };
    },
    getYC27PhonePeStatus: async (order) => {
      checks++;
      if (statusError) throw new Error('provider unavailable');
      return statuses.get(order.merchant_order_id);
    },
    authenticateYC27Callback: (_body, headers) => {
      if (headers.get('x-verify') !== 'signed') throw new Error('invalid');
      return headers.get('x-order');
    },
  };
  const cache = new Map();
  const mocks = {
    '@/lib/firebase/admin': {
      adminDb: db,
      adminAuth: {
        verifyIdToken: async (token, revoked) => {
          assert.equal(revoked, true);
          if (token !== 'valid') throw new Error('invalid');
          return { uid: actor.uid };
        },
        getUser: async () => ({
          phoneNumber: '+91' + actor.phone,
          disabled: false,
        }),
      },
    },
    '@/lib/payment/yc27-phonepe': gateway,
  };
  const load = (name) => loadTs(name, mocks, cache);
  const store = load('src/lib/registration/yc27-store.ts');
  const orderPath = (id) => `camps/YC27/payments/${id}`;
  const allowCheck = (id) =>
    db.write(orderPath(id), { last_checked_at: 0, check_lease_until: 0 }, true);
  const complete = (id, overrides = {}) => {
    allowCheck(id);
    statuses.set(id, {
      ...statuses.get(id),
      state: 'completed',
      amount: db.data.get(orderPath(id)).total_paise,
      transactionId: 'PROVIDER_' + id,
      ...overrides,
    });
  };
  return {
    db,
    store,
    statuses,
    load,
    complete,
    allowCheck,
    creates: () => creates,
    checks: () => checks,
    createError: () => {
      createError = true;
    },
    statusError: () => {
      statusError = true;
    },
  };
}
const docs = (h, collection) =>
  [...h.db.data.entries()].filter(
    ([key]) =>
      key.startsWith(collection + '/') &&
      key.split('/').length === collection.split('/').length + 1,
  );
async function begin(h, input = submission(), who = actor) {
  const saved = await h.store.saveYC27Draft(who, input);
  return h.store.startYC27Payment(who, saved.draft_id);
}

test('draft is phone-scoped, server-priced and creates no member or registration', async () => {
  const h = harness();
  const saved = await h.store.saveYC27Draft(
    actor,
    submission({
      total_paise: 1,
      fee_paise: 1,
      member_link_review_required: false,
    }),
  );
  const view = await h.store.getYC27PaymentView(actor, saved.draft_id);
  assert.equal(view.total_paise, 60000);
  assert.equal(view.fee_paise, 40000);
  assert.equal(docs(h, 'members').length, 0);
  assert.equal(docs(h, 'camps/YC27/registrations').length, 0);
  assert.equal(h.db.data.get('settings/counters').memberCounter, 20);
  await assert.rejects(
    h.store.saveYC27Draft(
      actor,
      submission({ details: { ...details, phone_number: '9000000002' } }),
    ),
    /verify the phone/,
  );
  await assert.rejects(
    h.store.saveYC27Draft(actor, submission({ registration_type: 'kids' })),
    /check your/,
  );
  await assert.rejects(
    h.store.saveYC27Draft(actor, submission({ registration_type: 'faithbox' })),
    /Faithbox/,
  );
});

test('new attendee finalizes atomically exactly once despite concurrent duplicate callbacks', async () => {
  const h = harness(),
    view = await begin(h);
  h.complete(view.order_id);
  await Promise.all(
    Array.from({ length: 5 }, () => h.store.reconcileYC27Order(view.order_id)),
  );
  const paid = await h.store.getYC27PaymentView(actor, view.draft_id);
  assert.equal(paid.status, 'confirmed');
  assert.equal(paid.member_id, 'YESCA0021');
  assert.equal(paid.registration_id, 'YC27-YESCA0021');
  assert.equal(docs(h, 'members').length, 1);
  assert.equal(docs(h, 'camps/YC27/registrations').length, 1);
  assert.equal(docs(h, 'audit_logs').length, 1);
  assert.equal(h.db.data.get('settings/counters').memberCounter, 21);
  assert.equal(h.db.data.get('settings/counters').yc26RegistrationCounter, 652);
  assert.deepEqual(h.db.data.get('members/YESCA0021').attended_camps, []);
  assert.deepEqual(h.db.data.get('members/YESCA0021').registered_camps, [
    'YC27',
  ]);
  assert.equal(
    h.db.data.get('camps/YC27/registrations/YC27-YESCA0021').attendance_status,
    'registered',
  );
  assert.ok(h.db.data.has(`users/${actor.uid}/member_links/YESCA0021`));
});

test('returning Faithbox member retains ID, DOB, verified attendance and YC26 history', async () => {
  const h = harness();
  h.db.write('members/YESCA0007', {
    full_name: 'Sample Attendee',
    phone_number: '+91' + actor.phone,
    registered_camps: ['YC26'],
    attended_camps: ['YC26'],
    dob: '2003-01-13',
    custom_preserved_field: 'keep',
  });
  h.db.write('camps/YC26/registrations/OLD', {
    member_id: 'YESCA0007',
    payment_status: 'completed',
  });
  const old = structuredClone(h.db.data.get('camps/YC26/registrations/OLD'));
  const view = await begin(
    h,
    submission({
      member_id: 'YESCA0007',
      registration_type: 'faithbox',
      extra_contribution_paise: 0,
      faithbox_declared: true,
      details: {
        ...details,
        full_name: 'Sample Edited Attendee',
        attended_yc26: 'yes',
      },
    }),
  );
  h.complete(view.order_id);
  await h.store.reconcileYC27Order(view.order_id);
  const paid = await h.store.getYC27PaymentView(actor, view.draft_id);
  assert.equal(paid.member_id, 'YESCA0007');
  assert.equal(paid.total_paise, 10000);
  assert.equal(h.db.data.get('settings/counters').memberCounter, 20);
  assert.equal(h.db.data.get('members/YESCA0007').dob, '2003-01-13');
  assert.deepEqual(h.db.data.get('members/YESCA0007').registered_camps, [
    'YC26',
    'YC27',
  ]);
  assert.deepEqual(h.db.data.get('members/YESCA0007').attended_camps, ['YC26']);
  assert.equal(
    h.db.data.get('members/YESCA0007').custom_preserved_field,
    'keep',
  );
  assert.deepEqual(h.db.data.get('camps/YC26/registrations/OLD'), old);
  const reg = h.db.data.get('camps/YC27/registrations/YC27-YESCA0007');
  assert.equal(reg.collected_faithbox, false);
  assert.equal(reg.faithbox_collected_at, null);
});

test('same phone supports distinct attendees without replacing account links', async () => {
  const h = harness();
  const a = await begin(h);
  h.complete(a.order_id);
  await h.store.reconcileYC27Order(a.order_id);
  const b = await begin(
    h,
    submission({
      details: {
        ...details,
        full_name: 'Another Family Member',
        dob: '',
        age: 20,
      },
    }),
  );
  h.complete(b.order_id);
  await h.store.reconcileYC27Order(b.order_id);
  assert.equal(docs(h, 'members').length, 2);
  assert.deepEqual(h.db.data.get(`users/${actor.uid}`).member_ids, [
    'YESCA0021',
    'YESCA0022',
  ]);
  assert.equal(h.db.data.get(`users/${actor.uid}`).member_id, 'YESCA0021');
});

test('new phone with self-declared YC26 attendance flags review without merging history', async () => {
  const h = harness();
  const view = await begin(
    h,
    submission({ details: { ...details, attended_yc26: 'yes' } }),
  );
  h.complete(view.order_id);
  await h.store.reconcileYC27Order(view.order_id);
  assert.equal(
    h.db.data.get('camps/YC27/registrations/YC27-YESCA0021')
      .member_link_review_required,
    true,
  );
  assert.deepEqual(h.db.data.get('members/YESCA0021').attended_camps, []);
});

test('duplicate save/start and parallel tabs use one immutable draft and one gateway order', async () => {
  const h = harness();
  const saved = await Promise.all(
    Array.from({ length: 4 }, () => h.store.saveYC27Draft(actor, submission())),
  );
  assert.equal(new Set(saved.map((item) => item.draft_id)).size, 1);
  await Promise.all(
    saved.map((item) => h.store.startYC27Payment(actor, item.draft_id)),
  );
  assert.equal(h.creates(), 1);
  const existing = await h.store.saveYC27Draft(
    actor,
    submission({ extra_contribution_paise: 0 }),
  );
  assert.equal(existing.draft_id, saved[0].draft_id);
  assert.equal(
    (await h.store.getYC27PaymentView(actor, existing.draft_id)).total_paise,
    60000,
  );
});

test('timeout or pending status never permits a second payment', async () => {
  const h = harness();
  h.createError();
  const first = await begin(h);
  assert.equal(first.payment_status, 'unknown');
  await h.store.startYC27Payment(actor, first.draft_id);
  assert.equal(h.creates(), 1);
  await h.store.reconcileYC27Order(first.order_id);
  const pending = await h.store.getYC27PaymentView(actor, first.draft_id);
  assert.equal(pending.can_retry, false);
  assert.equal(docs(h, 'members').length, 0);
});

test('verified failure permits a retry; a late successful older attempt is never counted twice', async () => {
  const h = harness(),
    first = await begin(h);
  h.statuses.set(first.order_id, {
    ...h.statuses.get(first.order_id),
    state: 'failed',
    amount: null,
  });
  await h.store.reconcileYC27Order(first.order_id);
  assert.equal(
    (await h.store.getYC27PaymentView(actor, first.draft_id)).can_retry,
    true,
  );
  const second = await h.store.startYC27Payment(actor, first.draft_id);
  assert.notEqual(second.order_id, first.order_id);
  h.complete(second.order_id);
  await h.store.reconcileYC27Order(second.order_id);
  h.complete(first.order_id);
  await h.store.reconcileYC27Order(first.order_id);
  assert.equal(docs(h, 'camps/YC27/registrations').length, 1);
  assert.equal(
    h.db.data.get(`camps/YC27/payments/${first.order_id}`).status,
    'duplicate_paid',
  );
  assert.equal(
    h.db.data.get(`camps/YC27/payments/${first.order_id}`)
      .refund_review_required,
    true,
  );
});

test('wrong amount or provider order identity cannot confirm payment', async () => {
  for (const overrides of [
    { amount: 100 },
    { merchantOrderId: 'some-other-order' },
  ]) {
    const h = harness(),
      view = await begin(h);
    h.complete(view.order_id, overrides);
    await h.store.reconcileYC27Order(view.order_id);
    assert.equal(
      (await h.store.getYC27PaymentView(actor, view.draft_id)).status,
      'review_required',
    );
    assert.equal(docs(h, 'members').length, 0);
  }
});

test('payment view and initiation reject another account or a changed verified phone', async () => {
  const h = harness(),
    view = await begin(h);
  for (const wrong of [
    { ...actor, uid: 'stranger' },
    { ...actor, phone: '9000000002' },
  ]) {
    await assert.rejects(
      h.store.getYC27PaymentView(wrong, view.draft_id),
      /not found/,
    );
    await assert.rejects(
      h.store.startYC27Payment(wrong, view.draft_id),
      /not found/,
    );
  }
  await assert.rejects(
    h.store.saveYC27Draft(actor, submission({ member_id: 'YESCA0999' })),
    /profile linked/,
  );
});

test('status failure stays recoverable and cannot downgrade a previously completed payment', async () => {
  const h = harness(),
    view = await begin(h);
  h.statusError();
  const pending = await h.store.getYC27PaymentView(actor, view.draft_id, true);
  assert.match(pending.warning, /longer/);
  assert.equal(pending.can_retry, false);
  assert.equal(pending.status, 'payment_pending');
});

test('closed server gate blocks forged submissions even if the browser enables its button', async () => {
  const h = harness();
  process.env.YC27_REGISTRATION_OPEN = 'false';
  const writes = h.db.writes;
  await assert.rejects(h.store.saveYC27Draft(actor, submission()), /not open/);
  assert.equal(h.db.writes, writes);
  assert.equal(h.creates(), 0);
});

test('registration routes authenticate requests before any write', async () => {
  const h = harness();
  for (const path of ['registrations', 'payments', 'payments/status']) {
    const route = h.load(`src/app/api/camps/YC27/${path}/route.ts`);
    const writes = h.db.writes;
    const response = await route.POST(
      new Request('https://example.test/api', {
        method: 'POST',
        body: JSON.stringify(submission()),
      }),
    );
    assert.equal(response.status, 401);
    assert.equal(h.db.writes, writes);
  }
});

test('forged callbacks do nothing; signed success payload still requires status API success', async () => {
  const h = harness(),
    view = await begin(h);
  const route = h.load('src/app/api/camps/YC27/payments/callback/route.ts');
  const request = (signature) =>
    new Request('https://example.test/callback', {
      method: 'POST',
      headers: { 'x-order': view.order_id, 'x-verify': signature },
      body: JSON.stringify({ code: 'PAYMENT_SUCCESS' }),
    });
  const writes = h.db.writes;
  assert.equal((await route.POST(request('forged'))).status, 401);
  assert.equal(h.db.writes, writes);
  assert.equal((await route.POST(request('signed'))).status, 200);
  assert.equal(docs(h, 'members').length, 0);
  h.complete(view.order_id);
  assert.equal((await route.POST(request('signed'))).status, 200);
  assert.equal(docs(h, 'members').length, 1);
});

test('return redirect ignores supplied success/PII and never writes or verifies payment', async () => {
  const h = harness();
  const route = h.load('src/app/api/camps/YC27/payments/return/route.ts');
  const writes = h.db.writes;
  const response = await route.POST(
    new Request(
      'https://example.test/api/return?order=YC27_' +
        'a'.repeat(32) +
        '&success=true&full_name=Private',
      { method: 'POST', body: 'PAYMENT_SUCCESS' },
    ),
  );
  assert.equal(response.status, 303);
  assert.equal(
    response.headers.get('location'),
    'https://example.test/register/yc27/payment?order=YC27_' + 'a'.repeat(32),
  );
  assert.equal(h.db.writes, writes);
  assert.equal(h.checks(), 0);
});

test('a completed registration cannot be downgraded by a failed or mismatched later status', async () => {
  const h = harness(),
    first = await begin(h);
  h.statuses.set(first.order_id, {
    ...h.statuses.get(first.order_id),
    state: 'failed',
  });
  await h.store.reconcileYC27Order(first.order_id);
  const second = await h.store.startYC27Payment(actor, first.draft_id);
  h.complete(second.order_id);
  await h.store.reconcileYC27Order(second.order_id);
  h.complete(first.order_id, { amount: 1 });
  await h.store.reconcileYC27Order(first.order_id);
  assert.equal(
    (await h.store.getYC27PaymentView(actor, first.draft_id)).status,
    'confirmed',
  );
  const before = h.checks();
  h.statuses.set(second.order_id, {
    ...h.statuses.get(second.order_id),
    state: 'failed',
  });
  h.allowCheck(second.order_id);
  await h.store.reconcileYC27Order(second.order_id);
  assert.equal(h.checks(), before);
  assert.equal(docs(h, 'camps/YC27/registrations').length, 1);
});

test('existing identical-name profiles cannot be silently recreated as new members', async () => {
  const h = harness();
  h.db.write('members/YESCA0007', {
    full_name: 'Sample Attendee',
    phone_number: actor.phone,
  });
  await assert.rejects(
    h.store.saveYC27Draft(actor, submission()),
    /saved profile/,
  );
  assert.equal(docs(h, 'camps/YC27/registration_drafts').length, 0);
});

test('member phone changes and counter collisions preserve paid evidence for staff review', async () => {
  const h = harness();
  h.db.write('members/YESCA0007', {
    full_name: 'Sample Attendee',
    phone_number: actor.phone,
  });
  const view = await begin(h, submission({ member_id: 'YESCA0007' }));
  h.db.write('members/YESCA0007', { phone_number: '9000000002' }, true);
  h.complete(view.order_id);
  await h.store.reconcileYC27Order(view.order_id);
  assert.equal(
    h.db.data.get(`camps/YC27/payments/${view.order_id}`).payment_status,
    'completed',
  );
  assert.equal(
    (await h.store.getYC27PaymentView(actor, view.draft_id)).status,
    'review_required',
  );
  assert.equal(h.db.data.get('members/YESCA0007').phone_number, '9000000002');
  const collision = harness(),
    next = await begin(collision);
  collision.db.write('members/YESCA0021', {
    full_name: 'Unrelated person',
    phone_number: '9000000002',
  });
  collision.complete(next.order_id);
  await collision.store.reconcileYC27Order(next.order_id);
  assert.equal(
    collision.db.data.get(`camps/YC27/payments/${next.order_id}`).failure_code,
    'member_counter_collision',
  );
  assert.equal(
    collision.db.data.get('members/YESCA0021').full_name,
    'Unrelated person',
  );
  assert.equal(docs(collision, 'camps/YC27/registrations').length, 0);
});

test('different attendees completing concurrently get distinct sequential IDs', async () => {
  const h = harness();
  const first = await begin(h);
  const second = await begin(
    h,
    submission({ details: { ...details, full_name: 'Another Family Member' } }),
  );
  h.complete(first.order_id);
  h.complete(second.order_id);
  await Promise.all([
    h.store.reconcileYC27Order(first.order_id),
    h.store.reconcileYC27Order(second.order_id),
  ]);
  assert.equal(docs(h, 'members').length, 2);
  assert.equal(h.db.data.get('settings/counters').memberCounter, 22);
  assert.equal(h.db.data.get('settings/counters').yc27RegistrationCounter, 2);
});

test('returning DOB cannot be silently cleared while retaining a different age', async () => {
  const h = harness();
  h.db.write('members/YESCA0007', {
    full_name: details.full_name,
    phone_number: actor.phone,
    dob: details.dob,
  });
  await assert.rejects(
    h.store.saveYC27Draft(
      actor,
      submission({
        member_id: 'YESCA0007',
        details: { ...details, dob: '', age: 20 },
      }),
    ),
    /saved date of birth/,
  );
  assert.equal(docs(h, 'camps/YC27/registration_drafts').length, 0);
});

test('a paid new attendee selecting their permanent profile later recovers the original receipt', async () => {
  const h = harness(),
    view = await begin(h);
  h.complete(view.order_id);
  await h.store.reconcileYC27Order(view.order_id);
  const recovered = await h.store.saveYC27Draft(
    actor,
    submission({
      member_id: 'YESCA0021',
      registration_type: 'faithbox',
      faithbox_declared: true,
    }),
  );
  assert.equal(recovered.draft_id, view.draft_id);
  assert.equal(recovered.status, 'confirmed');
  assert.equal(docs(h, 'camps/YC27/registration_drafts').length, 1);
  const receipt = await h.store.startYC27Payment(actor, recovered.draft_id);
  assert.equal(receipt.registration_type, 'normal');
  assert.equal(h.creates(), 1);
});
