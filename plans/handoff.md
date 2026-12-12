# Handoff — Rallyful (Dec 12, 2026)

## Done
- Party-invite UI: cause chips, invite cards (gradient poster, date sticker, emoji), "I'm going" (device only), detail invite page, Google Calendar link.
- 7 real SF items (Tavily, Dec 12). Weekly protests roll forward; past items hide.
- Comment drafter (Claude + template fallback), injection-safe prompt.
- Permit checker: sidewalk, street (parade + sound truck), park (Rec & Park), Presidio, sound, equipment, 500+, late warnings.
- Live search (Tavily → Claude → `validateLiveEvents`).
- `npm run check` and `npm run build` pass; checked in the browser at desktop and phone sizes.

## Skipped (compressed SERA)
`/code-review high`, `/init`, full break-it round, hooks. Do these after the hackathon.

## Next
- Publish as an artifact, declare `sample` + `mcp` (Tavily: `tavily_search`), test live search there. Confirm the connector's display name is "Tavily".
- Ideas: refresh bundled events on a schedule (tavily-monitor), buddy check-ins, map view, alerts.
- Event data goes stale fast: re-gather before any demo after Dec 2026.
