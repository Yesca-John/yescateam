'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { PriceSelector } from './PriceSelector';
import {
  YC27_CAMP,
  YC27_REGISTRATION_TYPES,
  formatRupees,
  type YC27RegistrationType,
} from '@/lib/camps/yc27';
import {
  ageOnCampDate,
  contributionBreakdown,
  prefillYC27Member,
  yc27DetailsSchema,
  yc27IdentitySchema,
  type YC27Details,
  type YC27Identity,
  type YC27MemberProfile,
  type YC27Submission,
} from '@/lib/registration/yc27';

type FormValues = Record<keyof YC27Details, string>;
type Errors = Partial<Record<keyof YC27Details, string>>;
type Step = 'identity' | 'profiles' | 'details' | 'review';
const emptyDetails: FormValues = {
  full_name: '',
  phone_number: '',
  gender: '',
  age: '',
  dob: '',
  believer: '',
  church_name: '',
  address: '',
  attended_yc26: '',
  fathername: '',
  marriage_status: '',
  baptism_date: '',
  camp_participated_since: '',
  education: '',
  occupation: '',
  future_goals: '',
  current_skills: '',
  desired_skills: '',
};
const optionalFields = [
  ['fathername', 'Father’s name'],
  ['camp_participated_since', 'First camp attended'],
  ['education', 'Education'],
  ['occupation', 'Occupation'],
] as const;
const skillFields = [
  ['future_goals', 'Future goals'],
  ['current_skills', 'Current skills'],
  ['desired_skills', 'Skills you would like to learn'],
] as const;

export interface YC27RegistrationFlowProps {
  registrationType: YC27RegistrationType;
  verifyIdentity: (identity: YC27Identity) => Promise<YC27MemberProfile[]>;
  onSubmit?: (submission: YC27Submission) => Promise<void>;
  checkoutOpen?: boolean;
}

export function YC27RegistrationFlow({
  registrationType,
  verifyIdentity,
  onSubmit,
  checkoutOpen = false,
}: YC27RegistrationFlowProps) {
  const [type, setType] = useState(registrationType);
  const [step, setStep] = useState<Step>('identity');
  const [identity, setIdentity] = useState<YC27Identity>({
    full_name: '',
    phone_number: '',
  });
  const [values, setValues] = useState<FormValues>({ ...emptyDetails });
  const [errors, setErrors] = useState<Errors>({});
  const [profiles, setProfiles] = useState<YC27MemberProfile[]>([]);
  const [selected, setSelected] = useState<YC27MemberProfile | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [extra, setExtra] = useState('0');
  const [extraError, setExtraError] = useState('');
  const [faithboxDeclared, setFaithboxDeclared] = useState(false);
  const [review, setReview] = useState<YC27Submission | null>(null);
  const [errorFocusRequest, setErrorFocusRequest] = useState(0);
  const [faithboxError, setFaithboxError] = useState(false);
  const flowRoot = useRef<HTMLElement>(null);
  const noticeArea = useRef<HTMLParagraphElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  const category = YC27_CAMP.registration.categories[type];
  const extraAmount = extra.trim() === '' ? 0 : Number(extra);
  const validExtra =
    Number.isSafeInteger(extraAmount) &&
    extraAmount >= 0 &&
    category.minimum + extraAmount <= YC27_CAMP.registration.maximumTotal;
  const total = validExtra ? category.minimum + extraAmount : category.minimum;
  const canPay = checkoutOpen && !!onSubmit;

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    heading.current?.focus();
  }, [step]);

  useEffect(() => {
    if (!errorFocusRequest) return;
    const frame = window.requestAnimationFrame(() => {
      const target =
        flowRoot.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ||
        noticeArea.current;
      if (!target) return;
      // Optional inputs can be invalid too; open their section before scrolling.
      const optionalSection = target.closest('details');
      if (optionalSection) optionalSection.open = true;
      target.focus({ preventScroll: true });
      target.scrollIntoView({
        block: 'center',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'auto'
          : 'smooth',
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [errorFocusRequest]);

  function focusError() {
    setErrorFocusRequest((request) => request + 1);
  }

  function changeCategory(next: YC27RegistrationType) {
    setType(next);
    setFaithboxError(false);
    setNotice('');
  }

  function update(name: keyof FormValues, value: string) {
    setValues((previous) => ({
      ...previous,
      [name]: value,
      ...(name === 'dob' && value && ageOnCampDate(value) !== null
        ? { age: String(ageOnCampDate(value)) }
        : {}),
    }));
    setErrors((previous) => ({
      ...previous,
      [name]: undefined,
      ...(name === 'dob' ? { age: undefined } : {}),
    }));
  }

  async function handleIdentity(event: FormEvent) {
    event.preventDefault();
    setNotice('');
    const parsed = yc27IdentitySchema.safeParse(identity);
    if (!parsed.success) {
      setErrors(
        Object.fromEntries(
          parsed.error.issues.map((issue) => [issue.path[0], issue.message]),
        ),
      );
      focusError();
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const matches = await verifyIdentity(parsed.data);
      setIdentity(parsed.data);
      setProfiles(matches);
      setSelected(null);
      setValues({ ...emptyDetails, ...parsed.data });
      setStep(matches.length ? 'profiles' : 'details');
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'We could not verify your phone. Please try again.',
      );
      focusError();
    } finally {
      setBusy(false);
    }
  }

  function chooseProfile(profile: YC27MemberProfile) {
    const prefilled = prefillYC27Member(profile);
    const entries = Object.fromEntries(
      Object.entries(prefilled)
        .filter(([, value]) => value !== undefined && value !== null)
        .map(([key, value]) => [key, String(value)]),
    );
    setValues({
      ...emptyDetails,
      ...entries,
      phone_number: identity.phone_number,
    });
    setSelected(profile);
    setErrors({});
    setNotice('');
    setStep('details');
  }

  function reviewDetails(event: FormEvent) {
    event.preventDefault();
    setNotice('');
    setExtraError('');
    setFaithboxError(false);
    const parsed = yc27DetailsSchema.safeParse({
      ...values,
      phone_number: identity.phone_number,
      age: values.age === '' ? undefined : Number(values.age),
    });
    if (!parsed.success) {
      setErrors(
        Object.fromEntries(
          parsed.error.issues.map((issue) => [issue.path[0], issue.message]),
        ),
      );
      setNotice('Please check the highlighted details.');
      focusError();
      return;
    }
    if (!validExtra) {
      setExtraError(
        `Enter a whole-rupee amount. Total contribution can be up to ${formatRupees(YC27_CAMP.registration.maximumTotal)}.`,
      );
      focusError();
      return;
    }
    if (type === 'faithbox' && !faithboxDeclared) {
      setFaithboxError(true);
      setNotice('Please confirm that you have a Faithbox.');
      focusError();
      return;
    }
    setErrors({});
    setReview({
      camp_id: 'YC27',
      member_id: selected?.member_id ?? null,
      registration_type: type,
      details: parsed.data,
      ...contributionBreakdown(type, extraAmount),
      member_link_review_required:
        !selected && parsed.data.attended_yc26 === 'yes',
      faithbox_declared: type === 'faithbox' && faithboxDeclared,
    });
    setStep('review');
  }

  async function pay() {
    if (!canPay || !onSubmit || !review || busy) return;
    setBusy(true);
    setNotice('');
    try {
      await onSubmit(review);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'Payment could not be started. Please try again.',
      );
      focusError();
    } finally {
      setBusy(false);
    }
  }

  function changeIdentity() {
    setStep('identity');
    setSelected(null);
    setProfiles([]);
    setValues({ ...emptyDetails });
    setErrors({});
    setNotice('');
    setReview(null);
    setFaithboxDeclared(false);
    setFaithboxError(false);
  }

  const field = (
    name: keyof FormValues,
    label: string,
    props: {
      required?: boolean;
      type?: 'text' | 'date' | 'number';
      readOnly?: boolean;
      hint?: string;
    } = {},
  ) => (
    <FormField
      key={name}
      name={name}
      label={label}
      value={values[name]}
      onChange={(value) => update(name, value)}
      error={errors[name]}
      {...props}
    />
  );

  return (
    <main
      ref={flowRoot}
      className="min-h-screen bg-[#fff8f3] py-8 text-[#42231f] sm:py-12"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <Link
          href="/home#registration-section"
          className="mb-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#8b1a1a] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <ArrowLeft className="size-4" /> Back to camp
        </Link>
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#9a4634]">
              YESCA · {YC27_CAMP.id}
            </p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Youth Camp 2027 registration
            </h1>
            <p className="mt-2 text-[#7c5145]">
              {YC27_CAMP.dateLabel} · Kurnool
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-lg font-semibold">{YC27_CAMP.theme}</p>
            <p lang="te" className="mt-1 text-[#8b1a1a]">
              {YC27_CAMP.themeTelugu}
            </p>
          </div>
        </div>
        {!checkoutOpen && (
          <div
            role="status"
            className="mb-6 rounded-2xl border border-[#e6c995] bg-[#fff0d2] px-5 py-4 text-sm leading-6 text-[#644016]"
          >
            <strong>YC27 registration opens soon.</strong> You can verify your
            phone and review your details here. Your place is confirmed only
            after registration opens and payment is completed.
          </div>
        )}
        <ol
          aria-label="Registration progress"
          className="mb-6 grid grid-cols-3 gap-2 text-xs sm:text-sm"
        >
          {['Verify phone', 'Your details', 'Review & pay'].map(
            (label, index) => {
              const active =
                step === 'identity' ? 0 : step === 'review' ? 2 : 1;
              return (
                <li
                  key={label}
                  aria-current={index === active ? 'step' : undefined}
                  className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border px-2 ${index === active ? 'border-[#8b1a1a] bg-[#8b1a1a] text-white' : 'border-[#ead6ca] bg-white text-[#79584b]'}`}
                >
                  <span className="font-bold">
                    {index < active ? (
                      <Check className="size-4" aria-label="Completed" />
                    ) : (
                      index + 1
                    )}
                  </span>
                  {label}
                </li>
              );
            },
          )}
        </ol>
        <div className="rounded-3xl border border-[#ead6ca] bg-white p-5 shadow-[0_2px_4px_#8b1a1a05,0_16px_48px_#8b1a1a08] sm:p-8">
          <h2
            ref={heading}
            tabIndex={-1}
            className="mb-2 text-2xl font-semibold tracking-tight outline-none"
          >
            {step === 'identity'
              ? 'Start with your name and phone'
              : step === 'profiles'
                ? 'Select your existing profile'
                : step === 'details'
                  ? 'Your registration details'
                  : 'Review your YC27 registration'}
          </h2>
          {notice && (
            <p
              ref={noticeArea}
              role="alert"
              tabIndex={-1}
              className="my-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
            >
              {notice}
            </p>
          )}
          {step === 'identity' && (
            <form
              onSubmit={handleIdentity}
              noValidate
              className="mt-6 space-y-6"
            >
              <CategoryChoice
                type={type}
                onChange={changeCategory}
                disabled={busy}
              />
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField
                  name="full_name"
                  label="Full name"
                  value={identity.full_name}
                  onChange={(value) => {
                    setIdentity((previous) => ({
                      ...previous,
                      full_name: value,
                    }));
                    setErrors((previous) => ({
                      ...previous,
                      full_name: undefined,
                    }));
                  }}
                  error={errors.full_name}
                  required
                  disabled={busy}
                  autoComplete="name"
                />
                <FormField
                  name="phone_number"
                  label="Mobile number"
                  value={identity.phone_number}
                  onChange={(value) => {
                    setIdentity((previous) => ({
                      ...previous,
                      phone_number: value.replace(/\D/g, '').slice(0, 10),
                    }));
                    setErrors((previous) => ({
                      ...previous,
                      phone_number: undefined,
                    }));
                  }}
                  error={errors.phone_number}
                  required
                  disabled={busy}
                  type="tel"
                  autoComplete="tel-national"
                  hint="10-digit Indian number. You can use a shared family number."
                />
              </div>
              <p className="text-sm leading-6 text-[#79584b]">
                We’ll verify your phone through WhatsApp, with SMS available as
                a fallback. If we find your profile, you can select it and
                review your saved details.
              </p>
              <Button
                type="submit"
                disabled={busy}
                className="min-h-12 w-full rounded-full bg-[#8b1a1a] px-6 text-white hover:bg-[#6d1717] sm:w-auto"
              >
                {busy ? (
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                ) : (
                  <ShieldCheck className="size-4" />
                )}
                {busy ? 'Verifying your phone…' : 'Verify phone & continue'}
              </Button>
            </form>
          )}
          {step === 'profiles' && (
            <div className="mt-5 space-y-4">
              <p className="text-sm leading-6 text-[#79584b]">
                These names match records for your verified number ending{' '}
                {identity.phone_number.slice(-4)}. Select the person attending
                YC27.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {profiles.map((profile) => (
                  <button
                    key={profile.member_id}
                    type="button"
                    onClick={() => chooseProfile(profile)}
                    className="flex min-h-28 items-center gap-4 rounded-2xl border border-[#e1c7b8] p-5 text-left transition-colors hover:border-[#8b1a1a] hover:bg-[#fff8f3] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8b1a1a]"
                  >
                    <UserRound className="size-8 shrink-0 text-[#a44d36]" />
                    <span className="min-w-0">
                      <strong className="block break-words">
                        {profile.details.full_name}
                      </strong>
                      <span className="mt-1 block text-xs text-[#79584b]">
                        {profile.member_id}
                      </span>
                      <span className="mt-1 block truncate text-sm text-[#79584b]">
                        {profile.details.church_name}
                      </span>
                    </span>
                    <ArrowRight className="ml-auto size-4 shrink-0" />
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 rounded-full"
                  onClick={() => {
                    setSelected(null);
                    setValues({ ...emptyDetails, ...identity });
                    setStep('details');
                  }}
                >
                  Continue with entered details
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11"
                  onClick={changeIdentity}
                >
                  Change name or phone
                </Button>
              </div>
            </div>
          )}
          {step === 'details' && (
            <form
              onSubmit={reviewDetails}
              noValidate
              className="mt-5 space-y-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f5faf4] px-4 py-3 text-sm text-[#355637]">
                <span className="flex items-center gap-2">
                  <ShieldCheck className="size-4" /> +91 {identity.phone_number}{' '}
                  verified{selected ? ` · ${selected.member_id}` : ''}
                </span>
                <button
                  type="button"
                  onClick={changeIdentity}
                  className="min-h-11 font-semibold underline underline-offset-4"
                >
                  Change phone
                </button>
              </div>
              <CategoryChoice type={type} onChange={changeCategory} />
              <p className="text-sm leading-6 text-[#79584b]">
                {selected
                  ? 'Your saved details are filled in below. Please review and correct anything that has changed.'
                  : 'Your name and phone are already filled in. Complete the remaining details below.'}
              </p>
              <div className="grid gap-5 sm:grid-cols-2">
                {field('full_name', 'Full name', {
                  required: true,
                })}
                <FormSelect
                  name="gender"
                  label="Gender"
                  value={values.gender}
                  onChange={(value) => update('gender', value)}
                  error={errors.gender}
                  required
                  options={[
                    ['M', 'Male'],
                    ['F', 'Female'],
                  ]}
                />
                {field('dob', 'Date of birth', {
                  type: 'date',
                  hint: 'Your saved date of birth stays the same.',
                })}
                {field('age', 'Age', {
                  type: 'number',
                  required: true,
                  readOnly: !!values.dob && ageOnCampDate(values.dob) !== null,
                })}
                <FormSelect
                  name="attended_yc26"
                  label="Have you attended YC26?"
                  value={values.attended_yc26}
                  onChange={(value) => update('attended_yc26', value)}
                  error={errors.attended_yc26}
                  required
                  options={[
                    ['yes', 'Yes'],
                    ['no', 'No'],
                  ]}
                />
                <FormSelect
                  name="believer"
                  label="Believer?"
                  value={values.believer}
                  onChange={(value) => update('believer', value)}
                  error={errors.believer}
                  required
                  options={[
                    ['yes', 'Yes'],
                    ['no', 'No'],
                  ]}
                />
                {field('church_name', 'Church', { required: true })}
                {field('address', 'Address', { required: true })}
              </div>
              <details className="rounded-2xl border border-[#ead6ca] p-5">
                <summary className="cursor-pointer py-1 font-semibold focus-visible:outline-2 focus-visible:outline-offset-4">
                  Additional details{' '}
                  <span className="font-normal text-[#79584b]">(optional)</span>
                </summary>
                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  {optionalFields.map(([name, label]) => field(name, label))}
                  <FormSelect
                    name="marriage_status"
                    label="Marriage status"
                    value={values.marriage_status}
                    onChange={(value) => update('marriage_status', value)}
                    error={errors.marriage_status}
                    options={[
                      ['single', 'Single'],
                      ['married', 'Married'],
                      ['divorced', 'Divorced'],
                      ['widowed', 'Widowed'],
                    ]}
                  />
                  {field('baptism_date', 'Date of baptism', { type: 'date' })}
                  {skillFields.map(([name, label]) => (
                    <div key={name}>
                      <label
                        htmlFor={name}
                        className="mb-2 block text-sm font-semibold"
                      >
                        {label}
                      </label>
                      <Textarea
                        id={name}
                        value={values[name]}
                        onChange={(event) => update(name, event.target.value)}
                        maxLength={1000}
                        className="bg-white"
                        aria-invalid={!!errors[name]}
                        aria-describedby={
                          errors[name] ? `${name}-error` : undefined
                        }
                      />
                      <FieldError name={name} error={errors[name]} />
                    </div>
                  ))}
                </div>
              </details>
              {type === 'faithbox' && (
                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#e6c995] bg-[#fff8eb] p-5 text-sm leading-6">
                  <input
                    type="checkbox"
                    checked={faithboxDeclared}
                    onChange={(event) => {
                      setFaithboxDeclared(event.target.checked);
                      setFaithboxError(false);
                    }}
                    aria-invalid={faithboxError}
                    aria-describedby={
                      faithboxError ? 'faithbox-declaration-error' : undefined
                    }
                    className="mt-1 size-5 shrink-0 accent-[#8b1a1a]"
                  />
                  <span>
                    I have a Faithbox and will bring it to camp. The team will
                    confirm collection at check-in.
                  </span>
                </label>
              )}
              {faithboxError && (
                <p
                  id="faithbox-declaration-error"
                  role="alert"
                  className="text-sm text-red-700"
                >
                  Please confirm that you have a Faithbox.
                </p>
              )}
              <div aria-invalid={!!extraError} tabIndex={-1}>
                <PriceSelector
                  key={type}
                  registrationType={type}
                  minimum={category.minimum}
                  maximum={YC27_CAMP.registration.maximumTotal}
                  showTelugu={false}
                  value={total}
                  onChange={(amount) => {
                    setExtra(String(amount - category.minimum));
                    setExtraError('');
                  }}
                />
                {extraError && (
                  <p role="alert" className="text-sm text-red-800">
                    {extraError}
                  </p>
                )}
              </div>
              <Button
                type="submit"
                className="min-h-12 w-full rounded-full bg-[#8b1a1a] px-6 text-white hover:bg-[#6d1717] sm:w-auto"
              >
                Review registration <ArrowRight className="size-4" />
              </Button>
            </form>
          )}
          {step === 'review' && review && (
            <div className="mt-5 space-y-6">
              <p className="text-sm leading-6 text-[#79584b]">
                Check your details before payment.{' '}
                {selected
                  ? `Your permanent member ID remains ${selected.member_id}.`
                  : 'Your permanent member ID will be created after successful payment.'}
              </p>
              <dl className="grid gap-5 rounded-2xl border border-[#ead6ca] p-5 sm:grid-cols-2">
                {[
                  ['Name', review.details.full_name],
                  ['Phone', `+91 ${review.details.phone_number}`],
                  [
                    'Registration',
                    YC27_CAMP.registration.categories[review.registration_type]
                      .title,
                  ],
                  ['Age', String(review.details.age)],
                  ['Date of birth', review.details.dob || 'Not provided'],
                  ['Gender', review.details.gender === 'M' ? 'Male' : 'Female'],
                  ['Church', review.details.church_name],
                  ['Address', review.details.address],
                  [
                    'Attended YC26?',
                    review.details.attended_yc26 === 'yes' ? 'Yes' : 'No',
                  ],
                  [
                    'Believer?',
                    review.details.believer === 'yes' ? 'Yes' : 'No',
                  ],
                  ...Object.entries({
                    'Father’s name': review.details.fathername,
                    'Marriage status': review.details.marriage_status,
                    'Date of baptism': review.details.baptism_date,
                    'First camp attended':
                      review.details.camp_participated_since,
                    Education: review.details.education,
                    Occupation: review.details.occupation,
                    'Future goals': review.details.future_goals,
                    'Current skills': review.details.current_skills,
                    'Desired skills': review.details.desired_skills,
                  }).filter(([, value]) => value),
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-[#876052]">
                      {label}
                    </dt>
                    <dd className="mt-1 break-words font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
              {review.faithbox_declared && (
                <p className="text-sm text-[#79584b]">
                  Faithbox declared. Please bring it for collection at camp.
                </p>
              )}
              <dl className="space-y-3 rounded-2xl bg-[#fff8f3] p-5">
                <PriceLine
                  label="Registration fee"
                  value={review.fee_paise / 100}
                />
                <PriceLine
                  label="Additional contribution"
                  value={review.extra_contribution_paise / 100}
                />
                <div className="border-t border-[#ead6ca] pt-3">
                  <PriceLine
                    label="Total to pay"
                    value={review.total_paise / 100}
                  />
                </div>
              </dl>
              {!canPay && (
                <p
                  role="status"
                  className="rounded-xl bg-[#fff0d2] p-4 text-sm leading-6 text-[#644016]"
                >
                  Payments will open soon. Your registration has not been
                  submitted, and no payment has been taken.
                </p>
              )}
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-12 rounded-full"
                  onClick={() => {
                    setStep('details');
                    setNotice('');
                  }}
                  disabled={busy}
                >
                  Edit details
                </Button>
                <Button
                  type="button"
                  onClick={pay}
                  disabled={!canPay || busy}
                  className="min-h-12 rounded-full bg-[#8b1a1a] px-6 text-white hover:bg-[#6d1717]"
                >
                  {busy && (
                    <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                  )}
                  {canPay
                    ? `Pay ${formatRupees(review.total_paise / 100)} with PhonePe`
                    : 'Payments open soon'}
                </Button>
              </div>
            </div>
          )}
        </div>
        <p className="mt-6 text-center text-sm leading-6 text-[#79584b]">
          Need help?{' '}
          <a
            href={`tel:${YC27_CAMP.contact.phones[0]}`}
            className="font-semibold text-[#8b1a1a] underline underline-offset-4"
          >
            {YC27_CAMP.contact.phoneLabels[0]}
          </a>{' '}
          ·{' '}
          <a
            href={`mailto:${YC27_CAMP.contact.email}`}
            className="break-all underline underline-offset-4"
          >
            {YC27_CAMP.contact.email}
          </a>
        </p>
      </div>
    </main>
  );
}

function CategoryChoice({
  type,
  onChange,
  disabled = false,
}: {
  type: YC27RegistrationType;
  onChange: (type: YC27RegistrationType) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-3 text-sm font-semibold">Registration type</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {YC27_REGISTRATION_TYPES.map((value) => (
          <label
            key={value}
            className={`flex min-h-20 cursor-pointer items-center gap-3 rounded-2xl border p-4 ${type === value ? 'border-[#8b1a1a] bg-[#fff4e9]' : 'border-[#ead6ca]'}`}
          >
            <input
              type="radio"
              name="registration_type"
              value={value}
              checked={type === value}
              onChange={() => onChange(value)}
              className="size-4 shrink-0 accent-[#8b1a1a]"
            />
            <span>
              <span className="block font-semibold">
                {YC27_CAMP.registration.categories[value].title}
              </span>
              <span className="mt-1 block text-sm text-[#79584b]">
                From{' '}
                {formatRupees(YC27_CAMP.registration.categories[value].minimum)}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
function PriceLine({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt>{label}</dt>
      <dd className="font-semibold tabular-nums">{formatRupees(value)}</dd>
    </div>
  );
}
function FieldError({ name, error }: { name: string; error?: string }) {
  return error ? (
    <p id={`${name}-error`} role="alert" className="mt-2 text-sm text-red-700">
      {error}
    </p>
  ) : null;
}
function FormField({
  name,
  label,
  value,
  onChange,
  error,
  hint,
  type = 'text',
  required,
  disabled,
  readOnly,
  autoComplete,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  type?: 'text' | 'date' | 'number' | 'tel';
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  autoComplete?: string;
}) {
  return (
    <div>
      <label htmlFor={name} className="mb-2 block text-sm font-semibold">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-[#8b1a1a]">
            *
          </span>
        )}
      </label>
      <Input
        id={name}
        name={name}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onInput={
          type === 'date'
            ? (event) => onChange(event.currentTarget.value)
            : undefined
        }
        required={required}
        disabled={disabled}
        readOnly={readOnly}
        autoComplete={autoComplete}
        inputMode={type === 'tel' || type === 'number' ? 'numeric' : undefined}
        maxLength={type === 'tel' ? 10 : 1000}
        step={type === 'number' ? 1 : undefined}
        min={type === 'number' ? 0 : undefined}
        className="min-h-12 rounded-xl border-[#d9bfb1] bg-white text-[#42231f] read-only:bg-[#faf5f1]"
        aria-invalid={!!error}
        aria-describedby={
          [hint ? `${name}-hint` : '', error ? `${name}-error` : '']
            .filter(Boolean)
            .join(' ') || undefined
        }
      />
      {hint && (
        <p
          id={`${name}-hint`}
          className="mt-2 text-xs leading-5 text-[#79584b]"
        >
          {hint}
        </p>
      )}
      <FieldError name={name} error={error} />
    </div>
  );
}
function FormSelect({
  name,
  label,
  value,
  onChange,
  options,
  error,
  required,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly (readonly [string, string])[];
  error?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label htmlFor={name} className="mb-2 block text-sm font-semibold">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-[#8b1a1a]">
            *
          </span>
        )}
      </label>
      <select
        id={name}
        name={name}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        aria-invalid={!!error}
        aria-describedby={error ? `${name}-error` : undefined}
        className="min-h-12 w-full rounded-xl border border-[#d9bfb1] bg-white px-3 text-sm text-[#42231f] outline-none focus-visible:ring-2 focus-visible:ring-[#8b1a1a] focus-visible:ring-offset-2"
      >
        <option value="">Please select</option>
        {options.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
      <FieldError name={name} error={error} />
    </div>
  );
}
