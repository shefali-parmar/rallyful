import type { Cause, CivicEvent } from '../data/types';
import { addDays, dayMs, isDay, nextWeekday } from './dates';

export interface Upcoming {
  event: CivicEvent;
  day: string;
}

/** The date this event next happens on or after `today`, or null if it's over or has no valid date. */
export function nextDay(e: CivicEvent, today: string): string | null {
  if (e.weekly !== undefined) return Number.isInteger(e.weekly) && e.weekly >= 0 && e.weekly <= 6 ? nextWeekday(today, e.weekly) : null;
  if (!e.date || !isDay(e.date)) return null;
  return dayMs(e.date) >= dayMs(today) ? e.date : null;
}

/** Events for the chosen causes (none chosen = all), soonest first. */
export function upcoming(events: CivicEvent[], causes: Cause[], today: string): Upcoming[] {
  const wanted = new Set(causes);
  const out: Upcoming[] = [];
  for (const event of events) {
    if (wanted.size > 0 && !event.causes.some((c) => wanted.has(c))) continue;
    const day = nextDay(event, today);
    if (day) out.push({ event, day });
  }
  return out.sort(
    (a, b) =>
      a.day.localeCompare(b.day) ||
      (a.event.time ?? '99').localeCompare(b.event.time ?? '99') ||
      a.event.title.localeCompare(b.event.title),
  );
}

const compact = (day: string) => day.replaceAll('-', '');
const pad = (n: number) => String(n).padStart(2, '0');

/** A plain Google Calendar "add event" link (works in artifacts, unlike file downloads). */
export function calendarUrl(e: CivicEvent, day: string): string {
  let dates: string;
  const m = e.time ? /^(\d{2}):(\d{2})$/.exec(e.time) : null;
  if (m) {
    const h = Number(m[1]);
    const min = Number(m[2]);
    dates = `${compact(day)}T${pad(h)}${pad(min)}00/${compact(day)}T${pad(Math.min(h + 1, 23))}${pad(min)}00`;
  } else {
    dates = `${compact(day)}/${compact(addDays(day, 1))}`;
  }
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: e.title,
    dates,
    ctz: 'America/Los_Angeles',
    location: e.location,
    details: `${e.summary}\n\nSource: ${e.sourceUrl}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** One-time events you marked "I'm going" whose date has passed, newest first. */
export function wentTo(events: CivicEvent[], going: Set<string>, today: string): CivicEvent[] {
  return events
    .filter((e) => going.has(e.id) && e.weekly === undefined && !!e.date && isDay(e.date) && dayMs(e.date) < dayMs(today))
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}
