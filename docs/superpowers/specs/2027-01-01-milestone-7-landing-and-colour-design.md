# Milestone 7: Landing page + textured colour scheme design

Implements the new landing page from the "New UI design" mockup (two states: a blank slate and an active list of saved trips, both on a dark navy textured gradient) in the current codebase, and a method for moving every screen to the new colour scheme. `SPEC.md`, `WORKFLOWS.md`, `MOCKUPS.md`, `STYLING.md` and `CLAUDE.md` still rule; this note says what the mockup changes and what it leaves out. The mockup image itself is not in the repo; §1 describes everything in it.

**Intent:** the first screen should feel like a place to start a trip, not a settings list, and make it obvious in one glance what is coming up next.

**Goals**
1. Blank slate (no trips): a hero with one main action and two quiet ones, three starter templates, and the "stays on this device" promise.
2. Active state (one or more trips): welcome line, search, All / Upcoming / Past / Drafts filters, big cards for upcoming trips with a countdown and what is in each trip, a compact grid for past trips.
3. A new colour scheme with a textured gradient backdrop, in dark (default) and light, rolled out to every screen by changing tokens, not screens.
4. Still 100% offline, no new dependencies, no images downloaded, print still light paper.

**Non-goals:** sync, accounts, a Guides feature, a fourth tab, cover photos from the web, any change to Planner, Calendar or Research beyond colours.

---

## 1. What the mockup shows, mapped to real data

Everything on the landing page comes from IndexedDB through Dexie. Nothing is faked. Where the mockup shows something the app does not have, the "Decision" column says what to do.

### 1.1 Top bar (both states)

| Mockup | In the app today | Decision |
|---|---|---|
| Folded map logo + "Travel Planner" | `TopBar` link to `#/` with lucide `Map` | Keep. Already the way home. |
| Tabs: Trips, Research, Calendar, Guides | Research, Planner, Calendar (`NAV_ITEMS`) | **Keep the three real tabs.** No "Trips" tab (the logo is home). **Drop "Guides"**: no feature exists and `CLAUDE.md` rule 4 allows three tabs only. Note the mockup also leaves out Planner, which must stay. |
| Search box in the bar | none | **Drop from the bar.** The landing page has its own trip search (§1.3). A global search across cards and notes is a separate feature. |
| Sun icon | `ThemeToggle` | Keep, restyled only. On phones it stays on the landing page header (an e2e test checks this). |
| "Synced · Offline ready" pill | `OfflineBadge`: "Offline Ready ✓" / "Saving for offline…" / "Offline unavailable" | **Never say "Synced".** Trips live only on this device, so "Synced" would mislead. Keep the three real states, restyle as the mockup's pill with a small icon. |

### 1.2 Blank slate (no trips yet)

| Mockup | Real source / action | Decision |
|---|---|---|
| "Where to next?" | static | Build. `h1`. |
| "Plan your next journey, build itineraries, and save travel notes. Access everything offline." | static | Build, with the last sentence as "Everything works offline." |
| **Plan a new trip** (primary) | `navigate('new')` | Build. Accessible name "Plan a new trip". |
| Explore demo trip (5 days) | `addDemoTrip()` then `openTrip` + `navigate('trip')` | Build. |
| Import backup (.json) | existing file input: `.zip`, `.json`, `.txt` → `readBackup` → `ImportDialog` on conflict | Build, but label it **"Import backup"** with the hint "(.zip or .json)". The mockup says .json only, which is wrong: full backups are `.tripbundle.zip`. |
| "Get started with templates": 5-day City Break, Road Trip Route, Weekend Getaway, with emoji-style pictures | none | **Build small** (default, see §4 choice 2): each template opens New Trip prefilled and adds a few generic Backlog to-dos. Pictures become lucide icons on tinted tiles, no bitmap art. |
| "Did you know? Your trips stay on this device, available completely offline" with a padlock | today's intro line "Your trips and screenshots stay in this browser…" | Build as a static card with lucide `Lock`. This keeps the privacy promise that the current page shows. |

### 1.3 Active state (saved trips)

| Mockup | Real source | Decision |
|---|---|---|
| "Welcome back, Traveler!" | no user name stored | Build as **"Welcome back"**. No name, no account. |
| **+ New Trip** (primary, top right) | `navigate('new')` | Build. |
| *(not in mockup)* | import lives only on today's list | **Add "Import backup" as a secondary button beside New Trip.** Without it there is no way to import a second trip. The demo trip link moves to the empty slate only. |
| "Search your trips…" | `trip.title`, `trip.routeBreadcrumbs`, `trip.dateRangeLabel` | Build: case-insensitive, live, within the chosen filter. Empty result: "No trips match “x”." with a Clear button. |
| All (4) · Upcoming (2) · Past (2) · Drafts | computed from `startDate` / `endDate` against `localToday()` | Build, no new field. **Upcoming** = ends today or later (includes trips happening now). **Past** = ended before today. **Drafts** = no dates yet. All = everything. Counts in every chip, `Drafts (0)` included. |
| "Upcoming trips" section, big cards | trips in Upcoming, soonest `startDate` first, trips happening now on top | Build. |
| Card title "Demo Trip" | `trip.title` | Build. |
| "1 Feb – 5 Feb 2027 • Larkspur → Mossgate • 5 Days" | `dateRangeLabel` • route from `routeBreadcrumbs` • `countDays(start, end) + 1` | Build. Route rule: drop repeated neighbours; if it ends where it started, drop the last stop (the demo's Larkspur, Mossgate, Larkspur shows as "Larkspur → Mossgate"); more than 4 stops shows the first 3 then "+N". Missing parts are left out with their bullet. |
| Green "In 31 Days" pill | `startDate` − today | Build with the `booked` tokens: "Today", "Tomorrow", "In N days". A trip under way shows "Day 3 of 5" instead. |
| "2 Stays · 4 Backlog · 3 Notes" pills | `stays` count, `cards` with `locationState: 'BACKLOG'`, `researchNotes` count, all by `tripId` (indexed) | Build. Hide a pill whose count is 0; keep at least the Stays pill. Singular for 1 ("1 Stay"). |
| "Planning" and "12 Saved Places" pills on the second card | neither exists | **Drop.** Every card shows the same three counts. (Optional later: an amber "N to book" pill from cards with `bookingStatus: 'NOT_BOOKED'`, which the Calendar readiness strip already counts.) |
| Cover photos (mountains, Mt Fuji) | no cover images in the data model | **Generated cover tile** (default, §4 choice 3): a 64px rounded tile with a gradient from the trip's first two part colours (or a pair from `PART_COLORS` picked by hashing the trip id) and a lucide `MapPinned`. No images, works offline, nothing private shows when the screen is shared. |
| "View Itinerary" button | `openTrip(id)` + `navigate('planner')` | Build. The rest of the card (title area) opens the Trip page as today's list does, so backups and delete stay one tap away. Two sibling buttons, never a button inside a button. |
| "Recent & past trips" grid: "Sydney Weekend · Nov 2026 · 3 Days" | past trips, latest `endDate` first; month and year of `startDate` | Build as a 2-column grid (1 column under 480px). Heading **"Past trips"**. Drafts get their own small section "Drafts" above it, newest edit first, showing "No dates yet". |
| Filter panel in a right column | — | Desktop (≥1024px): right column as drawn. Phone: a horizontal chip row under the search. |

### 1.4 What stays exactly as it is
- Routing: the landing page is still the `home` route (`#/`). No new route; filters and search live in component state.
- Import flow, `ImportDialog` and its "Import as New" / "Replace Existing" choice.
- Delete and backup live on the Trip page.
- The phone theme switch stays on the landing page header.
- Trips stay only in IndexedDB. The public build ships no trip data beyond the fictional demo, and templates hold only generic to-dos.

---

## 2. Technical design

### 2.1 Files

| File | What it does |
|---|---|
| `src/pages/WelcomePage.tsx` | Becomes a thin switch: blank slate when there are no trips, the hub otherwise. Keeps the hidden file input and `ImportDialog`. |
| `src/home/useTripImport.ts` *(new)* | The import, busy and error logic lifted out of today's `WelcomePage` (`run`, `chooseFile`, `finishImport`, conflict state), shared by both states. |
| `src/home/summary.ts` *(new)* | Pure functions: `phaseOf`, `routeLabel`, `countdownLabel`, `summarise`, `filterTrips`. No Dexie, no React. |
| `src/home/summary.test.ts` *(new)* | Unit tests with a fixed `today`. |
| `src/home/useTripSummaries.ts` *(new)* | One `useLiveQuery` that reads trips and the three counts per trip. |
| `src/home/BlankSlate.tsx` *(new)* | Hero, actions, templates, "Did you know?". |
| `src/home/TripHub.tsx` *(new)* | Welcome line, New Trip / Import, search, filters, sections. |
| `src/home/TripCard.tsx`, `PastTripCard.tsx`, `TripCover.tsx` *(new)* | The two card sizes and the generated cover. |
| `src/home/templates.ts` *(new, if templates are kept)* | The three templates. |
| `src/pages/NewTripPage.tsx` | Reads `?template=` from the hash to prefill; passes starter to-dos to `createTrip`. |
| `src/trips/tripStore.ts` | `createTrip` gains an optional `backlog: string[]` (generic to-do titles). |
| `src/components/OfflineBadge.tsx`, `buttons.ts`, `TopBar.tsx`, `src/index.css`, `src/theme.ts`, `index.html` | Colour scheme (§3). |

### 2.2 Summary model

```ts
export type TripPhase = 'now' | 'upcoming' | 'past' | 'draft'

export interface TripCounts { stays: number; backlog: number; notes: number }

export interface TripSummary {
  trip: Trip
  phase: TripPhase
  days: number | null          // null for drafts
  when: string                 // dateRangeLabel, or 'No dates yet'
  month: string                // 'Nov 2026' from startDate, '' for drafts
  route: string                // 'Larkspur → Mossgate'
  countdown: string | null     // 'In 31 days' | 'Tomorrow' | 'Today' | 'Day 3 of 5' | null
  counts: TripCounts
}

export type TripFilter = 'all' | 'upcoming' | 'past' | 'drafts'

export function phaseOf(trip: Trip, today: string): TripPhase
export function summarise(trip: Trip, counts: TripCounts, today: string): TripSummary
export function filterTrips(list: TripSummary[], filter: TripFilter, query: string): TripSummary[]
```

- `phaseOf`: no `startDate` → `draft`; `endDate < today` → `past`; `startDate <= today` → `now`; otherwise `upcoming`. `today` is `localToday()` (the device's own calendar, as Calendar uses).
- Use `countDays`, `formatRange` and the UTC-safe helpers in `src/trips/dates.ts`; add a `formatMonth` there (`Nov 2026`).
- Sorting lives in `TripHub`: now, then upcoming by `startDate`; drafts by `updatedAt` descending; past by `endDate` descending.

### 2.3 Reading the counts

```ts
useLiveQuery(async () => {
  const trips = await db.trips.toArray()
  const today = localToday()
  return Promise.all(trips.map(async (trip) => summarise(trip, {
    stays: await db.stays.where({ tripId: trip.id }).count(),
    backlog: await db.cards.where({ tripId: trip.id }).filter((c) => c.locationState === 'BACKLOG').count(),
    notes: await db.researchNotes.where({ tripId: trip.id }).count(),
  }, today)))
})
```

`tripId` is already indexed on every table, so this stays fast for a family's worth of trips. Past trips don't show counts, so the builder may skip their queries. Because it is a live query, the cards update when a trip changes in another tab.

### 2.4 Templates (if kept)

```ts
export const TEMPLATES = [
  { id: 'city-break', label: '5-day city break', icon: Building2, tint: 'transit', title: 'City break', days: 5,
    backlog: ['Book a place to stay', 'Plan getting in from the airport', 'Shortlist places to eat'] },
  { id: 'road-trip', label: 'Road trip route', icon: Car, tint: 'activity', title: 'Road trip', days: 7,
    backlog: ['Sketch the route and stops', 'Book the car', 'Book stays along the way'] },
  { id: 'weekend', label: 'Weekend getaway', icon: TreePalm, tint: 'food', title: 'Weekend away', days: 2,
    backlog: ['Book a place to stay', 'Pick one thing to do each day'] },
] as const
```

A tile links to `#/new?template=city-break`. New Trip prefills the title and, once a start date is picked and the end date is still empty, fills the end date as start + `days` − 1. On save, `createTrip({ …, backlog })` adds each to-do as a `BACKLOG` card (`category: 'TODO'`, `sectionGroup: 'ACTION_NOTES'`, `timeSlot: 'ANYTIME'`, `bookingStatus: 'NONE'`) in the same transaction, then opens Planner as today. Generic text only, so nothing personal ships in the public build. Use the nearest lucide icon if a name differs in the installed version.

### 2.5 Layout

- Width: blank slate `max-w-3xl` centred; hub `max-w-6xl` with a `lg:grid-cols-[1fr_16rem]` split (list, filter panel).
- Blank slate: the hero sits in a softly lit band (`bg-surface/60`, rounded, with its own faint glow, §3.3); templates in `grid-cols-1 sm:grid-cols-3`.
- Upcoming card: title 20px semibold; meta line 14px `text-muted` with `tabular-nums`; countdown pill; a divider; count pills left, "View itinerary" (secondary button, small) right. Cover tile top right, 64px desktop, 56px phone.
- Past card: title 16px semibold, one muted line.
- Section labels follow `STYLING.md` §5.2: 11–12px bold uppercase `tracking-wider` `text-muted`.
- Phone (360px): everything stacks; buttons full width in the hero; filter chips scroll sideways; every target at least 44×44px (`FILTER_CHIP` already does this).
- Accessibility: one `h1` per state; `h2` per section; filters are `aria-pressed` buttons in a group labelled "Show trips"; the trip lists keep `aria-label`s so tests can find them; the countdown is text, never colour alone.

### 2.6 Tests

- Unit (`summary.test.ts`): each phase at its boundaries (starts today, ends today, ended yesterday, no dates); countdown strings including singular/plural and "Day N of M"; route rule (repeats, round trip, more than 4 stops, empty); filter counts; search on title, stop and date label.
- E2E: update the four tests that click "Create New Trip" and the `Your trips` checks in `e2e/trips.spec.ts` to the new names; add `e2e/landing.spec.ts`: blank slate shows "Where to next?" and the three actions; demo trip appears as an upcoming card with "In N days" and its real counts; a trip imported with past dates shows under Past; Drafts filter shows a trip with no dates; search narrows the list; template prefills New Trip and adds its Backlog to-dos; the phone theme switch is still on the landing page.
- `e2e/theme.spec.ts` keeps passing unchanged because the body's base colours stay the same (§3.2).

---

## 3. Adopting the new colour scheme

### 3.1 The method in one paragraph
Every screen already paints with semantic Tailwind tokens (`bg-surface`, `text-ink-2`, `border-line`, `bg-brand`…) defined once in `src/index.css`, with dark values under `:root:not([data-theme='light'])`. So the scheme is adopted by **changing token values, adding three new tokens, and painting the texture once behind `body`**. No screen needs a rewrite. Only two hard-coded colours exist outside the tokens (Backlog's shadow and the Lightbox backdrop), and both are dark overlays that can stay.

### 3.2 Tokens

Base backdrops stay **`#0B1120` (dark) and `#F4F6F9` (light)**: they already match the mockup's navy, and `e2e/theme.spec.ts` checks them.

**New tokens** (in `@theme`, with dark overrides):

| Token | Light | Dark | Use |
|---|---|---|---|
| `--color-accent` | `#2563EB` | `#2563EB` | Fill of primary buttons, pressed chips |
| `--color-accent-hover` | `#1D4ED8` | `#1D4ED8` | Hover of the above |
| `--color-on-accent` | `#FFFFFF` | `#FFFFFF` | Text and icons on accent |
| `--color-bar` | `#FFFFFF` | `#0E1626` | Top bar and bottom nav; also `theme-color` |

**Changed tokens** (the mockup's blue replaces indigo as the brand; see §4 choice 1):

| Token | Light now → new | Dark now → new |
|---|---|---|
| `--color-brand` (links, icons, active tab text) | `#4338CA` → `#1D4ED8` | `#A5B4FC` → `#93C5FD` |
| `--color-brand-hover` | `#3730A3` → `#1E40AF` | `#C7D2FE` → `#BFDBFE` |
| `--color-brand-soft` (active tab, tints) | `#EEF2FF` → `#EFF6FF` | `#1E1B4B` → `#172554` |
| `--color-brand-line` | `#C7D2FE` → `#BFDBFE` | `#4338CA` → `#1E40AF` |
| `--color-surface` | `#FFFFFF` (same) | `#111827` → `#131C2E` |
| `--color-drawer` | `#F8FAFC` (same) | `#0F172A` → `#0F1728` |
| `--color-hover` | `#F1F5F9` (same) | `#1E293B` → `#1C2840` |
| `--color-line` | `#E2E8F0` (same) | `#273449` → `#26344D` |
| `--color-muted` | `#64748B` → `#56657A` | `#94A3B8` (same) |

Texture tokens go in plain `:root` (they are not colours Tailwind needs utilities for):

```css
:root {
  --glow-1: rgb(37 99 235 / 0.10);
  --glow-2: rgb(99 102 241 / 0.08);
  --glow-3: rgb(14 165 233 / 0.06);
  --grain-opacity: 0.03;
}
@media screen {
  :root:not([data-theme='light']) {
    --glow-1: rgb(37 99 235 / 0.22);
    --glow-2: rgb(79 70 229 / 0.16);
    --glow-3: rgb(14 165 233 / 0.08);
    --grain-opacity: 0.05;
  }
}
```

Then: `PRIMARY_BUTTON` becomes `border-accent bg-accent text-on-accent hover:bg-accent-hover`; `FILTER_CHIP`'s pressed state uses the same three; `TopBar` and `BottomNav` use `bg-bar`; `BAR_COLORS` in `src/theme.ts` and the `theme-color` in `index.html` (meta and inline script) become `#0E1626` / `#FFFFFF`. Update `STYLING.md` §5.1 with these values in the same PR.

Print is untouched: the light values are also the paper values, and the texture is screen-only.

### 3.3 The texture, cheap and offline

Two fixed layers painted once behind everything, in `@layer base`:

```css
@media screen {
  body::before,
  body::after {
    content: '';
    position: fixed;
    inset: 0;
    z-index: -1;
    pointer-events: none;
  }
  /* Soft light pools, like the mockup's blue glow top left and bottom right. */
  body::before {
    background:
      radial-gradient(60rem 40rem at 12% 8%, var(--glow-1), transparent 60%),
      radial-gradient(50rem 36rem at 92% 72%, var(--glow-2), transparent 60%),
      radial-gradient(40rem 28rem at 85% 0%, var(--glow-3), transparent 55%);
  }
  /* Fine grain, so the gradient doesn't band and the page feels like paper. */
  body::after {
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
    background-size: 160px 160px;
    opacity: var(--grain-opacity);
  }
}
```

Why this way:
- **Offline and tiny:** the noise is an inline SVG data URI (about 300 bytes) inside the CSS bundle, which the service worker already precaches. No image file, no request.
- **Cheap:** `position: fixed` layers are composited once and never repaint on scroll. The browser rasterises the 160px noise tile once and repeats it. Avoid `background-attachment: fixed` (janky on Android) and avoid `backdrop-filter` on large areas.
- **Readable:** cards, sheets, dialogs, the Planner matrix, sticky headers and the Backlog tray stay **opaque** (`bg-surface` / `bg-drawer`), so text never sits on grain. Only page-level headings and the blank-slate hero band (`bg-surface/60`) sit over the texture, and their contrast was checked against the brightest glow (§3.4).
- The landing hero may add one extra local glow (`radial-gradient` on the hero band itself). Nothing animates.

**Preferences and fallbacks**
- `@media (prefers-reduced-transparency: reduce), (prefers-contrast: more)`: hide both layers (`display: none`), leaving the flat base colour.
- `prefers-reduced-motion`: nothing in the scheme moves. If a later change animates the glow, guard it with `@media (prefers-reduced-motion: no-preference)`.
- `forced-colors: active`: hide both layers; system colours take over.
- Print: the layers sit inside `@media screen`, so paper stays plain white.

### 3.4 Contrast targets

WCAG 2.2 AA: 4.5:1 for body text, 3:1 for large text (≥24px, or ≥18.7px bold), UI borders that carry meaning and focus rings. Values checked for this note:

| Pair | Ratio |
|---|---|
| Dark ink `#F1F5F9` on surface `#131C2E` | 15.5 |
| Dark ink-2 `#CBD5E1` on surface | 11.5 |
| Dark muted `#94A3B8` on surface / on backdrop / on brightest glow (`≈#1A2C55`) | 6.6 / 7.3 / 5.3 |
| Dark brand `#93C5FD` on surface / on brand-soft | 9.4 / 8.2 |
| White on accent `#2563EB` / on hover `#1D4ED8` | 5.2 / 6.7 |
| Dark booked `#6EE7B7` on booked-soft (countdown pill) | 9.7 |
| Light brand `#1D4ED8` on white / on brand-soft | 6.7 / 6.2 |
| Light muted **`#56657A`** on backdrop / on brightest light glow (`≈#E3EBF9`) / on white | 5.5 / 5.0 / 5.9 |

Light muted moves from `#64748B` to `#56657A` because the old value is only 4.4:1 on the backdrop and 4.0:1 under the glow. Borders (`line`) are decorative and don't need 3:1; anything that needs a visible edge (inputs, pressed chips) uses `line-strong` or the accent. Focus rings stay `2px solid var(--color-brand)`.

Filled buttons use white on `#2563EB` in **both** themes. Today's dark primary button is dark text on light indigo; the mockup's white-on-blue needs the new `accent` / `on-accent` pair, which is why `brand` (for text) and `accent` (for fills) are split.

### 3.5 Rolling it across existing screens

1. **Tokens + texture** (`index.css`, `theme.ts`, `index.html`, `STYLING.md`). Every screen picks it up at once.
2. **Fills**: `buttons.ts` (primary, filter chip), `TopBar` / `BottomNav` to `bg-bar`, `OfflineBadge` restyle.
3. **Sweep each screen in both themes** at 1280px and 360px, and fix only what looks wrong:
   - Landing / New trip / Trip page / Shared files.
   - Planner: matrix column tints (`*-soft`, `*-line`, `*-ink`) on the new surface, Backlog tray, day navigator, drag indicators.
   - Calendar: stay ribbons, readiness strip, day peek.
   - Research: note list chips, editor badges and checkboxes, Screenshot Vault.
   - Overlays: Toast, Sheet, ImportDialog, Lightbox (stays dark in both themes).
   - Print preview: still light, no texture.
4. **Watch-outs:** Transit's sky blue (`#38BDF8` dark) sits nearer the new brand blue than it did to indigo; transit cards keep their left stripe and icon, so they stay distinct, but check the Planner's Transit column header next to an active tab. Any future colour goes in as a token first, never a hex in a component.

---

## 4. Open choices (with suggested defaults)

1. **Brand colour.** Default: switch to the mockup's blue (`#2563EB` fills, `#1D4ED8` / `#93C5FD` text). Alternative: keep indigo and use the mockup only for the backdrop and layout.
2. **Templates.** Default: build them small (prefill New Trip + 2–3 generic Backlog to-dos). Alternative: drop the row until there is a real template feature.
3. **Cover images.** Default: generated colour tile from part colours. Alternative (later): let a trip use one of its own screenshots as its cover, which needs a `coverAttachmentId` field, a Dexie version bump, and backup and `docs/import-format.md` changes.
4. **Guides tab and top-bar search.** Default: drop both (rule 4; no feature behind them).
5. **"Synced".** Default: never shown; the pill keeps the real offline states.
6. **Drafts.** Default: a draft is a trip with no dates. No new field.
7. **Shipping.** Default: two PRs. PR A = colour scheme (§3.5 steps 1–2), PR B = landing page, so the scheme can be checked on every screen before the new page lands.

---

## 5. Acceptance checks

- [ ] With no trips, `#/` shows "Where to next?", **Plan a new trip**, **Explore demo trip (5 days)**, **Import backup** (accepts `.zip`, `.json`, `.txt`), the templates row (if kept) and the "Did you know?" card.
- [ ] With trips, `#/` shows "Welcome back", **New Trip**, **Import backup**, search, and filter chips whose counts add up (All = Upcoming + Past + Drafts).
- [ ] The demo trip shows under Upcoming with its real date range, "Larkspur → Mossgate", "5 days", an "In N days" countdown that matches the calendar, and its real Stays / Backlog / Notes counts.
- [ ] A trip happening today shows "Day N of M" at the top of Upcoming. A trip that ended yesterday shows under Past with "Mon YYYY · N days". A trip with no dates shows under Drafts.
- [ ] Search finds trips by title, stop name and date text, and says so when nothing matches.
- [ ] "View itinerary" opens Planner for that trip; the rest of the card opens the Trip page.
- [ ] Nothing says "Synced"; there is no Guides tab; the three tabs are Research, Planner, Calendar.
- [ ] Dark (default) and light both show the textured gradient behind the page; cards are opaque; print is plain white with dark text.
- [ ] Text contrast meets the §3.4 table in both themes; all touch targets are at least 44×44px at 360px wide.
- [ ] With reduced transparency or more contrast requested, the texture is gone and the page is flat.
- [ ] No network requests after first load (DevTools offline reload works); no new dependencies; no image files added.
- [ ] `npm test`, `npm run build` and `npm run test:e2e` pass; `e2e/theme.spec.ts` unchanged and passing.
- [ ] `STYLING.md`, `SPEC.md` §1.2 (button names) and `MOCKUPS.md` (new landing section) are updated.

## 6. Build order

1. Tokens and texture (§3.2–3.3), `STYLING.md`. Check every screen in both themes.
2. Accent fills, bar token, `OfflineBadge` restyle. → **PR A**.
3. `summary.ts` + unit tests, `formatMonth` in `dates.ts`.
4. `useTripImport` extracted from `WelcomePage` (no visible change; existing e2e still green).
5. Blank slate.
6. Active state hub, cards, cover tile, filters, search.
7. Templates (if kept): `templates.ts`, New Trip prefill, `createTrip({ backlog })`.
8. E2E updates and `landing.spec.ts`; `SPEC.md`, `MOCKUPS.md` updates. → **PR B**.
