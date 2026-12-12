/**
 * Day arithmetic on plain "YYYY-MM-DD" strings, in San Francisco time.
 * Days are handled as UTC midnights internally, so daylight-saving changes never shift a date.
 */

const DAY_MS = 86_400_000;
const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Today's date in San Francisco, whatever the viewer's own time zone. */
export function sfToday(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** UTC milliseconds for a valid day string, else NaN (rejects 2026-02-30, "", "12/12/2026"). */
export function dayMs(day: string): number {
  const m = DAY_RE.exec(day);
  if (!m) return NaN;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(y, mo - 1, d);
  const back = new Date(ms);
  return back.getUTCFullYear() === y && back.getUTCMonth() === mo - 1 && back.getUTCDate() === d ? ms : NaN;
}

export const isDay = (day: string): boolean => !Number.isNaN(dayMs(day));

function fromMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(day: string, n: number): string {
  return fromMs(dayMs(day) + n * DAY_MS);
}

/** Whole days from `a` to `b` (negative when b is earlier). NaN if either is invalid. */
export function daysBetween(a: string, b: string): number {
  return Math.round((dayMs(b) - dayMs(a)) / DAY_MS);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(day: string): number {
  return new Date(dayMs(day)).getUTCDay();
}

/** The next date on or after `today` that falls on `wd`. */
export function nextWeekday(today: string, wd: number): string {
  return addDays(today, (wd - weekday(today) + 7) % 7);
}

export function formatDay(day: string): string {
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(dayMs(day)));
}

/** "14:00" → "2:00 pm". Returns "" for anything that isn't HH:MM. */
export function formatTime(t: string | undefined): string {
  const m = t ? /^([01]\d|2[0-3]):([0-5]\d)$/.exec(t) : null;
  if (!m) return '';
  const h = Number(m[1]);
  return `${h % 12 === 0 ? 12 : h % 12}:${m[2]} ${h < 12 ? 'am' : 'pm'}`;
}
