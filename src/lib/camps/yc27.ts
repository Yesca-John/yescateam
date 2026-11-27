// Public, code-reviewed configuration. No credentials or attendee data belong here.
export const YC27_CAMP = {
  id: 'YC27',
  year: 2027,
  title: 'Youth Camp 2027',
  theme: 'In His Footsteps.',
  themeTelugu: 'ఆయన అడుగుజాడల్లో',
  startDate: '2027-01-13',
  endDate: '2027-01-16',
  // Countdown is to the camp date in India; programme start time is not announced.
  countdownAt: '2027-01-13T00:00:00+05:30',
  dateLabel: 'January 13–16, 2027',
  shortDateLabel: 'Jan 13–16, 2027',
  dayLabel: 'Wednesday–Saturday',
  timezone: 'Asia/Kolkata',
  venue: 'Raj Pushpa Function Hall',
  location: 'Kurnool, Andhra Pradesh',
  contact: {
    address: 'Nandikotkur, Kurnool District, Andhra Pradesh - 518401',
    phones: ['+919177898146', '+918985032133'],
    phoneLabels: ['+91 91778 98146', '89850 32133'],
    email: 'info@yescateam.com',
  },
  registration: {
    // Public fallback remains closed. Runtime server gate: YC27_REGISTRATION_OPEN.
    open: false,
    paymentsReady: true,
    currency: 'INR',
    minimumAge: 15,
    maximumAge: 40,
    allowExtraContribution: true,
    maximumTotal: 100000,
    categories: {
      normal: {
        title: 'Normal registration',
        titleTelugu: 'సాధారణ రిజిస్ట్రేషన్',
        minimum: 400,
        online: true,
      },
      faithbox: {
        title: 'Faithbox registration',
        titleTelugu: 'ఫెయిత్ బాక్స్ రిజిస్ట్రేషన్',
        minimum: 100,
        online: true,
      },
      kids: {
        title: 'Kids registration',
        titleTelugu: 'పిల్లల రిజిస్ట్రేషన్',
        minimum: 200,
        online: false,
      },
    },
  },
} as const;

export type YC27RegistrationType = 'normal' | 'faithbox';
export const YC27_REGISTRATION_TYPES: readonly YC27RegistrationType[] = [
  'normal',
  'faithbox',
];
export function isYC27RegistrationType(
  value: unknown,
): value is YC27RegistrationType {
  return value === 'normal' || value === 'faithbox';
}
export function formatRupees(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
export function campTimeLeft(now: number) {
  const seconds = Math.max(
    0,
    Math.floor((Date.parse(YC27_CAMP.countdownAt) - now) / 1000),
  );
  return {
    days: Math.floor(seconds / 86400),
    hours: Math.floor(seconds / 3600) % 24,
    minutes: Math.floor(seconds / 60) % 60,
    seconds: seconds % 60,
  };
}
