# YC27 implementation — stages 1–5

Implemented from branch `YC27`. The release serves a temporary coming-soon page at `/`, with the full camp homepage at `/home` and registration at `/register`. The previously completed local Firebase backup is separate from the repository.

## Camp and form

`src/lib/camps/yc27.ts` defines January 13–16, 2027, Raj Pushpa Function Hall, Kurnool, the theme “In His Footsteps.” / “ఆయన అడుగుజాడల్లో”, contacts, ages and prices. Hero/carousel/image layouts are retained; artwork can be supplied later.

- Normal: minimum ₹400. Faithbox: minimum ₹100. Youth age: 15–40 on January 13, 2027.
- Additional contribution is separate, in whole rupees. Total contribution is capped at ₹1,00,000; confirm the merchant-specific limit during gateway smoke testing.
- The existing `PriceSelector` component is reused: the same slider mapping and contribution stops, with YC27 minimums of ₹400/₹100. Volunteer registration keeps its original defaults.
- Kids: ₹200 remains public camp information; no online kids registration.
- Name + phone precede the existing WhatsApp/SMS OTP modal. Same-phone name matches are explicit profile choices; no match opens the full prefilled form. Lookup failures stay errors.
- DOB is retained in prefill; age is calculated on the camp date or suggested from an age with a known source year. Reopening does not repeatedly increment it.
- Shared family phones support multiple members. No old-number recovery or automatic member merging is introduced.

## Database

All YC27 writes use the server Admin SDK. Updated local Firestore rules deny client mutations of YC27 registrations and payments; deploy these rules before opening checkout.

| Path | Purpose |
| --- | --- |
| `camps/YC27` | Public camp metadata, created additively if absent on the first authorized draft |
| `camps/YC27/registration_drafts/{uuid}` | Owner, verified phone, selected member, validated form snapshot, server-calculated price, active order and progress |
| `camps/YC27/registration_claims/{hash}` | Stable draft per selected member, or normalized name + verified phone for a new attendee |
| `camps/YC27/payments/{YC27_randomId}` | Every payment attempt and verified gateway evidence |
| `camps/YC27/provider_transactions/{hash}` | Prevents one provider transaction being allocated to different orders |
| `camps/YC27/registrations/YC27-{memberId}` | One paid YC27 registration per permanent member |
| `members/{YESCA####}` | Returning profile update or new permanent member, only after verified payment |
| `users/{uid}/member_links/{memberId}` | Explicit account/member links for shared phones |
| `users/{uid}.member_ids` | Additive member list; existing singular `member_id` is preserved |
| `settings/counters` | Permanent-member and YC27 registration sequences, updated transactionally |
| `audit_logs/YC27_{orderId}` | Confirmation audit record in the same transaction |

Returning members keep their IDs. New IDs use the existing counter aliases, check for collisions, and never overwrite an existing member. YC26 sequences and records remain unchanged. `registered_camps` gains YC27. New members start with `attended_camps: []`; existing verified attendance remains untouched. Registration/payment does not add attendance or collect a Faithbox. Unmatched self-declared YC26 attendees get `member_link_review_required: true` for later staff review.

## API and payment flow

1. `POST /api/camps/YC27/profiles`: read-only profile suggestions under the verified Auth phone.
2. `POST /api/camps/YC27/registrations`: save a validated draft, recompute fees on the server, and reject unauthorized member IDs/phones. Body-supplied totals and review flags are not trusted.
3. `/register/yc27/payment?draft=...&start=1`: recoverable payment journey for the saved draft.
4. `POST /api/camps/YC27/payments`: transactionally reserve one order before contacting PhonePe; repeated requests resume the active order.
5. `GET/POST /api/camps/YC27/payments/return`: 303 redirect to the payment page; never trusts browser-supplied payment status.
6. `POST /api/camps/YC27/payments/callback`: authenticate the callback, then independently query the PhonePe status API.
7. `POST /api/camps/YC27/payments/status`: owner-only status/reconciliation and receipt, including recovery after refresh or phone verification again.

Matching merchant/order/amount, completed gateway status and a provider transaction ID are required for confirmation. Member, account links, registration, payment, counters and audit record commit atomically. Replies are private/no-store and contain no gateway secrets, raw provider responses or bank details. Return URLs carry only opaque order IDs; the receipt still requires the authenticated owner.

Duplicate submissions, tabs and callbacks do not create additional records. Pending/ambiguous payments remain bound to their original order; local elapsed time never declares payment failure. Retry is enabled only after PhonePe positively reports `FAILED`. Saved attendee details stay immutable once an order exists. A late paid older attempt is recorded as `duplicate_paid` with `refund_review_required: true`; it cannot overwrite an existing registration. No refund is performed automatically.

Mismatched payments, changed member-phone links and counter collisions are held for staff review. If initiation gives an ambiguous result and the gateway never recognizes the order, staff must reconcile it before another payment is released. The UI provides status checking and camp contact details. A dedicated reconciliation/refund admin interface is a later stage.

## Configuration and launch

Server-only variables are documented in `.env.example`:

- `YC27_REGISTRATION_OPEN=false` by default. Browser flags cannot override it.
- `YC27_PAYMENT_ORIGIN`: HTTPS origin serving the YC27 callback/return page; falls back to existing `NEXT_PUBLIC_URL`.
- Default v1: `YC27_PHONEPE_API_VERSION=v1` and the existing merchant ID, salt key/index and `PHONEPE_BASE_URL`. Existing YC26/donation/volunteer endpoints are retained.
- Optional v2: set version to `v2`, `YC27_PHONEPE_ENV=SANDBOX` or `PRODUCTION`, the three `PHONEPE_CLIENT_*` credentials, and dedicated `YC27_PHONEPE_WEBHOOK_USERNAME/PASSWORD`. Configure SHA webhook authentication for `/api/camps/YC27/payments/callback` in the matching PhonePe dashboard environment. HMAC webhook mode is not implemented.

The local credentials currently point to PhonePe preproduction. A read-only lookup for a generated nonexistent sandbox order returned HTTP 204 with an empty body. This does **not** confirm merchant/API compatibility or prove checkout works. No provider order or real payment was created during implementation.

The existing live `yescateam0` Vercel project uses production PhonePe configuration. Its read-only lookup for a generated nonexistent reference returned HTTP 200 / `TRANSACTION_NOT_FOUND`. No transaction was initiated. The root domain redirects to `www.yescateam.com`. The live project is connected to the `sandeshapparala/yescateam0` repository; this workspace's remote is `Yesca-John/yescateam`. Verify the deployed commit on the domain when releasing this workspace.

Before opening checkout: deploy updated rules and application to the intended HTTPS origin, verify merchant API version/credentials and callback setup, complete sandbox payments for new/returning attendees and both categories, verify callbacks and Firebase receipts, then enable the server gate. Production needs production merchant credentials and a controlled live smoke test. The gate remains closed locally.

The old YC26 WhatsApp confirmation template is not used for YC27. On-page confirmation is implemented; automated WhatsApp confirmation needs an approved YC27 template later. Existing OTP transport, webhook URLs/secrets and inbox behavior are retained.

PhonePe references: [Create payment](https://developer.phonepe.com/payment-gateway/website-integration/standard-checkout/api-integration/api-reference/create-payment), [Authorization](https://developer.phonepe.com/payment-gateway/website-integration/standard-checkout/api-integration/api-reference/authorization), [Order status](https://developer.phonepe.com/payment-gateway/website-integration/standard-checkout/api-integration/api-reference/order-status), [Webhook handling](https://developer.phonepe.com/payment-gateway/website-integration/standard-checkout/api-integration/api-reference/webhook).

## Verification and review

- `pnpm test:yc27`: lifecycle, pricing, authorization, account links, signing, v1/v2 adapter contracts, concurrency/idempotency, failure/retry and return safety with in-memory database/provider doubles.
- `pnpm test:whatsapp`: existing OTP/inbox/legacy confirmation regression tests.
- TypeScript, focused ESLint and production build.
- `node tests/registration/preview.cjs`: isolated sample journey on loopback port 4177 while the app runs on 3027. Scenario selector includes pending, confirmed, failed and review-required screens. It imports no Firebase adapter and never sends OTPs or calls PhonePe.

Tests use doubles rather than production writes or real gateway charges; no Firestore emulator is configured here. Passing local checks does not replace merchant sandbox/deployment smoke testing.

## Remaining operational stages

YC27 admin camp selection/reporting, staff check-in and `attended_camps` maintenance, unmatched-member linking, reconciliation/refund operations, YC27 notification templates, final artwork and launch verification remain separate work. Legacy `CURRENT_CAMP` stays YC26, so existing admin/front-desk screens are not yet YC27-ready.
