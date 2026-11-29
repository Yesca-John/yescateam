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
import { InkImage } from '@/components/site/InkLogo';
import { CAMP_LOOK } from '@/lib/camps/current';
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

  const steps = ['Verify phone', 'Your details', 'Review & pay'];
  const activeStep = step === 'identity' ? 0 : step === 'review' ? 2 : 1;

  return (
    <main
      ref={flowRoot}
      className="site-paper relative min-h-screen overflow-x-clip text-[var(--text)]"
    >
      <div className="mx-auto max-w-2xl px-4 pb-16 pt-5 sm:px-6 sm:pt-10">
        <Link href="/#registration" className="link-quiet text-sm">
          <ArrowLeft aria-hidden className="size-4" /> Back to camp
        </Link>

        {/* Header */}
        <header className="mt-4 text-center">
          {CAMP_LOOK.logo && (
            <InkImage
              src={CAMP_LOOK.logo}
              label=""
              color="var(--ink)"
              className="mx-auto aspect-[1576/998] w-32 sm:w-40"
            />
          )}
          <h1 className="mt-4 font-display text-[clamp(2rem,7vw,2.75rem)] leading-tight text-[var(--text-strong)]">
            Register for {YC27_CAMP.id}
          </h1>
          <p className="mt-1 text-[15px] text-[var(--quiet)]">
            {YC27_CAMP.shortDateLabel} · Kurnool ·{' '}
            <span className="text-[var(--ink)]">{YC27_CAMP.theme}</span>
          </p>
        </header>

        {!checkoutOpen && (
          <div
            role="status"
            className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm leading-6 text-amber-900"
          >
            <strong>Registration opens soon.</strong> You can verify your
            phone and review your details now. Your place is confirmed only
            after payment opens and is completed.
          </div>
        )}

        {/* Progress */}
        <ol aria-label="Registration progress" className="mt-7 grid grid-cols-3 gap-2">
          {steps.map((label, index) => (
            <li
              key={label}
              aria-current={index === activeStep ? 'step' : undefined}
              className="min-w-0"
            >
              <span
                aria-hidden
                className={`block h-1.5 rounded-full transition-colors ${index <= activeStep ? 'bg-[var(--text-strong)]' : 'bg-[var(--line)]'}`}
              />
              <span
                className={`mt-2 flex items-center gap-1.5 text-xs sm:text-[13px] ${index === activeStep ? 'font-semibold text-[var(--text-strong)]' : 'text-[var(--quiet)]'}`}
              >
                {index < activeStep ? (
                  <Check aria-label="Completed" className="size-3.5 shrink-0" />
                ) : (
                  <span aria-hidden>{index + 1}.</span>
                )}
                <span className="truncate">{label}</span>
              </span>
            </li>
          ))}
        </ol>

        {/* Step card */}
        <div className="mt-5 rounded-[1.75rem] bg-white p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_0_0_1px_rgb(0_0_0/0.04),0_24px_60px_-40px_rgb(60_40_25/0.35)] sm:p-8">
          <h2
            ref={heading}
            tabIndex={-1}
            className="font-display text-[1.6rem] leading-tight text-[var(--text-strong)] outline-none sm:text-3xl"
          >
            {step === 'identity'
              ? 'Start with your name and phone'
              : step === 'profiles'
                ? 'Select your profile'
                : step === 'details'
                  ? 'Your details'
                  : 'Review and pay'}
          </h2>
          {notice && (
            <p
              ref={noticeArea}
              role="alert"
              tabIndex={-1}
              className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800"
            >
              {notice}
            </p>
          )}

          {step === 'identity' && (
            <form onSubmit={handleIdentity} noValidate className="mt-6 space-y-6">
              <CategoryChoice type={type} onChange={changeCategory} disabled={busy} />
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField
                  name="full_name"
                  label="Full name"
                  value={identity.full_name}
                  onChange={(value) => {
                    setIdentity((previous) => ({ ...previous, full_name: value }));
                    setErrors((previous) => ({ ...previous, full_name: undefined }));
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
                    setErrors((previous) => ({ ...previous, phone_number: undefined }));
                  }}
                  error={errors.phone_number}
                  required
                  disabled={busy}
                  type="tel"
                  prefix="+91"
                  autoComplete="tel-national"
                  hint="A shared family number is fine."
                />
              </div>
              <p className="flex gap-2.5 rounded-2xl bg-[var(--paper)] px-4 py-3 text-sm leading-6 text-[var(--text)]">
                <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-[var(--ink)]" />
                We’ll send a code on WhatsApp (SMS if that fails). If you’ve
                been to camp before, we’ll find your saved details.
              </p>
              <StickyAction>
                <button type="submit" disabled={busy} className="btn-dark w-full justify-center sm:w-auto">
                  {busy ? (
                    <Loader2 aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
                  ) : (
                    <ShieldCheck aria-hidden className="size-4" />
                  )}
                  {busy ? 'Verifying your phone…' : 'Verify phone & continue'}
                </button>
              </StickyAction>
            </form>
          )}

          {step === 'profiles' && (
            <div className="mt-5 space-y-4">
              <p className="text-[15px] leading-6 text-[var(--text)]">
                These people are saved under the number ending{' '}
                <strong className="text-[var(--text-strong)]">
                  {identity.phone_number.slice(-4)}
                </strong>
                . Who is coming to {YC27_CAMP.id}?
              </p>
              <div className="grid gap-3">
                {profiles.map((profile) => (
                  <button
                    key={profile.member_id}
                    type="button"
                    onClick={() => chooseProfile(profile)}
                    className="group flex min-h-20 items-center gap-4 rounded-2xl border border-[var(--line)] bg-white p-4 text-left transition hover:border-[var(--text-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-strong)]"
                  >
                    <span
                      aria-hidden
                      className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--paper-deep)] text-[var(--ink)]"
                    >
                      <UserRound className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block break-words font-display text-lg font-normal text-[var(--text-strong)]">
                        {profile.details.full_name}
                      </strong>
                      <span className="block truncate text-sm text-[var(--quiet)]">
                        {profile.member_id} · {profile.details.church_name}
                      </span>
                    </span>
                    <ArrowRight
                      aria-hidden
                      className="size-4 shrink-0 text-[var(--quiet)] transition group-hover:translate-x-0.5 group-hover:text-[var(--text-strong)]"
                    />
                  </button>
                ))}
              </div>
              <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center">
                <button
                  type="button"
                  className="btn-outline justify-center"
                  onClick={() => {
                    setSelected(null);
                    setValues({ ...emptyDetails, ...identity });
                    setStep('details');
                  }}
                >
                  It’s someone new
                </button>
                <button type="button" className="link-quiet justify-center text-sm sm:ml-2" onClick={changeIdentity}>
                  Change name or phone
                </button>
              </div>
            </div>
          )}

          {step === 'details' && (
            <form onSubmit={reviewDetails} noValidate className="mt-5 space-y-7">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-emerald-50 px-4 py-2 text-sm text-emerald-800">
                <span className="flex items-center gap-2">
                  <ShieldCheck aria-hidden className="size-4" /> +91{' '}
                  {identity.phone_number} verified
                  {selected ? ` · ${selected.member_id}` : ''}
                </span>
                <button
                  type="button"
                  onClick={changeIdentity}
                  className="min-h-11 font-semibold underline underline-offset-4"
                >
                  Change
                </button>
              </div>
              <CategoryChoice type={type} onChange={changeCategory} />
              <p className="text-sm leading-6 text-[var(--quiet)]">
                {selected
                  ? 'Your saved details are filled in. Please check and update anything that has changed.'
                  : 'Your name and phone are filled in. Please complete the rest.'}
              </p>
              <div className="grid gap-5 sm:grid-cols-2">
                {field('full_name', 'Full name', { required: true })}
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
                  hint: 'Your age is worked out from this.',
                })}
                {field('age', 'Age on camp day', {
                  type: 'number',
                  required: true,
                  readOnly: !!values.dob && ageOnCampDate(values.dob) !== null,
                })}
                <FormSelect
                  name="attended_yc26"
                  label="Did you attend YC26?"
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
                  label="Are you a believer?"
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
                {field('address', 'Town / address', { required: true })}
              </div>
              <details className="group rounded-2xl border border-[var(--line)] bg-[var(--paper)]/60 px-4 py-1 sm:px-5">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 font-semibold text-[var(--text-strong)] focus-visible:outline-2 focus-visible:outline-offset-4 [&::-webkit-details-marker]:hidden">
                  <span>
                    More about you{' '}
                    <span className="font-normal text-[var(--quiet)]">(optional)</span>
                  </span>
                  <ArrowRight aria-hidden className="size-4 transition-transform group-open:rotate-90" />
                </summary>
                <div className="grid gap-5 pb-5 pt-3 sm:grid-cols-2">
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
                    <div key={name} className="sm:col-span-2">
                      <label htmlFor={name} className="mb-2 block text-sm font-medium text-[var(--text-strong)]">
                        {label}
                      </label>
                      <textarea
                        id={name}
                        value={values[name]}
                        onChange={(event) => update(name, event.target.value)}
                        maxLength={1000}
                        rows={3}
                        className={`${INPUT} min-h-24 py-3`}
                        aria-invalid={!!errors[name]}
                        aria-describedby={errors[name] ? `${name}-error` : undefined}
                      />
                      <FieldError name={name} error={errors[name]} />
                    </div>
                  ))}
                </div>
              </details>
              {type === 'faithbox' && (
                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-sm leading-6 text-amber-950">
                  <input
                    type="checkbox"
                    checked={faithboxDeclared}
                    onChange={(event) => {
                      setFaithboxDeclared(event.target.checked);
                      setFaithboxError(false);
                    }}
                    aria-invalid={faithboxError}
                    aria-describedby={faithboxError ? 'faithbox-declaration-error' : undefined}
                    className="mt-0.5 size-5 shrink-0 accent-[var(--text-strong)]"
                  />
                  <span>
                    I have a Faithbox and will bring it to camp. It will be
                    collected at check-in.
                  </span>
                </label>
              )}
              {faithboxError && (
                <p id="faithbox-declaration-error" role="alert" className="-mt-4 text-sm text-red-700">
                  Please confirm that you have a Faithbox.
                </p>
              )}
              <div aria-invalid={!!extraError} tabIndex={-1} className="outline-none">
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
                  <p role="alert" className="mt-2 text-sm text-red-700">
                    {extraError}
                  </p>
                )}
              </div>
              <StickyAction>
                <button type="submit" className="btn-dark w-full justify-center sm:w-auto">
                  Review · {formatRupees(total)} <ArrowRight aria-hidden className="size-4" />
                </button>
              </StickyAction>
            </form>
          )}

          {step === 'review' && review && (
            <div className="mt-5 space-y-6">
              <p className="text-[15px] leading-6 text-[var(--text)]">
                Please check everything before paying.{' '}
                {selected
                  ? `Your member ID stays ${selected.member_id}.`
                  : 'Your member ID is created after payment.'}
              </p>
              <dl className="divide-y divide-[var(--line)] rounded-2xl border border-[var(--line)]">
                {[
                  ['Name', review.details.full_name],
                  ['Phone', `+91 ${review.details.phone_number}`],
                  ['Registration', YC27_CAMP.registration.categories[review.registration_type].title],
                  ['Age', String(review.details.age)],
                  ['Date of birth', review.details.dob || 'Not provided'],
                  ['Gender', review.details.gender === 'M' ? 'Male' : 'Female'],
                  ['Church', review.details.church_name],
                  ['Address', review.details.address],
                  ['Attended YC26?', review.details.attended_yc26 === 'yes' ? 'Yes' : 'No'],
                  ['Believer?', review.details.believer === 'yes' ? 'Yes' : 'No'],
                  ...Object.entries({
                    'Father’s name': review.details.fathername,
                    'Marriage status': review.details.marriage_status,
                    'Date of baptism': review.details.baptism_date,
                    'First camp attended': review.details.camp_participated_since,
                    Education: review.details.education,
                    Occupation: review.details.occupation,
                    'Future goals': review.details.future_goals,
                    'Current skills': review.details.current_skills,
                    'Desired skills': review.details.desired_skills,
                  }).filter(([, value]) => value),
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 px-4 py-3">
                    <dt className="shrink-0 text-sm text-[var(--quiet)]">{label}</dt>
                    <dd className="min-w-0 break-words text-right text-[15px] font-medium text-[var(--text-strong)]">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
              {review.faithbox_declared && (
                <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  Faithbox declared. Please bring it to camp.
                </p>
              )}
              <dl className="space-y-2.5 rounded-2xl bg-[var(--paper)] p-5">
                <PriceLine label="Registration fee" value={review.fee_paise / 100} />
                <PriceLine label="Your contribution" value={review.extra_contribution_paise / 100} />
                <div className="flex items-baseline justify-between gap-4 border-t border-[var(--line)] pt-3">
                  <dt className="font-semibold text-[var(--text-strong)]">Total</dt>
                  <dd className="font-display text-3xl text-[var(--text-strong)]">
                    {formatRupees(review.total_paise / 100)}
                  </dd>
                </div>
              </dl>
              {!canPay && (
                <p role="status" className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
                  Payments open soon. Nothing has been submitted and no
                  payment has been taken.
                </p>
              )}
              <StickyAction>
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    className="btn-outline justify-center"
                    onClick={() => {
                      setStep('details');
                      setNotice('');
                    }}
                    disabled={busy}
                  >
                    Edit details
                  </button>
                  <button
                    type="button"
                    onClick={pay}
                    disabled={!canPay || busy}
                    className="btn-dark justify-center disabled:cursor-not-allowed disabled:opacity-50 sm:flex-1"
                  >
                    {busy && (
                      <Loader2 aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
                    )}
                    {canPay
                      ? `Pay ${formatRupees(review.total_paise / 100)} with PhonePe`
                      : 'Payments open soon'}
                  </button>
                </div>
              </StickyAction>
            </div>
          )}
        </div>

        <p className="mt-6 text-center text-sm leading-6 text-[var(--quiet)]">
          Need help? Call{' '}
          <a
            href={`tel:${YC27_CAMP.contact.phones[0]}`}
            className="font-semibold text-[var(--text-strong)] underline underline-offset-4"
          >
            {YC27_CAMP.contact.phoneLabels[0]}
          </a>{' '}
          or email{' '}
          <a
            href={`mailto:${YC27_CAMP.contact.email}`}
            className="whitespace-nowrap underline underline-offset-4"
          >
            {YC27_CAMP.contact.email}
          </a>
        </p>
      </div>

    </main>
  );
}

const INPUT =
  'block w-full rounded-2xl border border-[var(--line)] bg-white px-4 text-base text-[var(--text-strong)] outline-none transition placeholder:text-[var(--quiet)] focus-visible:border-[var(--text-strong)] focus-visible:ring-4 focus-visible:ring-black/5 disabled:opacity-60 read-only:bg-[var(--paper)] aria-[invalid=true]:border-red-300 aria-[invalid=true]:bg-red-50/40';

/** Keeps the main button in reach on phones: pinned to the bottom while the form scrolls. */
function StickyAction({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-5 -mb-5 rounded-b-[1.75rem] bg-white/90 px-5 pb-5 pt-3 backdrop-blur sm:static sm:m-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
      {children}
    </div>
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
      <legend className="mb-3 text-sm font-medium text-[var(--text-strong)]">
        Registration type
      </legend>
      <div className="grid grid-cols-2 gap-3">
        {YC27_REGISTRATION_TYPES.map((value) => {
          const active = type === value;
          return (
            <label
              key={value}
              className={`relative flex min-h-24 cursor-pointer flex-col justify-between rounded-2xl border p-4 transition ${active ? 'border-[var(--text-strong)] bg-white ring-1 ring-[var(--text-strong)]' : 'border-[var(--line)] bg-[var(--paper)]/60 hover:border-[var(--line-strong)]'}`}
            >
              <input
                type="radio"
                name="registration_type"
                value={value}
                checked={active}
                onChange={() => onChange(value)}
                className="peer sr-only"
              />
              <span className="flex items-start justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--text-strong)]">
                  {YC27_CAMP.registration.categories[value].title.replace(/ registration$/i, '')}
                </span>
                <span
                  aria-hidden
                  className={`inline-flex size-5 shrink-0 items-center justify-center rounded-full border ${active ? 'border-[var(--text-strong)] bg-[var(--text-strong)] text-white' : 'border-[var(--line-strong)]'}`}
                >
                  {active && <Check className="size-3" />}
                </span>
              </span>
              <span className="mt-3 text-xs text-[var(--quiet)]">
                from{' '}
                <span className="font-display text-2xl text-[var(--text-strong)]">
                  {formatRupees(YC27_CAMP.registration.categories[value].minimum)}
                </span>
              </span>
              <span className="pointer-events-none absolute inset-0 rounded-2xl peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--text-strong)]" />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
function PriceLine({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between gap-4 text-[15px]">
      <dt className="text-[var(--text)]">{label}</dt>
      <dd className="font-medium tabular-nums text-[var(--text-strong)]">{formatRupees(value)}</dd>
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
  prefix,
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
  /** Fixed text shown inside the start of the field, e.g. "+91". */
  prefix?: string;
}) {
  return (
    <div>
      <label htmlFor={name} className="mb-2 block text-sm font-medium text-[var(--text-strong)]">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-[var(--ink)]">
            *
          </span>
        )}
      </label>
      <div className="relative">
        {prefix && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-base text-[var(--quiet)]"
          >
            {prefix}
          </span>
        )}
        <input
          id={name}
          name={name}
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onInput={type === 'date' ? (event) => onChange(event.currentTarget.value) : undefined}
          required={required}
          disabled={disabled}
          readOnly={readOnly}
          autoComplete={autoComplete}
          inputMode={type === 'tel' || type === 'number' ? 'numeric' : undefined}
          maxLength={type === 'tel' ? 10 : 1000}
          step={type === 'number' ? 1 : undefined}
          min={type === 'number' ? 0 : undefined}
          className={`${INPUT} min-h-14 ${prefix ? 'pl-14' : ''}`}
          aria-invalid={!!error}
          aria-describedby={
            [hint ? `${name}-hint` : '', error ? `${name}-error` : ''].filter(Boolean).join(' ') ||
            undefined
          }
        />
      </div>
      {hint && (
        <p id={`${name}-hint`} className="mt-2 text-xs leading-5 text-[var(--quiet)]">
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
      <label htmlFor={name} className="mb-2 block text-sm font-medium text-[var(--text-strong)]">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-[var(--ink)]">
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
        className={`${INPUT} select-chevron min-h-14 appearance-none pr-10`}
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
