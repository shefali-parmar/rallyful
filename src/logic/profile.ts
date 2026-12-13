/**
 * The user profile lives only on this device. It is never sent to Claude: the name and
 * district are filled into a draft's blanks by code, after Claude answers.
 */

export interface Profile {
  /** First name, or "" */
  name: string;
  /** Supervisor district 1–11, or 0 for "not set" */
  district: number;
  /** Anonymous mode: name and photo are kept on the device but not shown or put in drafts. */
  anonymous?: boolean;
}

export const EMPTY_PROFILE: Profile = { name: '', district: 0 };
export const MAX_NAME = 40;
export const DISTRICTS = Array.from({ length: 11 }, (_, i) => i + 1);

/** Clean whatever was saved (old format, hand edit, junk) into a valid profile. */
export function cleanProfile(v: unknown): Profile {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return { ...EMPTY_PROFILE };
  const r = v as Record<string, unknown>;
  const name = typeof r.name === 'string' ? cleanName(r.name) : '';
  const district = typeof r.district === 'number' && DISTRICTS.includes(r.district) ? r.district : 0;
  return r.anonymous === true ? { name, district, anonymous: true } : { name, district };
}

/** The name to show or use: none in anonymous mode. */
export const shownName = (p: Profile): string => (p.anonymous ? '' : p.name);

/** Trim, collapse spaces, drop control characters and underscores, cap the length. */
export function cleanName(s: string): string {
  return s
    .replace(/[\p{Cc}_]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME);
}

/**
 * Put the user's name and district into a draft's "____" blanks, if they set them.
 * In anonymous mode the "My name is ____ and" part is dropped instead.
 */
export function fillBlanks(text: string, p: Profile): string {
  let out = text;
  if (p.anonymous) {
    // "My name is ____ and", "My name is ____, and", "My name is [Your name].", … → dropped.
    out = out.replace(/\bmy name is (?:_{2,}|\[[^\]\n]{1,30}\])[,.;]? *(?:and +)?(\w)?/i, (_m, next?: string) => (next ? next.toUpperCase() : ''));
  }
  else if (p.name) out = out.replace(/(name is )_{2,}/i, (_m, pre: string) => pre + p.name);
  if (p.district) out = out.replace(/(District )_{2,}/i, (_m, pre: string) => pre + String(p.district));
  return out;
}

/** Largest saved photo we accept (a 256px JPEG is ~20–40 KB). */
export const MAX_PHOTO_CHARS = 300_000;
const PHOTO_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;

/** A saved photo is used only if it is a small, well-formed image data URL. */
export function cleanPhoto(v: unknown): string {
  return typeof v === 'string' && v.length <= MAX_PHOTO_CHARS && PHOTO_RE.test(v) ? v : '';
}

/** Centre square crop of a w×h image: the source rectangle to draw. */
export function squareCrop(w: number, h: number): { sx: number; sy: number; size: number } {
  const size = Math.min(w, h);
  return { sx: Math.floor((w - size) / 2), sy: Math.floor((h - size) / 2), size };
}
