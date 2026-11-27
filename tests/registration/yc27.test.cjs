const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadTs, FakeDb } = require('../whatsapp/harness.cjs');
const { YC27_CAMP, campTimeLeft } = loadTs('src/lib/camps/yc27.ts');
const {
  ageOnCampDate,
  prefillYC27Member,
  contributionBreakdown,
  memberNameScore,
  yc27DetailsSchema,
} = loadTs('src/lib/registration/yc27.ts');

test('YC27 public fallback keeps checkout closed and children offline', () => {
  assert.equal(YC27_CAMP.startDate, '2027-01-13');
  assert.equal(YC27_CAMP.endDate, '2027-01-16');
  assert.equal(YC27_CAMP.registration.open, false);
  assert.equal(YC27_CAMP.registration.paymentsReady, true);
  assert.equal(YC27_CAMP.registration.categories.kids.online, false);
  assert.deepEqual(campTimeLeft(Date.parse('2027-01-12T00:00:00+05:30')), {
    days: 1,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });
  assert.deepEqual(campTimeLeft(Date.parse('2027-01-17')), {
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });
});

test('age uses the camp date, including birthday and invalid-date boundaries', () => {
  assert.equal(ageOnCampDate('2003-01-13'), 24);
  assert.equal(ageOnCampDate('2003-01-14'), 23);
  assert.equal(ageOnCampDate('2004-02-29'), 22);
  assert.equal(ageOnCampDate('2003-02-29'), null);
  assert.equal(ageOnCampDate('not-a-date'), null);
});

test('returning member retains DOB and age suggestions never accumulate', () => {
  const profile = {
    member_id: 'YESCA-TEST',
    details: {
      full_name: 'Sample attendee',
      phone_number: '9000000001',
      dob: '2003-01-14',
    },
    previous_age: 23,
    previous_camp_year: 2026,
    attended_camps: ['YC26'],
  };
  const first = prefillYC27Member(profile);
  assert.equal(first.dob, '2003-01-14');
  assert.equal(first.age, 23);
  assert.equal(first.attended_yc26, 'yes');
  assert.deepEqual(prefillYC27Member(profile), first);
  const withoutDob = { ...profile, details: { ...profile.details, dob: '' } };
  assert.equal(prefillYC27Member(withoutDob).age, 24);
  assert.equal(
    prefillYC27Member({ ...withoutDob, previous_camp_year: 2025 }).age,
    25,
  );
  assert.equal(
    prefillYC27Member({ ...withoutDob, previous_camp_year: undefined }).age,
    undefined,
  );
});

test('minimum fee and extra contribution are kept separately in paise', () => {
  assert.deepEqual(contributionBreakdown('normal', 200), {
    fee_paise: 40000,
    extra_contribution_paise: 20000,
    total_paise: 60000,
  });
  assert.deepEqual(contributionBreakdown('faithbox', 0), {
    fee_paise: 10000,
    extra_contribution_paise: 0,
    total_paise: 10000,
  });
  for (const amount of [-1, 0.5, NaN, Infinity, 100000])
    assert.throws(() => contributionBreakdown('normal', amount));
});

test('name suggestions tolerate formatting/spelling but distinguish unrelated people', () => {
  assert.equal(memberNameScore('  SAMPLE  Attendee ', 'Sample Attendee'), 100);
  assert.ok(memberNameScore('Sample Attende', 'Sample Attendee') > 0);
  assert.ok(memberNameScore('రమేష్', 'రమేష్') > 0);
  assert.equal(memberNameScore('Sample Person', 'Different Name'), 0);
});

test('youth form validates age against DOB and includes both age endpoints', () => {
  const details = {
    full_name: 'Sample attendee',
    phone_number: '9000000001',
    gender: 'M',
    age: 15,
    dob: '2012-01-13',
    believer: 'yes',
    church_name: 'Sample church',
    address: 'Sample town',
    attended_yc26: 'no',
  };
  assert.equal(yc27DetailsSchema.safeParse(details).success, true);
  assert.equal(
    yc27DetailsSchema.safeParse({ ...details, age: 40, dob: '1987-01-13' })
      .success,
    true,
  );
  assert.equal(
    yc27DetailsSchema.safeParse({ ...details, age: 14, dob: '2012-01-14' })
      .success,
    false,
  );
  assert.equal(
    yc27DetailsSchema.safeParse({ ...details, age: 41, dob: '1986-01-13' })
      .success,
    false,
  );
  assert.equal(
    yc27DetailsSchema.safeParse({ ...details, age: 20 }).success,
    false,
  );
});

function lookupHarness(
  account = { phoneNumber: '+919000000001', disabled: false },
) {
  const db = new FakeDb();
  let tokenChecks = 0;
  const route = loadTs('src/app/api/camps/YC27/profiles/route.ts', {
    '@/lib/firebase/admin': {
      adminDb: db,
      adminAuth: {
        verifyIdToken: async (token, revoked) => {
          tokenChecks++;
          assert.equal(revoked, true);
          if (token !== 'valid') throw Error('invalid');
          return { uid: 'sample-account' };
        },
        getUser: async (uid) => {
          assert.equal(uid, 'sample-account');
          return account;
        },
      },
    },
  });
  const request = (body, token = 'valid') =>
    new Request('http://localhost/api/camps/YC27/profiles', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  return { db, route, request, checks: () => tokenChecks };
}

test('member lookup rejects missing/invalid tokens before reading members', async () => {
  const h = lookupHarness();
  assert.equal(
    (await h.route.POST(h.request({ full_name: 'Sample' }, ''))).status,
    401,
  );
  assert.equal(h.checks(), 0);
  assert.equal(
    (await h.route.POST(h.request({ full_name: 'Sample' }, 'invalid'))).status,
    401,
  );
  assert.equal(h.db.writes, 0);
});

test('member lookup scopes to Auth phone, supports shared numbers and never writes', async () => {
  const h = lookupHarness();
  h.db.write('members/YESCA-TEST1', {
    full_name: 'Sample Attendee',
    phone_number: '9000000001',
    dob: '2003-01-14',
    age: 23,
    gender: 'M',
    believer: true,
    church_name: 'Sample church',
  });
  h.db.write('members/YESCA-TEST2', {
    full_name: 'Sample Attendee Junior',
    phone_number: '+919000000001',
    age: 18,
  });
  h.db.write('members/PRIVATE', {
    full_name: 'Sample Attendee',
    phone_number: '9000000002',
  });
  h.db.write('camps/YC26/registrations/reg1', {
    member_id: 'YESCA-TEST1',
    age: 23,
    attendance_status: 'checked_in',
  });
  h.db.write('camps/YC26/registrations/reg2', {
    member_id: 'YESCA-TEST2',
    age: 18,
    attendance_status: 'registered',
  });
  const writes = h.db.writes;
  const response = await h.route.POST(
    h.request({
      full_name: 'Sample Attendee',
      phone_number: '9000000002',
      member_id: 'PRIVATE',
    }),
  );
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control'), /no-store/);
  const result = await response.json();
  assert.equal(result.phone_number, '9000000001');
  assert.equal(result.profiles.length, 2);
  assert.ok(result.profiles.every((p) => p.member_id !== 'PRIVATE'));
  assert.deepEqual(result.profiles[0].attended_camps, ['YC26']);
  assert.deepEqual(result.profiles[1].attended_camps, []);
  assert.equal(result.profiles[1].previous_age, 18);
  assert.equal(h.db.writes, writes);
});

test('no matching name returns empty profiles for automatic prefilled form', async () => {
  const h = lookupHarness();
  h.db.write('members/OTHER', {
    full_name: 'Different Name',
    phone_number: '9000000001',
  });
  const response = await h.route.POST(
    h.request({ full_name: 'Sample Attendee' }),
  );
  assert.deepEqual((await response.json()).profiles, []);
});

test('disabled accounts or accounts without verified Indian phones cannot lookup', async () => {
  for (const account of [
    { phoneNumber: '+919000000001', disabled: true },
    { disabled: false },
  ]) {
    const h = lookupHarness(account);
    assert.equal(
      (await h.route.POST(h.request({ full_name: 'Sample' }))).status,
      403,
    );
    assert.equal(h.db.writes, 0);
  }
});
