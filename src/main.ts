import './style.css';
import { EVENTS, GATHERED_ON } from './data/events';
import { KIND_LABEL, type Cause, type CivicEvent } from './data/types';
import { askClaude, connect, device, runtime, tavilySearch, waitFor } from './runtime/claude';
import { commentPrompt, MAX_VIEW, speakingMinutes, templateComment } from './logic/comment';
import { daysBetween, formatDay, formatTime, sfToday } from './logic/dates';
import { calendarUrl, upcoming, nextDay, wentTo } from './logic/events';
import { extractPrompt, hitsFrom, liveQuery, liveStatusText, validateLiveEvents } from './logic/live';
import { permitsFor, type Place } from './logic/permits';
import { causeList, stringList } from './logic/saved';
import { cleanName, cleanPhoto, cleanProfile, DISTRICTS, EMPTY_PROFILE, fillBlanks, MAX_NAME, shownName, squareCrop, type Profile } from './logic/profile';
import { byInterests, interestCauses, interestList } from './logic/interests';
import { causePicker } from './ui/causePicker';
import { clear, h } from './ui/dom';
import { donatePanel, donatePill } from './ui/donate';
import { mapScreen } from './map/mapView';

// ---------------- State (module level, survives rerenders) ----------------
// Chosen causes (catalog ids or "custom:word"). First run: start from the old 4-cause list.
let interests: string[] = interestList(device.get<unknown>('interests', undefined), causeList(device.get<unknown>('causes', [])));
/** Core causes behind `interests`, for live search. */
let causes: Cause[] = interestCauses(interests);
function setInterests(ids: string[]) {
  interests = interestList(ids);
  causes = interestCauses(interests);
  save();
  rerender();
}
/** Upcoming events for the chosen causes (all when none are chosen). */
const forMe = () => byInterests(upcoming(allEvents(), [], today()), interests);
let going = new Set<string>(stringList(device.get<unknown>('going', [])));
let profile: Profile = cleanProfile(device.get<unknown>('profile', null));
let confirmClear = false;
let photo = cleanPhoto(device.get<unknown>('photo', ''));
let photoNote = '';
let liveEvents: CivicEvent[] = [];
let liveStatus = '';
let liveBusy = false;
const drafts = new Map<string, { view: string; text: string; note: string; busy: boolean }>();
const form = { place: 'sidewalk' as Place, date: '', people: '', sound: false, equipment: false, shown: false };

const today = () => sfToday();
const allEvents = () => [...EVENTS, ...liveEvents];

const EMOJI: Record<CivicEvent['kind'], string> = { protest: '📣', hearing: '🏛️', ordinance: '📜', deadline: '✍️' };
const THEME: Record<Cause, string> = { environment: 'g-env', 'civil-rights': 'g-rights', housing: 'g-housing', policing: 'g-police' };

// ---------------- Router ----------------
const app = document.getElementById('app')!;
function rerender() {
  const y = window.scrollY;
  const hash = location.hash || '#/';
  let screen: HTMLElement;
  const m = /^#\/e\/([\w-]+)$/.exec(hash);
  if (m) screen = detail(m[1]);
  else if (hash === '#/start') screen = start();
  else if (hash === '#/me') screen = me();
  else if (hash === '#/map') screen = h('main', { class: 'wrap' }, mapScreen(forMe(), rerender));
  else screen = list();
  clear(app, header(), screen, footer());
  window.scrollTo(0, y);
}
window.addEventListener('hashchange', () => {
  rerender();
  window.scrollTo(0, 0);
});

function header() {
  return h('header', { class: 'top' },
    h('a', { class: 'logo', href: '#/' }, 'rally', h('span', { class: 'logo-sf' }, 'ful')),
    h('nav', {},
      h('a', { class: 'pill ghost', href: '#/' }, '🎟️ Events'),
      h('a', { class: 'pill ghost', href: '#/map' }, '🗺️ Map'),
      h('a', { class: 'pill hot', href: '#/start' }, '＋ Host a protest'),
    ),
    h('a', {
      class: `me-link ${location.hash === '#/me' ? 'here' : ''}`,
      href: '#/me',
      'aria-label': profile.anonymous ? 'Your profile (anonymous)' : shownName(profile) ? `Your profile, ${shownName(profile)}` : 'Your profile',
      title: 'Your profile',
    }, avatar('sm')),
  );
}

function footer() {
  return h('footer', { class: 'foot' },
    h('p', {}, `Real events gathered with Tavily on ${formatDay(GATHERED_ON)}, 2026. Check each source before you go.`),
    h('p', {}, 'No accounts, no guest lists. Your profile and “I’m going” are saved only on this device. Not legal advice.'),
  );
}

function save() {
  device.set('causes', causes);
  device.set('interests', interests);
  device.set('going', [...going]);
  device.set('profile', profile);
  device.set('photo', photo);
}

// ---------------- List ----------------
function badge(day: string, e: CivicEvent) {
  const d = daysBetween(today(), day);
  if (e.kind === 'deadline') return d === 0 ? 'Due today' : `Act by · ${d}d left`;
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  return `In ${d} days`;
}

function sticker(day: string) {
  const [mon, dnum] = formatDay(day).split(', ')[1]?.split(' ') ?? ['', ''];
  return h('div', { class: 'sticker' }, h('span', { class: 'mon' }, mon), h('span', { class: 'dnum' }, dnum));
}

function card(e: CivicEvent, day: string) {
  const isGoing = going.has(e.id);
  return h('article', { class: `card ${THEME[e.causes[0]]}` },
    h('a', { class: 'poster', href: `#/e/${e.id}`, 'aria-label': e.title },
      h('span', { class: 'emoji' }, EMOJI[e.kind]),
      sticker(day),
      h('span', { class: 'chip-badge' }, badge(day, e)),
    ),
    h('div', { class: 'card-body' },
      h('p', { class: 'kind' }, KIND_LABEL[e.kind], e.live ? ' · Found live — check the source' : '', e.status === 'expected' && !e.live ? ' · Expected' : ''),
      h('h3', {}, h('a', { href: `#/e/${e.id}` }, e.title)),
      h('p', { class: 'meta' }, `${formatDay(day)}${e.time ? ' · ' + formatTime(e.time) : ''}`),
      h('p', { class: 'meta' }, '📍 ', e.location),
      donatePill(e),
      // Always the same two buttons, so they line up across cards (Donate sits above).
      h('div', { class: 'row card-actions' },
        h('button', { class: `pill ${isGoing ? 'on' : 'hot'}`, onclick: () => toggleGoing(e.id) }, isGoing ? '✅ I’m going' : '🙋 I’m going'),
        h('a', { class: 'pill ghost', href: `#/e/${e.id}` }, 'Details'),
      ),
    ),
  );
}

function toggleGoing(id: string) {
  if (going.has(id)) going.delete(id);
  else going.add(id);
  save();
  rerender();
}

function list() {
  const items = forMe();
  const picker = causePicker(interests, setInterests);
  const mine = items.filter((u) => going.has(u.event.id));
  return h('main', { class: 'wrap' },
    h('section', { class: 'hero' },
      h('h1', {}, 'Your city is ', h('em', {}, 'speaking out'), '.', h('br'), 'Show up.'),
      h('p', { class: 'lede' }, 'Hearings, comment deadlines and protests in San Francisco, for the causes you care about.'),
      picker,
      h('p', { class: 'hint' }, interests.length ? `Showing ${items.length} for your picks.` : 'Search causes or places above, or browse everything.'),
    ),
    mine.length ? h('section', {}, h('h2', { class: 'sec' }, '🎉 You’re going'), h('div', { class: 'grid' }, ...mine.map((u) => card(u.event, u.day)))) : '',
    h('section', {},
      h('h2', { class: 'sec' }, 'Upcoming'),
      items.length
        ? h('div', { class: 'grid' }, ...items.map((u) => card(u.event, u.day)))
        : h('div', { class: 'empty' }, h('p', {}, 'Nothing coming up for these causes yet.'), h('a', { class: 'pill hot', href: '#/start' }, 'Host your own protest')),
    ),
    liveBox(),
  );
}

function liveBox() {
  return h('section', { class: 'panel live' },
    h('h2', { class: 'sec' }, '🔎 Find more, live'),
    h('p', {}, 'Search the web now with Tavily. Claude reads the results; code keeps only items with a real date and source.'),
    h('button', { class: 'pill hot', disabled: liveBusy, onclick: findMore }, liveBusy ? 'Searching…' : 'Search live'),
    liveStatus ? h('p', { class: 'status', role: 'status' }, liveStatus) : '',
  );
}

async function findMore() {
  liveBusy = true;
  liveStatus = 'Searching San Francisco news and city sites…';
  rerender();
  try {
    await waitFor('searchState');
    const s = await tavilySearch(liveQuery(causes));
    if (!s.ok) {
      liveStatus = s.message;
      return;
    }
    const hits = hitsFrom(s.payload);
    if (!hits.length) {
      liveStatus = 'No results came back. Try again later.';
      return;
    }
    liveStatus = `Found ${hits.length} pages. Claude is reading them…`;
    rerender();
    await waitFor('aiState');
    const r = await askClaude(extractPrompt(hits, today()), { task: 'extract' });
    if (!r.ok) {
      liveStatus = r.message;
      return;
    }
    const found = validateLiveEvents(r.text, hits, today(), allEvents());
    liveEvents = [...liveEvents, ...found];
    const shown = byInterests(upcoming(found, [], today()), interests).length;
    liveStatus = liveStatusText(found.length, shown);
  } catch {
    liveStatus = 'Live search didn’t work just now. The list below is still up to date as of Dec 12.';
  } finally {
    liveBusy = false;
    rerender();
  }
}

// ---------------- Detail ----------------
function detail(id: string) {
  const e = allEvents().find((x) => x.id === id);
  if (!e) return h('main', { class: 'wrap' }, h('div', { class: 'empty' }, h('p', {}, 'That event isn’t here anymore.'), h('a', { class: 'pill hot', href: '#/' }, 'Back to events')));
  const day = nextDay(e, today());
  const isGoing = going.has(e.id);
  return h('main', { class: 'wrap narrow' },
    h('div', { class: `invite ${THEME[e.causes[0]]}` },
      h('span', { class: 'emoji big' }, EMOJI[e.kind]),
      h('p', { class: 'kind light' }, KIND_LABEL[e.kind], ' · hosted by ', e.host),
      h('h1', { class: 'invite-title' }, e.title),
      h('p', { class: 'when' }, day ? `${formatDay(day)}${e.time ? ' · ' + formatTime(e.time) : ''}${e.weekly !== undefined ? ' · every week' : ''}` : 'This has passed'),
      h('p', { class: 'where' }, '📍 ', e.location),
      h('div', { class: 'row' },
        h('button', { class: `pill ${isGoing ? 'on' : 'white'}`, onclick: () => toggleGoing(e.id) }, isGoing ? '✅ I’m going' : '🙋 I’m going'),
        day ? h('a', { class: 'pill glass', href: calendarUrl(e, day), target: '_blank', rel: 'noopener' }, '📅 Add to calendar') : '',
      ),
    ),
    h('section', { class: 'panel' }, h('h2', { class: 'sec' }, 'What’s happening'), h('p', {}, e.summary)),
    h('section', { class: 'panel' }, h('h2', { class: 'sec' }, 'How to take part'), h('ul', { class: 'steps' }, ...e.howToJoin.map((s) => h('li', {}, s)))),
    donatePanel(e),
    e.kind !== 'protest' ? commentBox(e) : '',
    h('section', { class: 'panel src' },
      h('p', {}, 'Source: ', h('a', { href: e.sourceUrl, target: '_blank', rel: 'noopener' }, e.sourceName), e.live ? ' · Found live, not checked by a person.' : ` · Gathered ${formatDay(GATHERED_ON)}.`),
    ),
  );
}

function commentBox(e: CivicEvent) {
  const d = drafts.get(e.id) ?? { view: '', text: '', note: '', busy: false };
  drafts.set(e.id, d);
  const ta = h('textarea', {
    id: `view-${e.id}`,
    maxlength: String(MAX_VIEW),
    rows: '3',
    placeholder: 'In a sentence or two: what do you want them to do, and why does it matter to you?',
    value: d.view,
    oninput: (ev: Event) => {
      d.view = (ev.target as HTMLTextAreaElement).value;
      btn.disabled = d.busy || !d.view.trim();
    },
  });
  const btn = h('button', { class: 'pill hot', disabled: d.busy || !d.view.trim(), onclick: () => draft(e) }, d.busy ? 'Drafting…' : '✨ Draft my 2-minute comment');
  return h('section', { class: 'panel' },
    h('h2', { class: 'sec' }, '🎤 Your 2 minutes'),
    h('label', { for: `view-${e.id}` }, 'Your view (sent to Claude only when you click, never saved)'),
    ta,
    h('div', { class: 'row' }, btn),
    d.note ? h('p', { class: 'status', role: 'status' }, d.note) : '',
    d.text
      ? h('div', { class: 'draft' },
          h('pre', {}, d.text),
          h('p', { class: 'meta' }, `About ${speakingMinutes(d.text)} min spoken. Fill in the blanks, edit it so it sounds like you. Not legal advice.`),
          h('button', { class: 'pill ghost', onclick: () => void copyDraft(d) }, '📋 Copy'),
        )
      : '',
  );
}

async function copyDraft(d: { text: string; note: string }) {
  try {
    if (!navigator.clipboard) throw new Error('no clipboard');
    await navigator.clipboard.writeText(d.text);
    d.note = 'Copied.';
  } catch {
    d.note = 'Couldn’t copy here. Select the text above and copy it yourself.';
  }
  rerender();
}

async function draft(e: CivicEvent) {
  const d = drafts.get(e.id)!;
  d.busy = true;
  d.note = '';
  d.text = '';
  rerender();
  const ready = await waitFor('aiState');
  if (!ready) {
    d.text = templateComment(e, d.view);
    d.note = 'Claude isn’t available here, so this is a fill-in template.';
  } else {
    const r = await askClaude(commentPrompt(e, d.view), { task: 'comment' });
    if (r.ok && r.text.trim()) d.text = r.text.trim();
    else {
      d.text = templateComment(e, d.view);
      d.note = `${r.ok ? 'Claude sent an empty answer.' : r.message} Here’s a fill-in template instead.`;
    }
  }
  // Name and district go in here, on this device; Claude never sees them.
  d.text = fillBlanks(d.text, profile);
  d.busy = false;
  rerender();
}

// ---------------- Start your own ----------------
function currentResult() {
  return permitsFor({ place: form.place, date: form.date, people: form.people.trim() === '' ? NaN : Number(form.people), sound: form.sound, equipment: form.equipment }, today());
}

/** Once results are showing, keep them in step with the answers without rebuilding the form (keeps focus). */
function refreshResults() {
  if (form.shown) document.getElementById('permit-results')?.replaceChildren(results(currentResult()));
}

function start() {
  const res = form.shown ? currentResult() : null;
  const places: [Place, string][] = [
    ['sidewalk', '🚶 Sidewalk march or picket'],
    ['street', '🛣️ March in the street'],
    ['park', '🌳 Park or plaza (Civic Center, UN Plaza…)'],
    ['presidio', '🌲 Presidio / Crissy Field'],
  ];
  return h('main', { class: 'wrap narrow' },
    h('div', { class: 'invite g-host' },
      h('span', { class: 'emoji big' }, '📣'),
      h('h1', { class: 'invite-title' }, 'Host your own protest'),
      h('p', { class: 'where' }, 'Answer 5 questions. We’ll tell you which SF permits you likely need, who to ask, and the date to apply by.'),
    ),
    h('section', { class: 'panel' },
      h('h2', { class: 'sec' }, '1. Where?'),
      h('div', { class: 'chips' }, ...places.map(([v, label]) => h('button', { class: `chip ${form.place === v ? 'chip-on' : ''}`, 'aria-pressed': String(form.place === v), onclick: () => { form.place = v; rerender(); } }, label))),
      h('h2', { class: 'sec' }, '2. When?'),
      h('input', { type: 'date', 'aria-label': 'Date', min: today(), value: form.date, oninput: (ev: Event) => { form.date = (ev.target as HTMLInputElement).value; refreshResults(); } }),
      h('h2', { class: 'sec' }, '3. About how many people?'),
      h('input', { type: 'number', inputmode: 'numeric', min: '1', 'aria-label': 'Expected people', placeholder: 'e.g. 50', value: form.people, oninput: (ev: Event) => { form.people = (ev.target as HTMLInputElement).value; refreshResults(); } }),
      h('h2', { class: 'sec' }, '4–5. Extras'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: form.sound, onchange: (ev: Event) => { form.sound = (ev.target as HTMLInputElement).checked; refreshResults(); } }), ' 🔊 Megaphone, speakers or a mic'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: form.equipment, onchange: (ev: Event) => { form.equipment = (ev.target as HTMLInputElement).checked; refreshResults(); } }), ' ⛺ Stage, tables or tents'),
      h('div', { class: 'row' }, h('button', { class: 'pill hot', onclick: () => { form.shown = true; rerender(); } }, 'What do I need?')),
    ),
    h('div', { id: 'permit-results', 'aria-live': 'polite' }, res ? results(res) : ''),
  );
}

function results(res: ReturnType<typeof permitsFor>) {
  if (res.errors.length) return h('section', { class: 'panel warn', role: 'alert' }, ...res.errors.map((e) => h('p', {}, '⚠️ ', e)));
  return h('section', { class: 'panel', role: 'status' },
    h('h2', { class: 'sec' }, res.permits.length ? `🧾 ${res.permits.length} permit${res.permits.length > 1 ? 's' : ''} to get` : res.allClear ? '🎉 You’re good to go' : '⚠️ No permit found, but read these notes'),
    ...res.warnings.map((w) => h('p', { class: 'note' }, w)),
    ...res.permits.map((p) =>
      h('div', { class: `permit ${p.late ? 'late' : ''}` },
        h('h3', {}, p.name),
        h('p', {}, p.agency),
        h('p', { class: 'meta' }, `${p.late ? 'Apply as soon as possible' : `Apply by ${formatDay(p.applyBy)}`} (usually ${p.leadDays} days ahead)${p.cost ? ' · ' + p.cost : ''}`),
        p.note ? h('p', { class: 'meta' }, p.note) : '',
        h('a', { href: p.url, target: '_blank', rel: 'noopener' }, 'Official page'),
        h('span', { class: 'meta' }, ' · ', p.source),
      ),
    ),
    h('h2', { class: 'sec' }, 'Your checklist'),
    h('ol', { class: 'steps' }, ...res.steps.map((s) => h('li', {}, s))),
    h('p', { class: 'meta' }, 'General guidance from public city rules, not legal advice. Rules change: confirm with the agency.'),
  );
}

// ---------------- Profile (this device only) ----------------
function me() {
  const mine = upcoming(allEvents(), [], today()).filter((u) => going.has(u.event.id));
  const nameInput = h('input', {
    id: 'pf-name', type: 'text', autocomplete: 'given-name', maxlength: String(MAX_NAME), placeholder: 'e.g. Sam', value: profile.name,
    onchange: (ev: Event) => { profile = { ...profile, name: cleanName((ev.target as HTMLInputElement).value) }; save(); rerender(); },
  });
  const district = h('select', {
    id: 'pf-district',
    onchange: (ev: Event) => { profile = { ...profile, district: Number((ev.target as HTMLSelectElement).value) || 0 }; save(); rerender(); },
  },
    h('option', { value: '0' }, 'Not sure / skip'),
    ...DISTRICTS.map((n) => h('option', { value: String(n), selected: profile.district === n }, `District ${n}`)),
  );
  return h('main', { class: 'wrap narrow' },
    h('div', { class: 'invite g-host' },
      photoPicker(),
      photoNote ? h('p', { class: 'where', role: 'status' }, photoNote) : '',
      h('h1', { class: 'invite-title' }, profile.anonymous ? 'You’re anonymous' : profile.name ? `Hi, ${profile.name}` : 'Your profile'),
      h('p', { class: 'where' }, 'Saved only on this device. No account, and nothing here is sent to Claude.'),
    ),
    h('section', { class: 'panel' },
      h('h2', { class: 'sec' }, 'About you'),
      h('label', { class: 'check' },
        h('input', {
          type: 'checkbox', role: 'switch', checked: Boolean(profile.anonymous),
          onchange: (ev: Event) => { profile = { ...profile, anonymous: (ev.target as HTMLInputElement).checked || undefined }; save(); rerender(); },
        }),
        '🕶️ Stay anonymous',
      ),
      h('p', { class: 'meta' }, profile.anonymous
        ? 'On: your name and photo are hidden and left out of drafts. They stay saved on this device for when you turn this off.'
        : 'Hide your name and photo, and leave your name out of drafted comments. In California you don’t have to give your name to attend a public meeting (Gov. Code § 54953.3).'),
      h('label', { for: 'pf-name' }, 'First name (optional)'), nameInput,
      h('label', { for: 'pf-district' }, 'Supervisor district (optional)'), district,
      h('p', { class: 'meta' }, 'Used to fill “My name is ____ and I live in District ____” in your drafted comments.'),
    ),
    h('section', { class: 'panel' },
      h('h2', { class: 'sec' }, 'Your causes'),
      causePicker(interests, setInterests),
    ),
    h('section', { class: 'panel' },
      h('h2', { class: 'sec' }, `🎉 You’re going (${mine.length})`),
      mine.length
        ? h('ul', { class: 'steps' }, ...mine.map((u) => h('li', {}, h('a', { href: `#/e/${u.event.id}` }, u.event.title), ` · ${formatDay(u.day)}`)))
        : h('p', { class: 'meta' }, 'Nothing yet. Tap “I’m going” on any event.'),
    ),
    wentSection(),
    h('section', { class: 'panel' },
      h('h2', { class: 'sec' }, 'Clear my data'),
      confirmClear
        ? h('div', {},
            h('p', {}, 'Remove your photo, name, district, causes, “I’m going” list and any drafted comments from this device? This can’t be undone.'),
            h('div', { class: 'row' },
              h('button', { class: 'pill hot', onclick: () => { profile = { ...EMPTY_PROFILE }; photo = ''; causes = []; interests = []; going = new Set(); drafts.clear(); Object.assign(form, { place: 'sidewalk', date: '', people: '', sound: false, equipment: false, shown: false }); confirmClear = false; save(); rerender(); } }, 'Yes, clear it'),
              h('button', { class: 'pill ghost', onclick: () => { confirmClear = false; rerender(); } }, 'Cancel'),
            ))
        : h('button', { class: 'pill ghost', onclick: () => { confirmClear = true; rerender(); } }, 'Clear my data…'),
    ),
  );
}

function wentSection() {
  const went = wentTo(allEvents(), going, today());
  return h('section', { class: 'panel' },
    h('h2', { class: 'sec' }, `✅ You went (${went.length})`),
    went.length
      ? h('ul', { class: 'steps' }, ...went.map((e) => h('li', {}, e.title, ` · ${formatDay(e.date!)} · `, KIND_LABEL[e.kind])))
      : h('p', { class: 'meta' }, 'Events you said you’d go to move here after they happen.'),
  );
}

// ---------------- Profile photo (this device only) ----------------
function avatar(size: 'sm' | 'lg') {
  if (profile.anonymous) return h('span', { class: `avatar ${size} empty`, 'aria-hidden': 'true' }, '🕶️');
  return photo
    ? h('img', { class: `avatar ${size}`, src: photo, alt: size === 'lg' ? 'Your photo' : '' })
    : h('span', { class: `avatar ${size} empty`, 'aria-hidden': 'true' }, '👤');
}

function photoPicker() {
  const input = h('input', {
    id: 'pf-photo', type: 'file', accept: 'image/*', class: 'visually-hidden',
    onchange: (ev: Event) => {
      const file = (ev.target as HTMLInputElement).files?.[0];
      if (file) void setPhoto(file);
    },
  });
  return h('div', { class: 'photo-wrap' },
    h('label', { for: 'pf-photo', class: 'photo-btn', title: photo ? 'Change photo' : 'Add a photo' },
      avatar('lg'),
      h('span', { class: 'photo-tag' }, photo ? 'Change photo' : 'Add photo'),
    ),
    input,
    photo ? h('button', { class: 'pill glass', onclick: () => { photo = ''; photoNote = 'Photo removed.'; save(); rerender(); } }, 'Remove photo') : '',
  );
}

/** Crop to a square, shrink to 256px and keep it on this device as a small JPEG. */
async function setPhoto(file: File) {
  if (!file.type.startsWith('image/')) {
    photoNote = 'That file isn’t a picture. Try a JPEG or PNG.';
    rerender();
    return;
  }
  if (file.size > 20_000_000) {
    photoNote = 'That picture is over 20 MB. Try a smaller one.';
    rerender();
    return;
  }
  try {
    const bmp = await createImageBitmap(file);
    const { sx, sy, size } = squareCrop(bmp.width, bmp.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    canvas.getContext('2d')!.drawImage(bmp, sx, sy, size, size, 0, 0, 256, 256);
    bmp.close();
    const url = cleanPhoto(canvas.toDataURL('image/jpeg', 0.85));
    if (!url) throw new Error('bad image');
    photo = url;
    photoNote = '';
    save();
    if (cleanPhoto(device.get<unknown>('photo', '')) !== photo) photoNote = 'Your photo shows now, but this browser couldn’t save it for next time.';
  } catch {
    photoNote = 'Couldn’t read that picture. Try a JPEG or PNG.';
  }
  rerender();
}

connect();
runtime.onChange(() => {});
rerender();
