import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { adminDb } from '@/lib/firebase/admin';
import { adminApiError, requireWhatsAppAdmin, AdminApiError } from '@/lib/auth/admin-api';
import { FieldPath } from 'firebase-admin/firestore';
import { publicMessage, WA } from '@/lib/whatsapp/store';

export const runtime = 'nodejs';
type Context = { params: Promise<{ phone: string }> };

async function phoneParam(context: Context) {
  const { phone } = await context.params;
  if (!/^[1-9]\d{7,14}$/.test(phone)) throw new AdminApiError(400, 'Invalid phone number.');
  return phone;
}

export async function GET(request: NextRequest, context: Context) {
  try {
    await requireWhatsAppAdmin(request);
    const phone = await phoneParam(context);
    const conversation = await adminDb.collection(WA.conversations).doc(phone).get();
    if (!conversation.exists) throw new AdminApiError(404, 'Conversation not found.');
    let query = adminDb.collection(WA.messages).where('phone', '==', phone).where('_stored', '==', true)
      .orderBy('timestamp', 'desc').orderBy(FieldPath.documentId(), 'desc').limit(51);
    const before = request.nextUrl.searchParams.get('before');
    if (before) {
      if (before.length > 512) throw new AdminApiError(400, 'Invalid message cursor.');
      let cursor;
      try { cursor = JSON.parse(Buffer.from(before, 'base64url').toString('utf8')); }
      catch { throw new AdminApiError(400, 'Invalid message cursor.'); }
      if (!Number.isFinite(cursor.time) || !/^[a-f0-9]{64}$/.test(cursor.id)) throw new AdminApiError(400, 'Invalid message cursor.');
      query = query.startAfter(cursor.time, cursor.id);
    }
    const snapshot = await query.get();
    const docs = snapshot.docs.slice(0, 50);
    const last = docs.at(-1);
    return NextResponse.json({ conversation: conversation.data(),
      messages: docs.map(doc => publicMessage(doc.data())).reverse(), hasMore: snapshot.size > 50,
      nextCursor: snapshot.size > 50 && last ? Buffer.from(JSON.stringify({ time: last.data().timestamp, id: last.id })).toString('base64url') : null,
    }, { headers: { 'Cache-Control': 'no-store, private' } });
  } catch (error) { return adminApiError(error); }
}

export async function PATCH(request: NextRequest, context: Context) {
  try {
    const actor = await requireWhatsAppAdmin(request);
    const phone = await phoneParam(context);
    const body = z.object({ status: z.enum(['open', 'resolved']) }).strict().safeParse(await request.json());
    if (!body.success) throw new AdminApiError(400, 'Choose open or resolved.');
    const ref = adminDb.collection(WA.conversations).doc(phone);
    await adminDb.runTransaction(async tx => {
      if (!(await tx.get(ref)).exists) throw new AdminApiError(404, 'Conversation not found.');
      tx.update(ref, { status: body.data.status, updatedBy: actor.uid });
      tx.create(adminDb.collection('audit_logs').doc(), {
        action: 'whatsapp_conversation_status', actor_id: actor.uid, target_id: phone,
        status: body.data.status, timestamp: new Date().toISOString(),
      });
    });
    return NextResponse.json({ success: true });
  } catch (error) { return adminApiError(error); }
}
