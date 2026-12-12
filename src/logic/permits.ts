import { addDays, daysBetween, isDay } from './dates';

export type Place = 'sidewalk' | 'street' | 'park' | 'presidio';

export interface PermitAnswers {
  place: Place;
  /** "YYYY-MM-DD" or "" */
  date: string;
  /** NaN when empty */
  people: number;
  sound: boolean;
  /** Stage, tables, tents or similar equipment */
  equipment: boolean;
}

export interface Permit {
  name: string;
  agency: string;
  /** Days ahead to apply (best known). */
  leadDays: number;
  applyBy: string;
  cost?: string;
  url: string;
  source: string;
  note?: string;
  late: boolean;
}

export interface PermitResult {
  errors: string[];
  permits: Permit[];
  warnings: string[];
  steps: string[];
  /** True only when no permit is needed AND nothing in the notes needs action. */
  allClear: boolean;
}

// Checked with Tavily on Dec 12, 2026.
const SRC = {
  sfEvents: 'https://www.sf.gov/topics--event-permitting',
  parade: 'https://media.api.sf.gov/documents/SF_Outdoor_Event_Planning__Permitting_Guide_-_07.19.pdf',
  ent: 'https://www.sf.gov/get-entertainment-permit-your-outdoor-event',
  soundTruck: 'https://sf.gov/get-sound-truck-permit',
  rpd: 'https://www.sf.gov/where-to-apply-for-event-permits-based-on-location',
  presidio: 'https://presidio.gov/about/first-amendment-permits',
};

/** Which SF permits a protest likely needs, decided by code from public rules. Not legal advice. */
export function permitsFor(a: PermitAnswers, today: string): PermitResult {
  const errors: string[] = [];
  if (!a.date || !isDay(a.date)) errors.push('Pick a date for your protest.');
  else if (daysBetween(today, a.date) < 0) errors.push('That date has passed. Pick today or a later date.');
  if (!Number.isFinite(a.people)) errors.push('Enter about how many people you expect.');
  else if (a.people < 1 || !Number.isInteger(a.people)) errors.push('Expected people must be a whole number, 1 or more.');
  if (errors.length) return { errors, permits: [], warnings: [], steps: [], allClear: false };

  const days = daysBetween(today, a.date);
  const permits: Permit[] = [];
  const warnings: string[] = [];
  const add = (p: Omit<Permit, 'applyBy' | 'late'>) =>
    permits.push({ ...p, applyBy: addDays(a.date, -p.leadDays), late: days < p.leadDays });

  if (a.place === 'street') {
    add({
      name: 'Parade permit',
      agency: 'SFPD, at the police station where the march starts',
      leadDays: 60,
      url: SRC.parade,
      source: 'SF Outdoor Event Guide (2019, older: confirm the time with SFPD)',
      note: 'Needed when a march blocks traffic in the street.',
    });
  }
  if (a.place === 'park') {
    add({
      name: 'Rec & Park event permit',
      agency: 'SF Recreation and Parks, Permits & Reservations',
      leadDays: 30,
      url: SRC.rpd,
      source: 'SF Rec & Park special events',
      note: 'Covers plazas and parks such as Civic Center Plaza, UN Plaza, Union Square and Dolores Park, including sound there. Don’t advertise the event until the permit is confirmed.',
    });
  }
  if (a.place === 'presidio' && (a.people > 25 || a.equipment || a.sound)) {
    add({
      name: 'Presidio special event / First Amendment permit',
      agency: 'Presidio Trust',
      leadDays: 10,
      url: SRC.presidio,
      source: 'Presidio Trust permits',
      note: 'Groups of 25 or fewer with no equipment can gather in designated First Amendment areas without one.',
    });
  }
  if (a.sound && a.place === 'street') {
    add({
      name: 'Sound truck permit (sound on a moving march)',
      agency: 'SF Entertainment Commission',
      leadDays: 14,
      url: SRC.soundTruck,
      source: 'SF.gov Entertainment Commission',
      note: 'For megaphones or speakers carried along a march or on a vehicle. One permit covers up to 12 hours.',
    });
  }
  if (a.sound && a.place === 'sidewalk') {
    add({
      name: 'One Time Outdoor Event permit (amplified sound)',
      agency: 'SF Entertainment Commission',
      leadDays: 14,
      cost: '$586 (ask about a fee waiver)',
      url: SRC.ent,
      source: 'SF.gov Entertainment Commission',
      note: 'Sound allowed up to 6 hours a day, between 9 a.m. and 10 p.m.',
    });
  }
  if (a.equipment && (a.place === 'sidewalk' || a.place === 'street')) {
    add({
      name: 'Street or sidewalk event permit',
      agency: 'Start with the PermitSF event intake form; the city routes you to SFMTA or Public Works',
      leadDays: 30,
      url: SRC.sfEvents,
      source: 'SF.gov event permits',
      note: 'Stages, tables or tents on the street or sidewalk need city sign-off.',
    });
  }

  if (permits.length === 0) {
    warnings.push(
      a.place === 'presidio'
        ? 'No permit needed for 25 or fewer people with no equipment in a designated First Amendment area.'
        : 'Likely no permit needed: marching or picketing on the sidewalk is allowed if you obey traffic signals and leave room for people to pass.',
    );
  }
  for (const p of permits) {
    if (p.late) {
      warnings.push(
        `${p.name}: usually needs about ${p.leadDays} days, and you have ${days}. ${a.place === 'street' ? 'Consider a sidewalk march, which needs no permit.' : 'Call the agency today and ask if it can still be done.'}`,
      );
    }
  }
  if (a.people >= 500 && (a.place === 'sidewalk' || a.place === 'presidio')) {
    warnings.push(
      a.place === 'sidewalk'
        ? 'A crowd this big will likely spill into the street. If it blocks traffic, it counts as a parade and needs an SFPD parade permit (about 60 days ahead).'
        : 'A crowd this big is far over the 25-person limit for gathering without a permit.',
    );
  }
  if (a.people >= 500) warnings.push('500+ people: expect the city to ask for a security plan.');

  const steps = [
    'Fill in the PermitSF event intake form. The city replies within about 2 business days and tells you which agencies to contact.',
    ...permits.map((p) => `Apply for the ${p.name} (${p.agency}) ${p.late ? 'as soon as possible' : `by ${p.applyBy}`}.`),
    'Questions? Email SpecialEventSF@sfgov.org.',
    'Responding to breaking news? Spontaneous protests are protected; sidewalk rules still apply.',
  ];
  return { errors: [], permits, warnings, steps, allClear: permits.length === 0 && a.people < 500 };
}
