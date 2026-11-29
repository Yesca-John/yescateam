const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadTs, FakeDb, firebaseMocks } = require('./harness.cjs');
const { NextRequest } = require('next/server');
const originalEnv = { ...process.env };
const originalFetch = global.fetch;
afterEach(() => { process.env = { ...originalEnv }; global.fetch = originalFetch; });

function configure() {
  process.env.WHATSAPP_TRANSPORT = 'meta'; // A legacy setting cannot reroute the new inbox.
  process.env.WHATSAPP_API_VERSION = 'v22.0';
  process.env.DUALHOOK_API_KEY = 'dh_live_TEST_ONLY';
  process.env.WHATSAPP_ACCESS_TOKEN = 'META_TEST_ONLY';
  process.env.WHATSAPP_PHONE_NUMBER_ID = '987654';
  process.env.WHATSAPP_BUSINESS_ACCOUNT_ID = '111111';
  process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = 'legacy-only-verification-secret';
  process.env.DUALHOOK_PHONE_NUMBER_ID = '123456';
  process.env.DUALHOOK_BUSINESS_ACCOUNT_ID = '654321';
  process.env.DUALHOOK_API_VERSION = 'v25.0';
  process.env.DUALHOOK_WEBHOOK_VERIFY_TOKEN = 'test-only-verification-secret';
  delete process.env.DUALHOOK_WEBHOOK_SECRET;
}
function payload(field, value) {
  return { object: 'whatsapp_business_account', entry: [{ id: '654321', changes: [{ field, value: { metadata: { phone_number_id: '123456', display_phone_number: '919999999999' }, ...value } }] }] };
}
function incoming(id = 'wamid.inbound', timestamp = String(Math.floor(Date.now() / 1000))) {
  return { id, from: '919123456789', type: 'text', timestamp, text: { body: 'Hello YESCA' } };
}

test('retired initializer returns 410 for every former mutation with no Firebase access', async () => {
  const route = loadTs('src/app/api/init-database/route.ts', { '@/lib/firebase/admin': new Proxy({}, { get() { throw new Error('Must not access Firebase'); } }) });
  for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) assert.equal((await route[method]()).status, 410);
});

test('normalizes Indian numbers and routes only the connection key to Dualhook', async () => {
  configure(); const db = new FakeDb(); let calls = 0;
  global.fetch = async (url, init) => {
    calls++; assert.equal(url, 'https://api.dualhook.com/v25.0/123456/messages');
    assert.equal(init.headers.Authorization, 'Bearer dh_live_TEST_ONLY');
    assert.equal(JSON.parse(init.body).to, '919123456789');
    return Response.json({ messages: [{ id: 'wamid.send' }] });
  };
  const { dispatchWhatsApp } = loadTs('src/lib/whatsapp/transport.ts', firebaseMocks(db));
  const context = { preview: 'Hello', source: 'admin', requestKey: 'staff:same-request' };
  const body = { to: '9123456789', type: 'text', text: { body: 'Hello' } };
  await Promise.all([dispatchWhatsApp(body, context), dispatchWhatsApp(body, context).catch(e => assert.equal(e.status, 409))]);
  await dispatchWhatsApp(body, context);
  assert.equal(calls, 1);
  assert.equal(db.data.get('whatsapp_settings/stats').outbound, 1);
});

test('missing Dualhook key fails closed instead of falling back to the retained Meta token', async () => {
  configure(); delete process.env.DUALHOOK_API_KEY;
  global.fetch = async () => { throw new Error('Must not send'); };
  const { dispatchWhatsApp } = loadTs('src/lib/whatsapp/transport.ts', firebaseMocks(new FakeDb()));
  await assert.rejects(dispatchWhatsApp({ to: '9123456789', type: 'text' }, { preview: 'x', source: 'admin' }), e => e.status === 503);
});

test('OTP is sent from the Dualhook number with the otp_auth template and never enters the inbox', async () => {
  configure(); delete process.env.WHATSAPP_TEMPLATE_NAME; delete process.env.WHATSAPP_TEMPLATE_LANGUAGE;
  const db = new FakeDb();
  global.fetch = async (url, init) => {
    assert.equal(url, 'https://api.dualhook.com/v25.0/123456/messages');
    assert.equal(init.headers.Authorization, 'Bearer dh_live_TEST_ONLY');
    const sent = JSON.parse(init.body);
    assert.equal(sent.to, '919123456789');
    assert.equal(sent.template.name, 'otp_auth');
    assert.equal(sent.template.language.code, 'en_US');
    assert.equal(sent.template.components[0].parameters[0].text, '482763');
    assert.equal(sent.template.components[1].parameters[0].text, '482763');
    return Response.json({ messages: [{ id: 'wamid.otp' }] });
  };
  const { sendWhatsAppOTPWithTemplate } = loadTs('src/lib/whatsapp/send-otp.ts', firebaseMocks(db));
  assert.equal((await sendWhatsAppOTPWithTemplate('9123456789', '482763')).success, true);
  assert.ok(!JSON.stringify([...db.data]).includes('482763'));
  assert.equal(db.writes, 0);
});

test('duplicate live messages count once; a repeated echo does not duplicate a send', async () => {
  configure(); const db = new FakeDb(); const mocks = firebaseMocks(db);
  const { webhookSchema, parseWebhookEvents } = loadTs('src/lib/whatsapp/events.ts', mocks);
  const { queueInboxEvents, drainInboxEvents, recordOutbound } = loadTs('src/lib/whatsapp/store.ts', mocks);
  const events = parseWebhookEvents(webhookSchema.parse(payload('messages', { messages: [incoming()] })));
  await queueInboxEvents([...events, ...events]); await drainInboxEvents();
  const conversation = db.data.get('whatsapp_conversations/919123456789');
  assert.equal(conversation.unreadCount, 1); assert.equal(conversation.messageCount, 1);
  const { message } = events[0];
  await recordOutbound({ ...message, id: 'wamid.outbound', direction: 'outbound', source: 'admin', status: 'accepted' });
  const echo = parseWebhookEvents(webhookSchema.parse(payload('smb_message_echoes', { message_echoes: [{ ...incoming('wamid.outbound'), from: '919999999999', to: '919123456789' }] })));
  await queueInboxEvents(echo); await drainInboxEvents();
  assert.equal(db.data.get('whatsapp_conversations/919123456789').messageCount, 2);
  assert.equal(db.data.get('whatsapp_settings/stats').outbound, 1);
  assert.equal(db.data.get('whatsapp_conversations/919123456789').unreadCount, 1);
});

test('out-of-order delivery status survives a later send receipt and stale failures', async () => {
  const db = new FakeDb(); const { applyInboxEvent, recordOutbound, documentId } = loadTs('src/lib/whatsapp/store.ts', firebaseMocks(db));
  await applyInboxEvent({ kind: 'status', eventId: 'delivered', messageId: 'id', phone: '919123456789', status: 'delivered', timestamp: Date.now(), error: null });
  await recordOutbound({ id: 'id', phone: '919123456789', text: 'Hello', type: 'text', source: 'admin', direction: 'outbound', timestamp: Date.now(), status: 'accepted' });
  await applyInboxEvent({ kind: 'status', eventId: 'late-failure', messageId: 'id', phone: '919123456789', status: 'failed', timestamp: Date.now(), error: 'late' });
  assert.equal(db.data.get(`whatsapp_messages/${documentId('id')}`).status, 'delivered');
  assert.equal(db.data.get('whatsapp_settings/stats').failed, 0);
});

test('history does not create unread messages or reopen the reply window', async () => {
  const db = new FakeDb(); const mocks = firebaseMocks(db);
  const { webhookSchema, parseWebhookEvents } = loadTs('src/lib/whatsapp/events.ts', mocks);
  const { applyInboxEvent } = loadTs('src/lib/whatsapp/store.ts', mocks);
  const events = parseWebhookEvents(webhookSchema.parse(payload('history', { history: [{ threads: [{ id: '919123456789', messages: [incoming()] }] }] })));
  await applyInboxEvent(events[0]);
  const conversation = db.data.get('whatsapp_conversations/919123456789');
  assert.equal(conversation.unreadCount, 0); assert.equal(conversation.lastInboundAt, 0);
  const live = parseWebhookEvents(webhookSchema.parse(payload('messages', { messages: [incoming()] })));
  await applyInboxEvent(live[0]); await applyInboxEvent(live[0]);
  const updated = db.data.get('whatsapp_conversations/919123456789');
  assert.equal(updated.messageCount, 1); assert.equal(updated.unreadCount, 1);
  assert.ok(updated.lastInboundAt > 0);
});

test('target validation rejects another phone/WABA but tolerates management events without message metadata', () => {
  const { webhookSchema, assertWebhookTarget } = loadTs('src/lib/whatsapp/events.ts');
  const body = webhookSchema.parse(payload('messages', { messages: [incoming()] }));
  assert.throws(() => assertWebhookTarget(body, 'wrong', '654321'));
  assert.throws(() => assertWebhookTarget(body, '123456', 'wrong'));
  assert.doesNotThrow(() => assertWebhookTarget(webhookSchema.parse({ object: 'whatsapp_business_account', entry: [{ id: '654321', changes: [{ field: 'account_update', value: {} }] }] }), '123456', '654321'));
});

test('admin inbox rejects unauthenticated, ordinary, front-desk and disabled users', async () => {
  const db = new FakeDb(); const { requireWhatsAppAdmin } = loadTs('src/lib/auth/admin-api.ts', firebaseMocks(db));
  await assert.rejects(requireWhatsAppAdmin(new NextRequest('http://localhost/api/admin/whatsapp')), e => e.status === 401);
  for (const role of ['user', 'front_desk', 'admin-disabled']) {
    db.data.set('roles/staff', { role: role === 'admin-disabled' ? 'admin' : role, active: role !== 'admin-disabled' });
    await assert.rejects(requireWhatsAppAdmin(new NextRequest('http://localhost/api/admin/whatsapp', { headers: { Authorization: 'Bearer valid' } })), e => e.status === 403);
  }
  db.data.set('roles/staff', { role: 'admin', active: true });
  assert.equal((await requireWhatsAppAdmin(new NextRequest('http://localhost/api/admin/whatsapp', { headers: { Authorization: 'Bearer valid' } }))).uid, 'staff');
});

test('GET conversation and resolve preserve unread counts, and expired reply windows reject sends', async () => {
  const db = new FakeDb(); db.data.set('roles/staff', { role: 'admin', active: true });
  db.data.set('whatsapp_conversations/919123456789', { phone: '919123456789', unreadCount: 4, status: 'open', lastInboundAt: Date.now() - 90000000 });
  const mocks = firebaseMocks(db); const context = { params: Promise.resolve({ phone: '919123456789' }) };
  const route = loadTs('src/app/api/admin/whatsapp/[phone]/route.ts', mocks);
  const req = (method = 'GET', body) => new NextRequest('http://localhost/api/admin/whatsapp/919123456789', { method, headers: { Authorization: 'Bearer valid', 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const before = db.writes;
  assert.equal((await route.GET(req(), context)).status, 200); assert.equal(db.writes, before);
  assert.equal((await route.PATCH(req('PATCH', { status: 'resolved' }), context)).status, 200);
  assert.equal(db.data.get('whatsapp_conversations/919123456789').unreadCount, 4);
  global.fetch = async () => { throw new Error('Must not send'); };
  const reply = loadTs('src/app/api/admin/whatsapp/[phone]/reply/route.ts', mocks);
  assert.equal((await reply.POST(req('POST', { text: 'Hello', requestId: 'b0862dd0-7938-480a-b21d-815d3515c793' }), context)).status, 409);
});

test('pagination retrieves all conversations with equal timestamps without duplicates', async () => {
  const db = new FakeDb();
  for (let i = 0; i < 121; i++) db.data.set(`whatsapp_conversations/${919000000000 + i}`, { phone: String(919000000000 + i), lastMessageAt: 100 });
  const { listConversations } = loadTs('src/lib/whatsapp/store.ts', firebaseMocks(db));
  let cursor; const phones = [];
  do { const page = await listConversations(cursor); phones.push(...page.items.map(item => item.phone)); cursor = page.nextCursor; } while (cursor);
  assert.equal(phones.length, 121); assert.equal(new Set(phones).size, 121);
});

test('new Dualhook callback verifies its own token and queues all entries before acknowledging', async () => {
  configure(); const db = new FakeDb(); const jobs = [];
  const actualNext = require('next/server');
  const route = loadTs('src/app/api/webhooks/whatsapp/dualhook/route.ts', firebaseMocks(db, { 'next/server': { ...actualNext, after: job => jobs.push(job) } }));
  const handshake = new NextRequest('http://localhost/api/webhooks/whatsapp/dualhook?hub.mode=subscribe&hub.verify_token=test-only-verification-secret&hub.challenge=12345');
  assert.equal(await (await route.GET(handshake)).text(), '12345');
  const body = payload('messages', { messages: [incoming()] });
  body.entry.push(...payload('smb_message_echoes', { message_echoes: [{ ...incoming('echo2'), to: '919123456789' }] }).entry);
  const post = await route.POST(new NextRequest('http://localhost/api/webhooks/whatsapp/dualhook', { method: 'POST', body: JSON.stringify(body) }));
  assert.equal(post.status, 200); assert.equal([...db.data.values()].filter(item=>item.state==='pending').length, 2);
  await jobs[0]();
  assert.equal(db.data.get('whatsapp_settings/stats').inbound, 1);
  assert.equal(db.data.get('whatsapp_settings/stats').outbound, 1);
});

test('Dualhook callback fails closed without its WABA and optional secret path uses only its token', async () => {
  configure(); delete process.env.DUALHOOK_BUSINESS_ACCOUNT_ID;
  const db = new FakeDb(); const actualNext = require('next/server');
  const mocks = firebaseMocks(db, { 'next/server': { ...actualNext, after: () => {} } });
  const route = loadTs('src/app/api/webhooks/whatsapp/dualhook/route.ts', mocks);
  const request = () => new NextRequest('http://localhost/api/webhooks/whatsapp', { method: 'POST', body: JSON.stringify(payload('messages', { messages: [incoming()] })) });
  assert.equal((await route.POST(request())).status, 503);
  const alternate = loadTs('src/app/api/webhooks/whatsapp/[key]/route.ts', mocks);
  assert.equal((await alternate.POST(request(), {params:Promise.resolve({key:'wrong'})})).status, 403);
  assert.equal((await alternate.POST(request(), {params:Promise.resolve({key:'test-only-verification-secret'})})).status, 200);
});

test('missing Dualhook phone cannot fall back to a configured legacy Meta phone', async () => {
  configure(); delete process.env.DUALHOOK_PHONE_NUMBER_ID;
  const db = new FakeDb();
  global.fetch = async () => { throw new Error('Must not send'); };
  const { dispatchWhatsApp } = loadTs('src/lib/whatsapp/transport.ts', firebaseMocks(db));
  await assert.rejects(dispatchWhatsApp({to:'9123456789',type:'text'}, {preview:'Hello',source:'admin'}), e => e.status === 503);
  assert.equal(db.writes, 0);
});

test('Meta and Dualhook callbacks verify independently and cannot share inbox writes', async () => {
  configure(); const db = new FakeDb();
  const mocks = firebaseMocks(db, {'next/server': {...require('next/server'),after:()=>{}}});
  const legacy = loadTs('src/app/api/webhooks/whatsapp/route.ts', mocks);
  const dualhook = loadTs('src/app/api/webhooks/whatsapp/dualhook/route.ts', mocks);
  const verify = token => new NextRequest(`http://localhost/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=${token}&hub.challenge=12345`);
  assert.equal((await legacy.GET(verify('legacy-only-verification-secret'))).status, 200);
  assert.equal((await legacy.GET(verify('test-only-verification-secret'))).status, 403);
  assert.equal((await dualhook.GET(verify('legacy-only-verification-secret'))).status, 403);
  const body = payload('messages', {messages:[incoming()]});
  body.entry[0].id = '111111'; body.entry[0].changes[0].value.metadata.phone_number_id = '987654';
  assert.equal((await dualhook.POST(new NextRequest('http://localhost/api/webhooks/whatsapp/dualhook', {method:'POST',body:JSON.stringify(body)}))).status,403);
  assert.equal(db.writes,0);
});

test('legacy registration confirmation uses its existing Meta phone and template', async () => {
  configure(); const db = new FakeDb(); process.env.WHATSAPP_SUCCESS_TEMPLATE_NAME = 'legacy_registration';
  global.fetch = async (url, init) => {
    assert.equal(url, 'https://graph.facebook.com/v22.0/987654/messages');
    assert.equal(init.headers.Authorization,'Bearer META_TEST_ONLY');
    assert.equal(JSON.parse(init.body).template.name,'legacy_registration');
    return Response.json({messages:[{id:'wamid.legacy.registration'}]});
  };
  const {sendRegistrationConfirmation}=loadTs('src/lib/whatsapp/send-confirmation.ts',firebaseMocks(db));
  assert.equal((await sendRegistrationConfirmation('919123456789','Sample','YESCA0001')).success,true);
  assert.equal(db.writes,0);
});

test('ambiguous send is recorded as unconfirmed and the same request cannot resend', async () => {
  configure(); const db = new FakeDb(); let calls = 0;
  global.fetch = async () => { calls++; throw new Error('network disconnected'); };
  const { dispatchWhatsApp } = loadTs('src/lib/whatsapp/transport.ts', firebaseMocks(db));
  const send = () => dispatchWhatsApp({ to:'9123456789', type:'text' }, { preview:'Example', source:'admin', requestKey:'same-uncertain-request' });
  await assert.rejects(send(), error=>error.status===504);
  await assert.rejects(send(), error=>error.status===409);
  assert.equal(calls,1);
  assert.equal([...db.data.values()].find(item=>item._stored).status,'unknown');
});

test('contact removal, stale contact sync and app edits are handled without creating extra messages', async () => {
  const db = new FakeDb(); const { applyInboxEvent, documentId } = loadTs('src/lib/whatsapp/store.ts', firebaseMocks(db));
  await applyInboxEvent({kind:'contact',eventId:'add-contact',phone:'919123456789',name:'Sample contact',timestamp:200});
  await applyInboxEvent({kind:'contact',eventId:'stale-contact',phone:'919123456789',name:'Old name',timestamp:100});
  assert.equal(db.data.get('whatsapp_contacts/919123456789').name,'Sample contact');
  await applyInboxEvent({kind:'message',eventId:'message:edit-me',contactName:null,historical:false,message:{id:'edit-me',phone:'919123456789',direction:'outbound',type:'text',text:'Before',timestamp:200,status:'sent',source:'business_app'}});
  await applyInboxEvent({kind:'edit',eventId:'edited',messageId:'edit-me',text:'After',timestamp:300});
  assert.equal(db.data.get(`whatsapp_messages/${documentId('edit-me')}`).text,'After');
  assert.equal(db.data.get('whatsapp_conversations/919123456789').lastMessage,'After');
  assert.equal(db.data.get('whatsapp_conversations/919123456789').messageCount,1);
  await applyInboxEvent({kind:'contact',eventId:'remove-contact',phone:'919123456789',name:null,timestamp:400});
  assert.equal(db.data.get('whatsapp_conversations/919123456789').contactName,null);
});

test('staff-management API cannot be used to grant inbox access without a super-admin session', async () => {
  const db = new FakeDb(); const route=loadTs('src/app/api/admin/users/route.ts',firebaseMocks(db));
  for(const method of ['GET','POST','PATCH','DELETE']) {
    const req = new NextRequest('http://localhost/api/admin/users', {method,...(method!=='GET'?{body:'{}'}:{})});
    assert.equal((await route[method](req)).status,401);
  }
  assert.equal(db.writes,0);
});

test('YC27 confirmation uses registeration_success2 on Dualhook and is sent only once', async () => {
  configure(); const db = new FakeDb(); let calls = 0;
  db.write('camps/YC27/payments/YC27_order1', { status: 'completed', registration_id: 'YC27-YESCA0042' });
  db.write('camps/YC27/registrations/YC27-YESCA0042', { full_name: 'Sample Youth', member_id: 'YESCA0042', phone_number: '9123456789' });
  global.fetch = async (url, init) => {
    calls++;
    assert.equal(url, 'https://api.dualhook.com/v25.0/123456/messages');
    const sent = JSON.parse(init.body);
    assert.equal(sent.to, '919123456789');
    assert.equal(sent.template.name, 'registeration_success2');
    assert.equal(sent.template.language.code, 'en');
    assert.deepEqual(sent.template.components[0].parameters.map(p => p.text), ['Sample Youth', 'YESCA0042']);
    return Response.json({ messages: [{ id: 'wamid.confirm' }] });
  };
  const { notifyYC27Confirmation } = loadTs('src/lib/whatsapp/yc27-confirmation.ts', firebaseMocks(db));
  await Promise.all([notifyYC27Confirmation('YC27_order1'), notifyYC27Confirmation('YC27_order1')]);
  await notifyYC27Confirmation('YC27_order1');
  assert.equal(calls, 1);
  assert.equal(db.data.get('camps/YC27/notifications/YC27-YESCA0042').status, 'sent');
});
