import { createHash, timingSafeEqual } from 'node:crypto';

export type PhonePeVersion = 'v1' | 'v2';
export interface VerifiedPhonePeStatus {
  state: 'pending' | 'completed' | 'failed';
  amount: number | null;
  merchantOrderId: string;
  providerOrderId: string | null;
  transactionId: string | null;
}

const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');
const required = (name: string) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing ${name}`);
  return value;
};
export function phonePeVersion(): PhonePeVersion {
  const version = process.env.YC27_PHONEPE_API_VERSION || 'v1';
  if (version !== 'v1' && version !== 'v2')
    throw new Error('Invalid PhonePe API version');
  return version;
}
function origin() {
  const url = new URL(
    process.env.YC27_PAYMENT_ORIGIN || required('NEXT_PUBLIC_URL'),
  );
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== '/'
  )
    throw new Error('YC27 payment origin must be an HTTPS origin');
  return url.origin;
}
function v1Base() {
  const url = new URL(required('PHONEPE_BASE_URL'));
  if (
    url.protocol !== 'https:' ||
    !['api.phonepe.com', 'api-preprod.phonepe.com'].includes(url.hostname) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error('Invalid PhonePe API origin');
  return url.href.replace(/\/$/, '');
}
function v2Base() {
  const environment = required('YC27_PHONEPE_ENV');
  if (!['SANDBOX', 'PRODUCTION'].includes(environment))
    throw new Error('Invalid PhonePe environment');
  return environment === 'PRODUCTION'
    ? 'https://api.phonepe.com/apis/pg'
    : 'https://api-preprod.phonepe.com/apis/pg-sandbox';
}
export function phonePeReady() {
  try {
    origin();
    if (phonePeVersion() === 'v1') {
      v1Base();
      for (const key of [
        'PHONEPE_MERCHANT_ID',
        'PHONEPE_SALT_KEY',
        'PHONEPE_SALT_INDEX',
      ])
        required(key);
    } else {
      v2Base();
      for (const key of [
        'PHONEPE_CLIENT_ID',
        'PHONEPE_CLIENT_SECRET',
        'PHONEPE_CLIENT_VERSION',
        'YC27_PHONEPE_WEBHOOK_USERNAME',
        'YC27_PHONEPE_WEBHOOK_PASSWORD',
      ])
        required(key);
    }
    return true;
  } catch {
    return false;
  }
}

// Never expose gateway errors, tokens, raw responses or instrument details to the browser.
async function jsonRequest(url: string, init: RequestInit) {
  const response = await fetch(url, {
    ...init,
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
    redirect: 'error',
  });
  if (!response.ok) throw new Error('PhonePe request could not be verified');
  return response.json();
}
let tokenCache: { token: string; expires: number; key: string } | null = null;
async function v2Token() {
  const clientId = required('PHONEPE_CLIENT_ID');
  const secret = required('PHONEPE_CLIENT_SECRET');
  const version = required('PHONEPE_CLIENT_VERSION');
  const base = v2Base();
  const key = sha256(`${base}:${clientId}:${version}:${secret}`);
  if (tokenCache?.key === key && tokenCache.expires > Date.now() + 60000)
    return tokenCache.token;
  const url = base.includes('api-preprod.')
    ? `${base}/v1/oauth/token`
    : 'https://api.phonepe.com/apis/identity-manager/v1/oauth/token';
  const result = await jsonRequest(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: secret,
      client_version: version,
      grant_type: 'client_credentials',
    }),
  });
  if (
    typeof result.access_token !== 'string' ||
    typeof result.expires_at !== 'number'
  )
    throw new Error('Invalid PhonePe authorization');
  tokenCache = {
    key,
    token: result.access_token,
    expires: result.expires_at * 1000,
  };
  return tokenCache.token;
}

export function safePhonePeCheckoutUrl(value: unknown): string {
  if (typeof value !== 'string')
    throw new Error('Missing PhonePe checkout URL');
  const url = new URL(value);
  if (
    url.protocol !== 'https:' ||
    !(
      url.hostname === 'phonepe.com' || url.hostname.endsWith('.phonepe.com')
    ) ||
    url.username ||
    url.password
  )
    throw new Error('Invalid PhonePe checkout URL');
  return url.href;
}

export async function createYC27PhonePeOrder(input: {
  orderId: string;
  amount: number;
  phone: string;
  version: PhonePeVersion;
}) {
  const returnUrl = `${origin()}/api/camps/YC27/payments/return?order=${input.orderId}`;
  if (input.version === 'v1') {
    const payload = {
      merchantId: required('PHONEPE_MERCHANT_ID'),
      merchantTransactionId: input.orderId,
      merchantUserId: `YC27_${sha256(input.phone).slice(0, 24)}`,
      amount: input.amount,
      redirectUrl: returnUrl,
      redirectMode: 'REDIRECT',
      callbackUrl: `${origin()}/api/camps/YC27/payments/callback`,
      mobileNumber: input.phone,
      paymentInstrument: { type: 'PAY_PAGE' },
    };
    const encoded = Buffer.from(JSON.stringify(payload)).toString('base64');
    const result = await jsonRequest(`${v1Base()}/pg/v1/pay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-VERIFY': `${sha256(encoded + '/pg/v1/pay' + required('PHONEPE_SALT_KEY'))}###${required('PHONEPE_SALT_INDEX')}`,
      },
      body: JSON.stringify({ request: encoded }),
    });
    if (
      result.success !== true ||
      result.data?.merchantTransactionId !== input.orderId ||
      result.data?.merchantId !== required('PHONEPE_MERCHANT_ID')
    )
      throw new Error('PhonePe did not accept the order');
    return {
      redirectUrl: safePhonePeCheckoutUrl(
        result.data?.instrumentResponse?.redirectInfo?.url,
      ),
      providerOrderId: null,
      merchantId: required('PHONEPE_MERCHANT_ID'),
    };
  }
  const result = await jsonRequest(`${v2Base()}/checkout/v2/pay`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `O-Bearer ${await v2Token()}`,
    },
    body: JSON.stringify({
      merchantOrderId: input.orderId,
      amount: input.amount,
      expireAfter: 1200,
      metaInfo: { udf1: 'YC27' },
      paymentFlow: {
        type: 'PG_CHECKOUT',
        merchantUrls: { redirectUrl: returnUrl },
      },
    }),
  });
  if (typeof result.orderId !== 'string' || result.state !== 'PENDING')
    throw new Error('PhonePe did not accept the order');
  return {
    redirectUrl: safePhonePeCheckoutUrl(result.redirectUrl),
    providerOrderId: result.orderId,
    merchantId: required('PHONEPE_CLIENT_ID'),
  };
}

export async function getYC27PhonePeStatus(order: {
  merchant_order_id: string;
  gateway_version: PhonePeVersion;
  gateway_merchant: string;
  provider_order_id: string | null;
}): Promise<VerifiedPhonePeStatus> {
  const id = order.merchant_order_id;
  if (order.gateway_version === 'v1') {
    const merchant = required('PHONEPE_MERCHANT_ID');
    if (merchant !== order.gateway_merchant)
      throw new Error('PhonePe merchant changed');
    const path = `/pg/v1/status/${merchant}/${id}`;
    const result = await jsonRequest(`${v1Base()}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        'X-MERCHANT-ID': merchant,
        'X-VERIFY': `${sha256(path + required('PHONEPE_SALT_KEY'))}###${required('PHONEPE_SALT_INDEX')}`,
      },
    });
    const data = result.data;
    if (data?.merchantId !== merchant || data?.merchantTransactionId !== id)
      throw new Error('PhonePe order identity mismatch');
    return {
      state:
        result.success === true &&
        result.code === 'PAYMENT_SUCCESS' &&
        data.state === 'COMPLETED'
          ? 'completed'
          : data.state === 'FAILED' && result.code !== 'PAYMENT_SUCCESS'
            ? 'failed'
            : 'pending',
      amount: Number.isSafeInteger(data.amount) ? data.amount : null,
      merchantOrderId: id,
      providerOrderId: null,
      transactionId:
        typeof data.transactionId === 'string' ? data.transactionId : null,
    };
  }
  if (required('PHONEPE_CLIENT_ID') !== order.gateway_merchant)
    throw new Error('PhonePe merchant changed');
  const result = await jsonRequest(
    `${v2Base()}/checkout/v2/order/${id}/status?details=true`,
    { headers: { Authorization: `O-Bearer ${await v2Token()}` } },
  );
  if (
    typeof result.orderId !== 'string' ||
    (order.provider_order_id && result.orderId !== order.provider_order_id)
  )
    throw new Error('PhonePe order identity mismatch');
  const completed = Array.isArray(result.paymentDetails)
    ? result.paymentDetails.find(
        (item: { state?: string; amount?: number }) =>
          item.state === 'COMPLETED' && item.amount === result.amount,
      )
    : null;
  return {
    state:
      result.state === 'COMPLETED' && completed
        ? 'completed'
        : result.state === 'FAILED'
          ? 'failed'
          : 'pending',
    amount: Number.isSafeInteger(result.amount) ? result.amount : null,
    merchantOrderId: id,
    providerOrderId: result.orderId,
    transactionId:
      typeof completed?.transactionId === 'string'
        ? completed.transactionId
        : null,
  };
}

function equalSecret(a: string, b: string) {
  return (
    a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
  );
}
export function authenticateYC27Callback(
  rawBody: string,
  headers: Headers,
): string {
  let body;
  const json = headers.get('content-type')?.includes('application/json');
  try {
    body = json
      ? JSON.parse(rawBody)
      : Object.fromEntries(new URLSearchParams(rawBody));
  } catch {
    throw new Error('Invalid callback');
  }
  if (typeof body.response === 'string') {
    const expected = `${sha256(body.response + required('PHONEPE_SALT_KEY'))}###${required('PHONEPE_SALT_INDEX')}`;
    if (!equalSecret(headers.get('x-verify') || '', expected))
      throw new Error('Invalid callback signature');
    const decoded = JSON.parse(
      Buffer.from(body.response, 'base64').toString('utf8'),
    );
    if (decoded.data?.merchantId !== required('PHONEPE_MERCHANT_ID'))
      throw new Error('Invalid callback merchant');
    return decoded.data?.merchantTransactionId;
  }
  const expected = sha256(
    `${required('YC27_PHONEPE_WEBHOOK_USERNAME')}:${required('YC27_PHONEPE_WEBHOOK_PASSWORD')}`,
  );
  if (!equalSecret(headers.get('authorization') || '', expected))
    throw new Error('Invalid callback signature');
  if (
    ![
      'checkout.order.completed',
      'checkout.order.failed',
      'pg.order.completed',
      'pg.order.failed',
    ].includes(body.event)
  )
    throw new Error('Unsupported callback event');
  return body.payload?.merchantOrderId;
}
