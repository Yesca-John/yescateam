import { NextRequest, NextResponse } from 'next/server';
import { adminAuth, adminDb } from '@/lib/firebase/admin';

export class AdminApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function requireWhatsAppAdmin(request: NextRequest) {
  const header = request.headers.get('authorization');
  if (!header?.startsWith('Bearer ')) throw new AdminApiError(401, 'Please sign in to continue.');
  let token;
  try { token = await adminAuth.verifyIdToken(header.slice(7), true); }
  catch { throw new AdminApiError(401, 'Your session has expired. Please sign in again.'); }
  const role = (await adminDb.collection('roles').doc(token.uid).get()).data();
  if (!role || role.active === false || !['admin', 'super_admin'].includes(role.role)) {
    throw new AdminApiError(403, 'WhatsApp inbox access requires an active administrator account.');
  }
  return { uid: token.uid, name: String(role.name || token.email || 'YESCA team'), role: role.role as string };
}

export async function requireSuperAdminApi(request: NextRequest) {
  const actor = await requireWhatsAppAdmin(request);
  if (actor.role !== 'super_admin') throw new AdminApiError(403, 'Super administrator access is required.');
  return actor;
}

export function adminApiError(error: unknown) {
  if (error instanceof AdminApiError) return NextResponse.json({ error: error.message }, { status: error.status });
  console.error('[whatsapp-admin] Request failed', error instanceof Error ? error.name : 'Unknown error');
  return NextResponse.json({ error: 'Unable to complete this request. Please try again.' }, { status: 500 });
}
