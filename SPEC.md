# SPEC: Offline-First Travel Planner PWA (Windows + Android)

> Companion docs: [SPEC](SPEC.md) · [WORKFLOWS](WORKFLOWS.md) · [MOCKUPS](MOCKUPS.md) · [STYLING](STYLING.md)

## PART 1: PROJECT OVERVIEW, PRIVACY & ARCHITECTURE

### 1.1 Goals & Platforms
Build a 100% offline-capable, local-first Progressive Web App (PWA) for pre-trip research, card-based itinerary planning and editing, screenshot collection, and calendar visualization.
- **Primary Platforms:** Windows PC (Edge/Chrome installed PWA) and Android (Chrome installed PWA / Add to Home Screen).
- **Hosting:** Static build deployed to a **public GitHub Pages** repository (`https://<username>.github.io/<repo>/`).
- **Pages:** Three tabs: `Research`, `Planner` and `Calendar`. All itinerary entry and editing happens in `Planner`; there is no document-style editor. A `[📄 Print]` button produces a read-only PDF backup.
- **Core Requirement:** Once loaded once on a device, the entire app—UI, fonts, icons, trip data, research notes, and pasted/uploaded screenshots—must work **100% offline** with zero network requests. The one exception is Google Drive sync (§1.4), which is off until the user connects it.

### 1.2 CRITICAL PRIVACY RULE (Public GitHub Pages)
Because the compiled site is hosted on a **public** GitHub Pages URL:
1. **NEVER hardcode personal trip data** (real names, flights, hotels, dates, addresses, or personal screenshots) into the repository source code or default bundle.
2. The public app must ship with:
   - An empty/welcome state with **"Plan a new trip"** / **"Import backup"** and starter templates that hold only generic to-dos, AND
   - A generic, fictional **"Explore demo trip (5 days)"** button for testing.
3. All real user data lives **in the browser's IndexedDB** on the user's PC/Android device and, only if they connect it, in the private app folder of their own Google Drive (§1.4).
4. Add `*.private.json` and `*.tripbundle.zip` to `.gitignore` so personal exports placed in the local repo folder are never pushed to GitHub.

### 1.3 Tech Stack & Offline PWA Configuration
- **Framework:** React 18+ with TypeScript + Vite
- **Styling:** Tailwind CSS (compiled locally—NO external CDN)
- **Icons:** `lucide-react` (bundled locally—NO external icon CDN)
- **Research note text:** CodeMirror's core packages (bundled locally), as plain text with checkboxes and badges
- **Fonts:** Native system UI font stack (NO Google Fonts `<link>` tags)
- **Local Database:** **IndexedDB** via `Dexie.js` (`dexie` + `dexie-react-hooks`). Do NOT use `localStorage` for trip data or screenshots.
- **Offline Caching:** `vite-plugin-pwa` (Workbox):
  - `registerType: 'autoUpdate'`
  - Precache all static assets (`**/*.{js,css,html,ico,png,svg,woff2,json}`)
  - Proper `navigateFallback` for the GitHub Pages subpath.
  - Configure `share_target` in `manifest.webmanifest` + Service Worker so Android users can share screenshots straight from Gallery/Notifications into the app.
- **Backup / Cross-Device Sync Bundles:** `jszip` (export/import `.tripbundle.zip` containing `trip.json` + `/screenshots/*` binary blobs between Windows PC and Android).
- **Drag & Drop + Touch Fallback:** `@dnd-kit/core` + `@dnd-kit/sortable` PLUS explicit 2-tap **"Assign to Day / Slot"** menus for Android.
- **GitHub Pages Rules:**
  - Set `base: './'` (or configurable `VITE_BASE_PATH`) in `vite.config.ts`.
  - Use **state-based or Hash routing** (never History API paths that 404 on static refresh).
  - Include `.github/workflows/deploy.yml` to build `dist/` and deploy to GitHub Pages on push to `main`.
  - Request `navigator.storage.persist()` on startup and show an `Offline Ready ✓` badge.

### 1.4 Google Drive Sync (Optional)
- **Setup:** `VITE_GOOGLE_CLIENT_ID` holds the Google OAuth **Web Client ID**, which is public: in `.env.production` for the site and `.env.local` (not committed) for `npm run dev`. Without it, the app has no sync. There is no client secret: the app must never contain one.
- **Scope:** `drive.appdata` only, a hidden folder that belongs to this app. It holds `travel-planner-data.json` (every trip, checked like a backup when read) and one `att_<id>` file per screenshot. Thumbnails are made again on each device. `settings`, `sharedInbox` and `lastBackup` stay on the device.
- **When:** about 4 seconds after the last edit, when the app comes back online or into focus, and on `Sync now`. Google's sign-in window opens only from a tap, and the access token is kept only in memory, so the user reconnects after an hour or when the app is reopened. Edits wait until then.
- **Bookkeeping:** `localStorage` keeps `lastSyncedAt`, `pendingSync` (when the latest unsent edit was made), `indexFileId` and `connected`, prefixed `travel-hub.drive.`. `src/sync/edits.ts` notices every write to a trip table; call `notAnEdit()` in a transaction that should not count.
- **Conflict:** if both sides changed, a window offers `Pull from Drive` or `Keep Local & Overwrite Drive`. Each trip about to be replaced is downloaded first as `.trip.json`, or as `.tripbundle.zip` if it has screenshots that are not in Drive.
- **Known limit:** a screenshot deleted from a trip stays in the Drive folder.

---

## PART 2: DATA MODEL (Dexie / IndexedDB Schema)
*(Note: No budgeting, pricing, or cost-tracking fields.)*

- **`trips`:** `id`, `title`, `dateRangeLabel`, `startDate`, `endDate`, `routeBreadcrumbs` (`string[]`), `updatedAt`, `lastBackup` (`{ at, kind: 'FULL' | 'TEXT' } | null`, stays on the device)
- **`parts`:** `id`, `tripId`, `order`, `title` (e.g., *"PART 2: TOKYO"*), `subtitle` (e.g., *"3 Nights"*), `color`
- **`days`:** `id`, `tripId`, `partId` (`string | null`), `date`, `endDate` (optional multi-day span), `routeLabel` (e.g., *"City B → City C"*), `order`
- **`stays` (Pure Logistics):** `id`, `tripId`, `hotelName`, `roomDetails`, `checkInDate`, `checkOutDate`, `breakfastIncluded` (`boolean`), `freeCancellationDeadline` (`string | null`), `notes`
- **`cards` (Transit, Plans, Locations, & Backlog To-Dos):**
  - `id`, `tripId`
  - `locationState`: `'SCHEDULED' | 'BACKLOG'`
  - `dayId`: `string | null` (`null` when in `'BACKLOG'`)
  - `sectionGroup`: `'TRANSIT' | 'PLANS_BOOKINGS' | 'ACTION_NOTES'`
  - `timeSlot`: `'ANYTIME' | 'MORNING' | 'AFTERNOON' | 'EVENING' | 'SUPPER_NIGHT'`
  - `exactTime`: `string | null`
  - `category`: `'TRANSIT' | 'ACTIVITY' | 'FOOD' | 'SHOPPING' | 'LODGING_LOGISTIC' | 'TODO'`
  - `title`, `subtitleOrNotes`
  - `bookingStatus`: `'NONE' | 'NOT_BOOKED' | 'BOOKED' | 'BUY_AT_VENUE' | 'PRE_ORDERED'`
  - `isCompleted`: `boolean`, `order`
- **`researchNotes` (Pre-Trip Research Scratchpads):**
  - `id`, `tripId`, `title`, `partId` (`string | null`), `linkedDayId` (`string | null`), `tags` (`string[]`), `content` (`string`, auto-saved), `promotions` (`{ line, cardId }[]`, the cards made from its lines), `isPinned` (`boolean`), `updatedAt`, `order`
- **`attachments` (Screenshots, Maps, Timetables, QR Tickets):**
  - `id`, `tripId`, `fileName`, `mimeType`, `blob` (`Blob`), `thumbnailBlob` (`Blob | null`), `caption`, `targetType` (`'DAY' | 'CARD' | 'STAY' | 'RESEARCH' | 'UNASSIGNED'`), `dayId`, `cardId`, `stayId`, `researchNoteId`, `section` (`sectionGroup | null`, the Planner cell a day's screenshot was added in), `createdAt`
- **`settings`:** `key`, `value` (which trip is open, and the desktop Planner's layout on this device)

---

## PART 6: BACKUP & IMPLEMENTATION MILESTONES
- **Portable Backups:** Export/Import `.tripbundle.zip` (`trip.json` + `/screenshots/*`) and text-only `.trip.json` (hand-written or AI-made trips in JSON, `.json` or `.txt`, import too: see `docs/import-format.md`), with `"Import as New"` or `"Replace Existing"` modes + subtle *"Last backup"* indicator.
- **PDF Backup:** `[📄 Print]` opens the browser's own print window with the full itinerary, styled by `@media print`. There is no separate preview screen, and the PDF cannot be re-imported.
- **Milestones for Claude Code:**
  1. **Foundation:** Vite + React + TS + Tailwind + `lucide-react` + `Dexie` + `vite-plugin-pwa` (including `share_target`, `base: './'`, zero CDNs, `.github/workflows/deploy.yml`).
  2. **Data & Backup:** IndexedDB schema, Demo Trip seeder, `.tripbundle.zip` / `.json` export-import.
  3. **Screenshot Engine:** Global + contextual `Ctrl+V` paste, drag-drop, Android `📷` picker, thumbnail generator, and zoomable Lightbox viewer.
  4. **Planner + Visible Backlog:** 3-tab navigation; expandable matrix on desktop and time-slot days on smaller screens, with fast inline entry, inline trip title/dates, Part, Day and route editing, Stay popover, and collapsible Backlog with drag-drop & 2-tap `[Assign ->]`.
  5. **Calendar + Print:** Weekly Calendar with Stay ribbons, Readiness Radar & Quick-Peek drawer; `[📄 Print]` full itinerary with `@media print`.
  6. **Research Hub & Mobile Polish:** Auto-saving Research scratchpads with 1-click `[→ Promote]` to Backlog/Day, Screenshot Vault sub-tab, offline verification, `44px` Android touch ergonomics.
