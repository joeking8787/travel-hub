# WORKFLOWS: UX Principles & Page Workflows

> Companion docs: [SPEC](SPEC.md) · [WORKFLOWS](WORKFLOWS.md) · [MOCKUPS](MOCKUPS.md) · [STYLING](STYLING.md)

## PART 3: UX PRINCIPLES & WORKFLOWS

### 3.1 Foundational UX Rules (Anti-Friction Guardrails)
1. **Direct Manipulation First:** Never force an "Edit Mode" toggle before typing or checking a box. Inline click-to-edit everywhere.
2. **Optimistic Local Writes + Undo Toast:** Immediate IndexedDB writes (`<16ms`). Removals/moves execute immediately with a 5-second `[Undo]` toast—no blocking *"Are you sure?"* dialogs (except full-trip overwrite import).
3. **Zero Focus Loss on Batch Entry:** In quick-add inputs (`+ Add to Backlog...` or bullet entry), pressing `Enter` adds the item, clears the input, and **keeps cursor focus in the input**.
4. **Dual-Modality Parity:**
   - **Windows PC:** `Ctrl+V` pastes screenshots anywhere; hover reveals secondary actions; drag-and-drop works smoothly.
   - **Android:** Primary navigation and capture sit in the **bottom thumb zone**; all tap targets `>= 44×44px`; every drag-and-drop action has a **2-tap menu alternative**.
5. **Logical Left-to-Right Funnel:** `Research` → `Day Planner` → `Edit Doc` → `Calendar`.

### 3.2 Universal Screenshot Capture Loop (PC `Ctrl+V` & Android `📷`)
1. **Windows Contextual `Ctrl+V` (1 Step):** When focused/hovering inside a specific Day, Card, Stay, or Research Note, pressing `Ctrl+V` saves the clipboard image directly to that target in IndexedDB, renders its thumbnail immediately, and shows a toast (`"Attached to Thu 14 Jan • Card [Change Target]"`).
2. **Windows Global `Ctrl+V` (2 Steps):** Pressing `Ctrl+V` anywhere else opens a fast **"Save Pasted Screenshot"** modal with image preview, auto-focused **Caption** input, and pre-defaulted `[Day ▾]` + optional `[Card / Stay / Research Note ▾]`. Hitting `Enter` saves immediately.
3. **Drag-and-Drop Files:** Dropping image/PDF files from File Explorer onto any Day, Card, or Note attaches them immediately.
4. **Android `📷` Quick-Tap (2 Taps):** Every Day Header, Card, Stay Banner, and Research Note has a `📷` button opening the native multi-select photo/file picker (`accept="image/*,application/pdf"`).
5. **Android OS Share Sheet (`share_target`):** Sharing a screenshot from Android Gallery/Notifications → *Travel Planner* opens an **"Assign Shared Screenshot"** sheet (`Pick Day` + optional `Card/Note` + `Caption`).
6. **Offline Lightbox Viewer:** Clicking any thumbnail opens a full-screen viewer with scroll/pinch zoom, pan, `←` / `→` cycling, inline caption edit, `[Move to Day/Card]`, and `[Delete (with Undo)]`. Store lightweight thumbnails (`~300px` wide) for smooth scrolling while preserving full-res originals in `blob` so small timetable text stays sharp.

### 3.3 Page Workflows
- **Page 1 — `Research`:**
  - Two sub-tabs: `📝 Research Notes` and `🖼️ Screenshot Vault`.
  - Instant auto-save (`200ms` debounce); supports `- ` bullets & `[] ` checkboxes; `Ctrl+V` / `📷` drops screenshots into the note's strip without stealing text cursor focus.
  - **1-Click Promote:** Hovering any line (PC) or tapping `[→ Promote]` in the sticky keyboard toolbar (Android) converts a research snippet directly into a `Backlog Idea`, `Backlog To-Do`, or `Scheduled Day Card` (`Morning / Afternoon / Evening / Transit`) and marks the source line with a subtle `↗ Scheduled` badge.
  - **Screenshot Vault:** Grid of all trip screenshots filterable by `All`, `Unassigned (!)`, `By Day`, `Research`, with quick `[Assign to Day/Card]`.
- **Page 2 — `Day Planner`:**
  - Desktop 3-pane workspace: Left slim Day Navigator (`1-Day` or `3-Day` view) | Center Time-Slot Canvas (`Transit & Logistics`, `Morning`, `Afternoon`, `Evening`, `Supper / Night`, `Day Actions`, plus `Stay` pill & `Day Screenshots Strip`) | Right **Persistent Backlog Drawer** (always visible!). Empty slots collapse to slim `+ Add or drop here` strips.
  - Android: Top horizontal Day Pill Strip | Center stacked Day slots | Bottom **Swipe-Up Backlog Tray (`▲ Backlog • N`)** above the bottom nav bar.
  - Cards support 1-click inline title edit, 1-click booking status cycling (`None` → `Not Booked` → `Booked` → `Buy at Venue` → `Pre-Ordered`), 1-click slot change, `📷` attach, and `[←]` return to Backlog.
- **Page 3 — `Edit Doc` (Word Document Twin):**
  - Centered `860px` two-column document (`22%` Date & Route | `78%` Stay / Transit / Plans & Bookings / Action & Notes / Screenshots), collapsible `PART` banners, click-to-edit inline text, `Enter` to add next bullet, smart time prefix detection (`Morning:`, `14:00`), and `@media print` CSS for crisp PDF export.
- **Page 4 — `Calendar`:**
  - Top **Readiness Radar Strip**: `🔴 X Not Booked` • `⏰ Upcoming Cancellation Deadlines` • `📷 X Offline Screenshots`.
  - Desktop: 7-column (`Mon–Sun`) grid with continuous multi-day **Stay Ribbons** spanning check-in to check-out nights, key event pills, unbooked dots, and `📷 N` badges. Clicking a day opens a **Quick-Peek Slide-Over Drawer** with `[Open in Day Planner]` and `[Open in Edit Doc]`.
  - Android: Clean vertical **Agenda Week Cards** preserving Stay bars and badges.
