# Rallyful (folder: show-up-sf)

**Your city is speaking out. Show up.**

A party-invite-style guide to civic action in San Francisco. Pick your causes and see upcoming
hearings, public-comment deadlines and protests as bold invite cards. Each one explains how to
take part. Claude drafts a 2-minute public comment from your own view. "Host a protest" lists
the SF permits you likely need, who issues them and when to apply. "Search live" uses
Tavily to find new events.

## How Claude and Tavily are used
| Feature | Who does what |
|---|---|
| Event list | Real items gathered with Tavily on Dec 12, 2026; code filters, dates and sorts them |
| Draft my comment | Claude (`claude-opus-5-5`, low effort) writes it; code builds a fill-in template if AI is off |
| Search live | Tavily (viewer's connector, via the artifact `mcp` capability) finds pages; Claude (`claude-opus-5-5`, medium effort) pulls out events; code keeps only items with an https source from the results, a valid date within 60 days and a known cause |
| Host a protest | Code only: rules from SF.gov, the Entertainment Commission, the 2019 SF Outdoor Event Guide and the Presidio Trust |

## Profile (`#/me`, the photo circle at top right)
- Optional photo, first name and supervisor district; your causes; "You're going"; "You went"
  (past events you marked); and "Clear my data" (asks first).
- The name and district fill the "____" blanks in a drafted comment on the device, after
  Claude answers. Claude never sees them.
- The photo is cropped to a 256px square JPEG (a few KB) and saved only on the device.
- Code: `src/logic/profile.ts` (cleaning, blank filling, photo checks), `wentTo` in
  `src/logic/events.ts`; tests in `profile.test.ts` and `logic.test.ts`.

## Privacy and safety
No accounts, RSVPs or guest lists. Your profile, photo, causes and "I'm going" list are saved only
on this device; nothing about you is shared with other people. Your view goes to Claude only when
you click Draft, and isn't stored. Saved data is checked on load (`src/logic/saved.ts`), so a bad
value can't break the app. All outside text is shown as plain text. Not legal advice.

## Run it
```bash
npm install
npm run dev      # http://localhost:5175
npm run check    # type check, lint, 89 tests
npm run build    # dist/ (relative paths)
```
In `npm run dev`, Claude and Tavily answers are dev-preview placeholders. The real AI and live
search work once the page is published as a Claude artifact with `sample` and `mcp`
(server "Tavily", tool `tavily_search`) declared.

## Map (`#/map`)
An Apple-Maps-style map of every upcoming protest, hearing, ordinance and comment deadline.
- Code: `src/map/` (`mapView.ts` screen, `basemap.ts` SVG base map, `venues.ts` place lookup,
  `group.ts` one pin per place, `sheet.ts` place card, `map.css` look; tests in `map.test.ts`).
- No tiles or network: SF is drawn from `src/map/geo/sf.topo.json` (~1.6 MB), built from
  DataSF open data (public domain, PDDL): Analysis Neighborhoods (land + labels), RPD Parks,
  Streets – Active. Rebuild with `scripts/build-geo.sh <folder of raw GeoJSON>` (URLs in the script).
- New venue? Add it to `VENUES` in `src/map/venues.ts` with checked coordinates. Events whose
  location matches no venue (online, "check the agenda") are listed under the map.
- Light and dark styles follow the device setting.
