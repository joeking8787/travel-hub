# Travel Planner PWA

Offline-first, local-first trip planner for Windows (Edge/Chrome) and Android (Chrome), deployed as a static build to **public GitHub Pages**.

Read the relevant doc before changing code:

- `SPEC.md`: architecture, privacy rule, tech stack, Dexie data model, backup, milestones
- `WORKFLOWS.md`: UX rules, screenshot capture flows, page workflows
- `MOCKUPS.md`: desktop and Android layouts
- `STYLING.md`: color tokens, typography, touch ergonomics, lightbox

## Non-negotiable rules

### 1. Never commit personal trip data
- This repo and its site are public. Never commit `*.private.json`, `*.tripbundle.zip`, `*.trip.json`, `*.docx`, `*.pdf`, or personal screenshots.
- Never hardcode real names, flights, hotels, dates or addresses in source, tests, fixtures or docs. Ship only the empty/welcome state and the fictional Demo Trip.
- Real user data lives only in the browser's IndexedDB and, if the user connects it, the private app folder of their own Google Drive.
- `.env.production` holds the public Google Web Client ID. Never commit a client secret (`client_secret*.json`).
- Stage files by name (no `git add .` / `-A`) and check `git status` before every commit. `.gitignore` does not catch image files.

### 2. 100% offline PWA
- Zero external CDN fonts, icons, scripts or APIs. After first load, the app makes no network requests.
- One exception: Google Drive sync (`src/sync/`, `SPEC.md` §1.4). It contacts Google only after the user taps `Connect Drive`, and everything else must work without it.
- `base: './'` (or configurable `VITE_BASE_PATH`); hash or state-based routing only, never History API paths.
- Trip data and screenshots go in IndexedDB via Dexie.js, never `localStorage` (Drive's sync times and flags may be there).
- Call `navigator.storage.persist()` on startup and show the `Offline Ready ✓` badge.

### 3. No budgeting or cost tracking
- No price, cost, currency or budget fields, UI or features.

### 4. One editor: `Planner`
- Three tabs only: `Research`, `Planner`, `Calendar`. Never build an `Edit Doc` page or any Word-style document editor.
- All itinerary editing (trip, parts, days, routes, stays, cards) lives in `Planner`. `Research` may only create cards through `[→ Promote]`.
- `[📄 Print]` opens the browser's print window with the full itinerary. Never add a preview screen or editing to it.

### 5. Anti-friction guardrails (`WORKFLOWS.md` §3.1–3.2)
- Inline click-to-edit everywhere; no "Edit Mode" toggle.
- Immediate local writes with a 5-second `[Undo]` toast; no confirm dialogs (except full-trip overwrite import).
- Batch entry: `Enter` adds the item, clears the input and **keeps focus**.
- Android tap targets at least 44×44px; every drag-and-drop action has a 2-tap menu alternative.
- `Ctrl+V` and `📷` screenshot capture work on every Day, Card, Stay and Research Note.
