export const CAUSES = [
  { id: 'environment', label: 'Environment' },
  { id: 'civil-rights', label: 'Civil rights' },
  { id: 'housing', label: 'Housing & land use' },
  { id: 'policing', label: 'Policing & safety' },
] as const;

export type Cause = (typeof CAUSES)[number]['id'];
export const isCause = (v: unknown): v is Cause => CAUSES.some((c) => c.id === v);

export type Kind = 'hearing' | 'ordinance' | 'deadline' | 'protest';
export const KINDS: readonly Kind[] = ['protest', 'hearing', 'ordinance', 'deadline'];
export const KIND_LABEL: Record<Kind, string> = { hearing: 'Hearing', ordinance: 'Ordinance', deadline: 'Comment deadline', protest: 'Protest' };

export interface CivicEvent {
  id: string;
  kind: Kind;
  title: string;
  /** Who runs it: a city body or the organizers. */
  host: string;
  causes: Cause[];
  /** One-time date "YYYY-MM-DD"; leave out for weekly events. */
  date?: string;
  /** Weekly events: 0 = Sunday … 6 = Saturday. */
  weekly?: number;
  /** "HH:MM", 24-hour. Leave out when the source gives no time. */
  time?: string;
  location: string;
  summary: string;
  howToJoin: string[];
  /** confirmed: on an official agenda or organizer page; expected: reported as likely. */
  status: 'confirmed' | 'expected' | 'recurring';
  sourceName: string;
  sourceUrl: string;
  /** True for items found by live search (not checked by a person). */
  live?: boolean;
  /**
   * Where to give money, checked by hand. Only for organizers that take donations (never city
   * bodies, never live-search items). The app only links out: it never handles payments.
   */
  donate?: {
    /** Who gets the money. */
    to: string;
    /** Their own donation page (https). */
    url: string;
    /** Plain facts: how the money gets there, tax status, who runs the fund. */
    note: string;
  };
}
