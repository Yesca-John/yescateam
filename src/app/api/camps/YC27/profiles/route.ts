import { NextRequest, NextResponse } from 'next/server';
import { adminAuth, adminDb } from '@/lib/firebase/admin';
import {
  memberNameScore,
  type YC27Details,
  type YC27MemberProfile,
} from '@/lib/registration/yc27';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store, private', Vary: 'Authorization' };
const reply = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers });
const str = (value: unknown, limit = 1000) =>
  typeof value === 'string' ? value.slice(0, limit) : '';

function dateOnly(value: unknown): string {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value))
    return value.slice(0, 10);
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof value.toDate === 'function'
  ) {
    const date = value.toDate();
    if (date instanceof Date && Number.isFinite(date.getTime()))
      return date.toISOString().slice(0, 10);
  }
  return '';
}

// Read-only lookup. Caller-supplied phone numbers and member IDs are never trusted.
export async function POST(request: NextRequest) {
  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer '))
    return reply({ error: 'Please verify your phone first.' }, 401);
  let phone: string;
  try {
    const token = await adminAuth.verifyIdToken(authorization.slice(7), true);
    const account = await adminAuth.getUser(token.uid);
    phone = account.phoneNumber || '';
    if (account.disabled || !/^\+91[6-9]\d{9}$/.test(phone))
      return reply(
        { error: 'Please verify your Indian mobile number first.' },
        403,
      );
  } catch {
    return reply(
      { error: 'Your session has expired. Please verify your phone again.' },
      401,
    );
  }

  let fullName: string;
  try {
    const body = await request.json();
    if (
      typeof body.full_name !== 'string' ||
      body.full_name.trim().length < 2 ||
      body.full_name.length > 100
    )
      return reply({ error: 'Enter your full name.' }, 400);
    fullName = body.full_name.trim();
  } catch {
    return reply({ error: 'Enter your full name.' }, 400);
  }

  try {
    const nationalPhone = phone.slice(3);
    const [international, national] = await Promise.all([
      adminDb
        .collection('members')
        .where('phone_number', '==', phone)
        .limit(50)
        .get(),
      adminDb
        .collection('members')
        .where('phone_number', '==', nationalPhone)
        .limit(50)
        .get(),
    ]);
    const unique = new Map(
      [...international.docs, ...national.docs].map((doc) => [doc.id, doc]),
    );
    const matching = [...unique.values()]
      .map((doc) => ({
        doc,
        score: memberNameScore(fullName, str(doc.data().full_name)),
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);
    const profiles: YC27MemberProfile[] = await Promise.all(
      matching.map(async ({ doc }) => {
        const data = doc.data();
        const previous = await adminDb
          .collection('camps/YC26/registrations')
          .where('member_id', '==', doc.id)
          .limit(5)
          .get();
        const previousRegistrations = previous.docs.map((item) => item.data());
        const attended = previousRegistrations.some(
          (item) =>
            item.attendance_status === 'checked_in' ||
            item.attendance_status === 'checked_out' ||
            item.attended === true,
        );
        const attendedCamps: string[] = Array.isArray(data.attended_camps)
          ? data.attended_camps.filter(
              (camp: unknown): camp is string => typeof camp === 'string',
            )
          : [];
        if (attended && !attendedCamps.includes('YC26'))
          attendedCamps.push('YC26');
        const details: Partial<YC27Details> & {
          full_name: string;
          phone_number: string;
        } = {
          full_name: str(data.full_name, 100),
          phone_number: nationalPhone,
          dob: dateOnly(data.dob),
          baptism_date: dateOnly(data.baptism_date),
          ...(data.gender === 'M' || data.gender === 'F'
            ? { gender: data.gender }
            : {}),
          ...(typeof data.believer === 'boolean'
            ? { believer: data.believer ? ('yes' as const) : ('no' as const) }
            : {}),
          ...(typeof data.marriage_status === 'string' &&
          ['single', 'married', 'divorced', 'widowed'].includes(
            data.marriage_status,
          )
            ? {
                marriage_status:
                  data.marriage_status as YC27Details['marriage_status'],
              }
            : {}),
          church_name: str(data.church_name, 150),
          address: str(data.address, 500),
          fathername: str(data.fathername, 100),
          camp_participated_since: str(data.camp_participated_since, 100),
          education: str(data.education, 200),
          occupation: str(data.occupation, 200),
          future_goals: str(data.future_goals),
          current_skills: str(data.current_skills),
          desired_skills: str(data.desired_skills),
        };
        const registrationAge = previousRegistrations.find(
          (item) => typeof item.age === 'number',
        )?.age;
        const previousAge =
          registrationAge ??
          (previousRegistrations.length && typeof data.age === 'number'
            ? data.age
            : undefined);
        const memberAgeYear =
          typeof data.age_as_of === 'string'
            ? Number(data.age_as_of.slice(0, 4))
            : 2026;
        return {
          member_id: doc.id,
          details,
          attended_camps: attendedCamps,
          ...(typeof previousAge === 'number'
            ? {
                previous_age: previousAge,
                previous_camp_year:
                  registrationAge !== undefined ? 2026 : memberAgeYear,
              }
            : {}),
        };
      }),
    );
    return reply({ profiles, phone_number: nationalPhone });
  } catch {
    console.error('[YC27 profiles] Read-only member lookup failed.');
    return reply(
      { error: 'Your saved details could not be loaded. Please try again.' },
      503,
    );
  }
}
