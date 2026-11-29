# YESCA WhatsApp inbox and Dualhook setup

The admin inbox is `/admin/whatsapp`. Only active `admin` and `super_admin`
accounts can use its APIs. The reference TD Sringeri project was read only;
no credentials, AI logic, knowledge base, or client content were copied.
The existing staff-management API now also enforces super-admin authentication,
so it cannot be used anonymously to grant inbox access. The staff screen sends
Firebase ID tokens for these operations.

## Credentials

There are two independent WhatsApp connections. Legacy Meta keeps its existing
`WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_API_VERSION`,
`WHATSAPP_WEBHOOK_VERIFY_TOKEN`, `WHATSAPP_TEMPLATE_NAME`, and
`WHATSAPP_SUCCESS_TEMPLATE_NAME`. Its OTP, registration-confirmation helpers,
and `/api/webhooks/whatsapp` callback retain their original implementation.
They do not read Dualhook configuration or write to the new inbox.

The new inbox uses only these server-side variables:

- `DUALHOOK_API_KEY`: the connection-scoped key.
- `DUALHOOK_PHONE_NUMBER_ID`: the new number's asset ID.
- `DUALHOOK_BUSINESS_ACCOUNT_ID`: the new WABA/messaging account ID.
- `DUALHOOK_API_VERSION=v25.0`: the supported Dualhook Runtime API version.
- `DUALHOOK_WEBHOOK_VERIFY_TOKEN`: the new callback's verification token.
- `DUALHOOK_WEBHOOK_SECRET`: optional secret callback suffix; defaults to the
  Dualhook verify token.

Never prefix credentials with `NEXT_PUBLIC_`. There is no fallback to legacy
Meta credentials, IDs, verification tokens, or Graph versions. The obsolete
`WHATSAPP_TRANSPORT` selector does not control either connection. The Dualhook
key, WABA ID, and phone-number ID must belong to the same connection; do not
substitute a Business Portfolio ID. Avoid duplicate blank environment entries.

## Separate callbacks

The existing Meta callback remains `/api/webhooks/whatsapp`. The new Dualhook
callback is `https://<yesca-domain>/api/webhooks/whatsapp/dualhook`. Its GET
challenge checks `DUALHOOK_WEBHOOK_VERIFY_TOKEN` and returns the plain-text
challenge. Locally the current verification-secret value was copied into the
separate Dualhook variable, preserving the value already registered in Dualhook.
Changing either variable later does not change the other connection.

Incoming events on the new callback require both the Dualhook WABA ID and
phone-number ID. Missing configuration returns 503; a mismatched account or
phone returns 403. Unsupported management fields are acknowledged without
applying message-specific phone guards or writing conversations.

Dualhook Embedded Signup message webhooks are signed by Dualhook's Meta app,
not by YESCA's Meta app. The GET verify token is not a POST signing key.
Accordingly, the new callback uses the documented account/phone target guards.
For an additional bearer-secret boundary, an alternate
callback is supported at `/api/webhooks/whatsapp/<secret>`. It uses
`DUALHOOK_WEBHOOK_SECRET` if configured, otherwise the Dualhook verify token.
The Connection panel lets an authorized admin copy this alternate URL without
displaying it in the page. Using it requires updating the callback in Dualhook;
the verify-token value can stay unchanged. Keep that URL private.

## Events and storage

- `messages`: inbound content and sent/delivered/read/failed statuses.
- `smb_message_echoes`: replies from the Business app/linked devices, edits and deletions.
- `message_echoes`: API-originated echoes when supplied by the connection.
- `history`: shared coexistence history, deduplicated with live messages by wamid.
- `smb_app_state_sync`: contact add/edit/remove events.

Incoming events are durably queued before HTTP 200. A post-response worker
projects batches into conversations/messages. Authenticated inbox refreshes
also drain pending events and recover accepted send receipts, without resending.
Failures before durable queueing return 500 so Meta can retry. Large history
imports can take multiple worker/refresh batches. History declined by the
business or missed before this deployment cannot be reconstructed by Dualhook.

Firestore collections: `whatsapp_conversations`, `whatsapp_messages`,
`whatsapp_webhook_events`, `whatsapp_outbox`, `whatsapp_settings`,
`whatsapp_contacts`. Legacy Meta OTP and registration messages are separate from
this inbox. Delivery events may arrive before send receipts
and never downgrade an already delivered/read message. Viewing a conversation
does not send read receipts or clear its internal unread count. Resolving a
conversation does not clear unread state either.

Dualhook API sends are recorded in the new inbox. The approved marketing
templates on this connection are independent of the legacy Meta OTP and
registration templates. Manual admin replies are text-only and require a live
inbound 24-hour service window. Contact
sync/history does not reopen that window. Media captions and attachment metadata
are recorded; media download/playback and outbound attachments are not implemented.
There are no AI controls or automatic conversational replies.

Manual sends use a browser request UUID and a durable reservation. Repeating the
same request cannot send twice. An uncertain network result is not retried
automatically: check WhatsApp before creating a new message. Accepted send
receipts mean API acceptance, not confirmed delivery.

## Deployment and verification

1. Deploy the Firestore index in `firebase/firestore.indexes.json` and the app.
   With Firebase CLI configured: from `firebase/`, run
   `firebase deploy --only firestore:indexes,firestore:rules`.
2. Add the separate `DUALHOOK_*` values to the deployment's environment and
   redeploy. Preserve the existing Meta `WHATSAPP_*` values.
3. Set Dualhook's callback to `/api/webhooks/whatsapp/dualhook`, or the secret
   callback shown in the inbox. Keep Meta's original callback unchanged.
   Run Dualhook's Test Ping. Until the new callback is deployed and configured,
   inbound messages and delivery/read updates cannot reach the new inbox.
4. With explicit permission, send a real inbound test from a known test number,
   reply once, reply from the Business app, and inspect delivery status updates.
5. Verify duplicate events do not duplicate messages/unread counts, pagination
   retrieves older messages, and signed-out/non-admin access is rejected.

No production messages, OTPs, Firebase resets, deployment, or credential changes
are performed by the local verification suite. Run `npm run test:whatsapp` for
isolated tests with fake Firestore and mocked transport.

## Disabled reset API

`/api/init-database` now returns HTTP 410 for GET/POST/PUT/PATCH/DELETE, with no
Firebase imports or writes. This prevents its former counter/settings reset.
The offline initialization scripts are not exposed by an HTTP route.

References:
- https://dualhook.com/docs/runtime-api
- https://dualhook.com/docs/messaging-webhook
- https://dualhook.com/docs/webhook-smb-message-echoes
- https://dualhook.com/docs/webhook-history
- https://dualhook.com/docs/webhook-smb-app-state-sync
