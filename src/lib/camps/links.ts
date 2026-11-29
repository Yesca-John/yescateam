import { CURRENT_CAMP } from './current';

const camp = CURRENT_CAMP;
const town = camp.location.split(',')[0];

// All-day event; the end date is exclusive in Google Calendar.
const ymd = (iso: string, addDays = 0) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + addDays);
  return d.toISOString().slice(0, 10).replace(/-/g, '');
};

export const campCalendarUrl = `https://calendar.google.com/calendar/render?${new URLSearchParams({
  action: 'TEMPLATE',
  text: `YESCA ${camp.title} – ${camp.theme}`,
  dates: `${ymd(camp.startDate)}/${ymd(camp.endDate, 1)}`,
  location: `${camp.venue}, ${camp.location}`,
  details: 'Register at https://www.yescateam.com/register',
})}`;

/** WhatsApp share link inviting a friend to register. */
export function campShareUrl(intro = '') {
  return `https://wa.me/?text=${encodeURIComponent(
    `${intro}YESCA ${camp.title} – ${camp.theme}\n${camp.dateLabel} · ${camp.venue}, ${town}\nRegister: https://www.yescateam.com/register`,
  )}`;
}
