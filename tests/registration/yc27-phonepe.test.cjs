const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { loadTs } = require('../whatsapp/harness.cjs');
const sha = (text) => createHash('sha256').update(text).digest('hex');
const orderId = 'YC27_' + 'a'.repeat(32);
function gateway(version = 'v1') {
  Object.assign(process.env, {
    YC27_PHONEPE_API_VERSION: version,
    YC27_PHONEPE_ENV: 'SANDBOX',
    PHONEPE_MERCHANT_ID: 'TEST_MERCHANT',
    PHONEPE_SALT_KEY: 'fake-salt-for-unit-tests',
    PHONEPE_SALT_INDEX: '1',
    PHONEPE_BASE_URL: 'https://api-preprod.phonepe.com/apis/pg-sandbox',
    YC27_PAYMENT_ORIGIN: 'https://example.test',
    PHONEPE_CLIENT_ID: 'TEST_CLIENT',
    PHONEPE_CLIENT_SECRET: 'fake-client-secret',
    PHONEPE_CLIENT_VERSION: '1',
    YC27_PHONEPE_WEBHOOK_USERNAME: 'unit-user',
    YC27_PHONEPE_WEBHOOK_PASSWORD: 'unit-password',
  });
  return loadTs('src/lib/payment/yc27-phonepe.ts');
}

test('v1 initiation signs the exact payload and sends YC27-specific return and callback URLs', async () => {
  const api = gateway();
  const oldFetch = global.fetch;
  global.fetch = async (url, request) => {
    assert.equal(
      url,
      'https://api-preprod.phonepe.com/apis/pg-sandbox/pg/v1/pay',
    );
    const encoded = JSON.parse(request.body).request;
    assert.equal(
      request.headers['X-VERIFY'],
      sha(encoded + '/pg/v1/pay' + process.env.PHONEPE_SALT_KEY) + '###1',
    );
    const payload = JSON.parse(Buffer.from(encoded, 'base64').toString());
    assert.equal(payload.amount, 60000);
    assert.equal(payload.merchantTransactionId, orderId);
    assert.equal(
      payload.callbackUrl,
      'https://example.test/api/camps/YC27/payments/callback',
    );
    assert.equal(
      payload.redirectUrl,
      'https://example.test/api/camps/YC27/payments/return?order=' + orderId,
    );
    return Response.json({
      success: true,
      data: {
        merchantId: 'TEST_MERCHANT',
        merchantTransactionId: orderId,
        instrumentResponse: {
          redirectInfo: { url: 'https://mercury.phonepe.com/test' },
        },
      },
    });
  };
  try {
    assert.equal(
      (
        await api.createYC27PhonePeOrder({
          orderId,
          amount: 60000,
          phone: '9000000001',
          version: 'v1',
        })
      ).redirectUrl,
      'https://mercury.phonepe.com/test',
    );
  } finally {
    global.fetch = oldFetch;
  }
});

test('v1 status requires merchant, order, completed state, success code and integer amount', async () => {
  const api = gateway(),
    oldFetch = global.fetch;
  const record = {
    merchant_order_id: orderId,
    gateway_version: 'v1',
    gateway_merchant: 'TEST_MERCHANT',
    provider_order_id: null,
  };
  let result = {
    success: true,
    code: 'PAYMENT_SUCCESS',
    data: {
      merchantId: 'TEST_MERCHANT',
      merchantTransactionId: orderId,
      state: 'COMPLETED',
      amount: 60000,
      transactionId: 'PROVIDER-TEST',
    },
  };
  global.fetch = async (url, request) => {
    const path = '/pg/v1/status/TEST_MERCHANT/' + orderId;
    assert.ok(url.endsWith(path));
    assert.equal(
      request.headers['X-VERIFY'],
      sha(path + process.env.PHONEPE_SALT_KEY) + '###1',
    );
    return Response.json(result);
  };
  try {
    assert.equal((await api.getYC27PhonePeStatus(record)).state, 'completed');
    result.code = 'PAYMENT_PENDING';
    assert.equal((await api.getYC27PhonePeStatus(record)).state, 'pending');
    result.data.merchantId = 'OTHER_MERCHANT';
    await assert.rejects(api.getYC27PhonePeStatus(record), /identity mismatch/);
  } finally {
    global.fetch = oldFetch;
  }
});

test('callbacks require a constant-time validated v1 signature or configured v2 SHA authorization', () => {
  const api = gateway();
  const encoded = Buffer.from(
    JSON.stringify({
      data: { merchantId: 'TEST_MERCHANT', merchantTransactionId: orderId },
    }),
  ).toString('base64');
  const body = JSON.stringify({ response: encoded });
  const headers = new Headers({
    'content-type': 'application/json',
    'x-verify': sha(encoded + process.env.PHONEPE_SALT_KEY) + '###1',
  });
  assert.equal(api.authenticateYC27Callback(body, headers), orderId);
  headers.set('x-verify', sha(encoded + 'wrong') + '###1');
  assert.throws(() => api.authenticateYC27Callback(body, headers), /signature/);
  const v2 = JSON.stringify({
    event: 'checkout.order.completed',
    payload: { merchantOrderId: orderId },
  });
  assert.equal(
    api.authenticateYC27Callback(
      v2,
      new Headers({
        'content-type': 'application/json',
        authorization: sha('unit-user:unit-password'),
      }),
    ),
    orderId,
  );
  assert.throws(
    () =>
      api.authenticateYC27Callback(
        v2,
        new Headers({
          'content-type': 'application/json',
          authorization: 'forged',
        }),
      ),
    /signature/,
  );
});

test('v2 OAuth, initiation and status use the official sandbox contract and exact order binding', async () => {
  const api = gateway('v2'),
    oldFetch = global.fetch;
  let tokenRequests = 0;
  global.fetch = async (url, request) => {
    if (url.endsWith('/v1/oauth/token')) {
      tokenRequests++;
      assert.equal(request.body.get('grant_type'), 'client_credentials');
      return Response.json({
        access_token: 'fake-oauth-token',
        expires_at: Math.floor(Date.now() / 1000) + 3600,
      });
    }
    assert.equal(request.headers.Authorization, 'O-Bearer fake-oauth-token');
    if (url.endsWith('/checkout/v2/pay')) {
      const payload = JSON.parse(request.body);
      assert.equal(payload.merchantOrderId, orderId);
      assert.equal(payload.amount, 10000);
      assert.equal(payload.paymentFlow.type, 'PG_CHECKOUT');
      return Response.json({
        orderId: 'PHONEPE-ORDER',
        state: 'PENDING',
        redirectUrl: 'https://mercury.phonepe.com/pay',
      });
    }
    assert.ok(
      url.endsWith('/checkout/v2/order/' + orderId + '/status?details=true'),
    );
    return Response.json({
      orderId: 'PHONEPE-ORDER',
      state: 'COMPLETED',
      amount: 10000,
      paymentDetails: [
        { state: 'COMPLETED', amount: 10000, transactionId: 'PROVIDER-TEST' },
      ],
    });
  };
  try {
    const created = await api.createYC27PhonePeOrder({
      orderId,
      amount: 10000,
      phone: '9000000001',
      version: 'v2',
    });
    assert.equal(created.providerOrderId, 'PHONEPE-ORDER');
    const record = {
      merchant_order_id: orderId,
      gateway_version: 'v2',
      gateway_merchant: 'TEST_CLIENT',
      provider_order_id: created.providerOrderId,
    };
    assert.equal((await api.getYC27PhonePeStatus(record)).state, 'completed');
    await assert.rejects(
      api.getYC27PhonePeStatus({ ...record, provider_order_id: 'DIFFERENT' }),
      /identity mismatch/,
    );
    assert.equal(tokenRequests, 1);
  } finally {
    global.fetch = oldFetch;
  }
});

test('gateway URL validation blocks foreign hosts, embedded credentials and HTTP checkout', () => {
  const api = gateway();
  for (const url of [
    'http://mercury.phonepe.com/pay',
    'https://phonepe.com.evil.test/pay',
    'https://attacker.test',
    'https://user:secret@mercury.phonepe.com/pay',
  ])
    assert.throws(() => api.safePhonePeCheckoutUrl(url));
  process.env.PHONEPE_BASE_URL = 'https://attacker.test/api';
  assert.equal(api.phonePeReady(), false);
});
