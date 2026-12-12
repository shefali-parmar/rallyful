# Rallyful (folder: show-up-sf)

## What it is
A civic-participation guide for San Francisco. Pick causes (Environment, Civil rights,
Housing, Policing & safety) and see upcoming SF hearings, public-comment deadlines and
protests in one place. Each item explains how to take part. Claude drafts a 2-minute public
comment from the user's own view. "Start your own" lists the real SF permits a protest
needs, where to apply and by when. "Find more" searches the web live with Tavily.

## Who it is for
San Francisco residents, including first-timers who have never spoken at a hearing or
organized a protest. Write short, plain sentences.

## Status
Hackathon prototype (built Dec 12, 2026). Event data is **real**, gathered with Tavily on
Dec 12, 2026, and bundled in `src/data/events.ts`. Every item shows its source and
"Gathered Dec 12, 2026 — check the source before you go". Permit rules in
`src/data/permits.ts` come from SF.gov, SF Rec & Park, the Presidio Trust and the ACLU; the
parade lead time comes from a 2019 city guide and is flagged as older.

## Product rules (never break these)
1. **AI understands, code decides.** Claude drafts comments and turns search results into
   event candidates. Dates, deadlines, filtering and permit answers are tested TypeScript.
2. **Every item shows its source.** Live-search items are labelled "Found live — check the
   source" and are dropped unless they pass `validateLiveEvents` (https link that appeared in
   the Tavily results, valid date within 60 days, known cause, length caps).
3. **Not legal advice.** The permit checker and every comment draft say so and point to
   SpecialEventSF@sfgov.org or the source.
4. **Privacy.** No accounts, RSVPs or attendee lists, and nothing about a user is shared with
   other people. The user's own view goes to the AI only when they click "Draft my comment",
   and is never stored. The profile (optional photo, first name, district), causes and
   "I'm going" list are saved only on this device (`device` in `runtime/claude.ts`:
   localStorage, try/catch) and checked on load (`logic/saved.ts`, `logic/profile.ts`).
   Name and district are filled into drafts by code after Claude answers; never send them
   to the AI. Login, friends or any shared data need the `user` and `db` capabilities and a
   decision from the owner first: protest attendance can be sensitive.
5. **Untrusted text** (event data, search results, AI answers, user input) is shown with
   text nodes via `h()` from `src/ui/dom.ts`, never as HTML, and passed to the AI inside tags
   with `<` and `>` replaced. Links go through `safeHref`.
6. **The app works without AI or Tavily.** `sample` or `mcp` may be null: the comment falls
   back to a template built by code, and the bundled list is always shown.

## Commands
```bash
npm run dev      # Vite on port 5175 (strictPort); "show-up-sf" in ../.claude/launch.json
npm run check    # typecheck + oxlint + vitest
npm run build    # tsc && vite build → dist/
```
After a build, `grep -l devPreview dist/assets/*.js` must find nothing.
