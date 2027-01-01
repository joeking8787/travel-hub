# Milestone 7 build prompt (paste into a Claude Code session)

```
Repo: joeking8787/travel-hub. Read CLAUDE.md, then
docs/superpowers/specs/2027-01-01-milestone-7-landing-and-colour-design.md.
That spec is the approved design; follow its §4 defaults unless I say otherwise.

Build it in the spec's §6 order as two PRs into main:

PR A, "Colour scheme": §3.2 tokens, §3.3 texture, accent fills, bar token,
OfflineBadge restyle, STYLING.md. Before opening it, check every screen listed
in §3.5 step 3 in dark and light at 1280px and 360px, and print preview.

PR B, "Landing page": §2 (summary.ts with unit tests, useTripImport,
BlankSlate, TripHub, cards, cover tile, templates), e2e updates and
e2e/landing.spec.ts, SPEC.md §1.2 and a MOCKUPS.md landing section.

Rules: no new dependencies, no image files, no network requests, nothing
called "Synced", no Guides tab, three tabs only, no personal data anywhere
(templates hold generic to-dos only). Stage files by name. Run npm test,
npm run build and npm run test:e2e before each PR. Tick the spec's §5
acceptance checks in each PR description. Don't merge; I will.
```
