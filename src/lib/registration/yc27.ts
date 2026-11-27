import { z } from 'zod';
import { YC27_CAMP, type YC27RegistrationType } from '@/lib/camps/yc27';

const text = (max = 200) => z.string().trim().max(max);
const optionalText = (max = 200) => text(max).default('');
export const yc27IdentitySchema = z.object({
  full_name: text(100).min(2, 'Enter your full name.'),
  phone_number: z
    .string()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number.'),
});
export type YC27Identity = z.infer<typeof yc27IdentitySchema>;

export function ageOnCampDate(dob: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return null;
  const date = new Date(`${dob}T00:00:00Z`);
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== dob
  )
    return null;
  const [year, month, day] = dob.split('-').map(Number);
  const [campYear, campMonth, campDay] = YC27_CAMP.startDate
    .split('-')
    .map(Number);
  return (
    campYear -
    year -
    (campMonth < month || (campMonth === month && campDay < day) ? 1 : 0)
  );
}

export const yc27DetailsSchema = yc27IdentitySchema
  .extend({
    gender: z.enum(['M', 'F'], { message: 'Please select gender.' }),
    age: z
      .number({ error: 'Enter your age on the camp start date.' })
      .int('Enter your age in whole years.')
      .min(
        YC27_CAMP.registration.minimumAge,
        'Youth registration is for ages 15–40.',
      )
      .max(
        YC27_CAMP.registration.maximumAge,
        'Youth registration is for ages 15–40.',
      ),
    dob: optionalText(10),
    believer: z.enum(['yes', 'no'], {
      message: 'Please select believer status.',
    }),
    church_name: text(150).min(2, 'Enter your church name.'),
    address: text(500).min(3, 'Enter your address.'),
    attended_yc26: z.enum(['yes', 'no'], {
      message: 'Please tell us if you attended YC26.',
    }),
    fathername: optionalText(100),
    marriage_status: z
      .enum(['', 'single', 'married', 'divorced', 'widowed'])
      .default(''),
    baptism_date: optionalText(10),
    camp_participated_since: optionalText(100),
    education: optionalText(),
    occupation: optionalText(),
    future_goals: optionalText(1000),
    current_skills: optionalText(1000),
    desired_skills: optionalText(1000),
  })
  .superRefine((data, context) => {
    if (data.dob) {
      const age = ageOnCampDate(data.dob);
      if (age === null || age < 0)
        context.addIssue({
          code: 'custom',
          path: ['dob'],
          message: 'Enter a valid date of birth.',
        });
      else if (age !== data.age)
        context.addIssue({
          code: 'custom',
          path: ['age'],
          message: 'Age must match your date of birth on January 13, 2027.',
        });
    }
    if (data.baptism_date && ageOnCampDate(data.baptism_date) === null)
      context.addIssue({
        code: 'custom',
        path: ['baptism_date'],
        message: 'Enter a valid date.',
      });
  });

export type YC27Details = z.infer<typeof yc27DetailsSchema>;
export interface YC27MemberProfile {
  member_id: string;
  details: Partial<YC27Details> &
    Pick<YC27Identity, 'full_name' | 'phone_number'>;
  attended_camps: string[];
  previous_age?: number;
  previous_camp_year?: number;
}
export interface YC27Submission {
  camp_id: 'YC27';
  member_id: string | null;
  registration_type: YC27RegistrationType;
  details: YC27Details;
  fee_paise: number;
  extra_contribution_paise: number;
  total_paise: number;
  member_link_review_required: boolean;
  faithbox_declared: boolean;
}

export function contributionBreakdown(
  type: YC27RegistrationType,
  extra: number,
) {
  const minimum = YC27_CAMP.registration.categories[type].minimum;
  if (
    !Number.isSafeInteger(extra) ||
    extra < 0 ||
    minimum + extra > YC27_CAMP.registration.maximumTotal
  )
    throw new Error('Enter a valid additional contribution.');
  return {
    fee_paise: minimum * 100,
    extra_contribution_paise: extra * 100,
    total_paise: (minimum + extra) * 100,
  };
}

export function prefillYC27Member(
  profile: YC27MemberProfile,
): Partial<YC27Details> {
  const ageFromDob = profile.details.dob
    ? ageOnCampDate(profile.details.dob)
    : null;
  const previousAge = profile.previous_age;
  const previousYear = profile.previous_camp_year;
  const suggestedAge =
    ageFromDob ??
    (previousAge !== undefined &&
    previousYear !== undefined &&
    previousYear <= YC27_CAMP.year
      ? previousAge + YC27_CAMP.year - previousYear
      : undefined);
  return {
    ...profile.details,
    ...(suggestedAge !== undefined ? { age: suggestedAge } : {}),
    attended_yc26: profile.attended_camps.includes('YC26') ? 'yes' : undefined,
  };
}

export function normalizeMemberName(value: string) {
  return value
    .normalize('NFKC')
    .toLocaleLowerCase('en-IN')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Suggestions only: a name match never authorizes or merges a member record.
export function memberNameScore(entered: string, stored: string): number {
  const a = normalizeMemberName(entered),
    b = normalizeMemberName(stored);
  if (!a || !b) return 0;
  if (a === b) return 100;
  if (a.length < 3 || b.length < 3) return 0;
  if (a.startsWith(b + ' ') || b.startsWith(a + ' ')) return 90;
  if (
    a
      .split(' ')
      .some((token) => token.length >= 3 && b.split(' ').includes(token))
  )
    return 75;
  if (Math.abs(a.length - b.length) > 2 || Math.min(a.length, b.length) < 4)
    return 0;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(
        next[j - 1] + 1,
        row[j] + 1,
        row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    row = next;
  }
  return row[b.length] <= (Math.min(a.length, b.length) >= 7 ? 2 : 1) ? 50 : 0;
}
