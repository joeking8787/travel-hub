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
5. **Logical Left-to-Right Funnel:** `Research` → `Planner` → `Calendar`.
6. **One Place to Edit the Itinerary:** Trip details, Parts, Days, Stays and Cards are edited only in `Planner`. (`[→ Promote]` in `Research` can create a Card, which is then edited in `Planner`.) `Calendar` and the printout are read-only views of the same data.
7. **Navigation:** Desktop top bar: `Research` | `Planner` | `Calendar`, plus a `[📄 Print]` utility button in the header. Android bottom bar: `Research` | `Planner` | `Calendar` | `[+ Capture]`, with `[📄]` in the top header.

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
- **Page 2 — `Planner` (all itinerary input and editing):**
  - **Desktop 3-pane workspace:** Left slim Day Navigator | Center Time-Slot Canvas (`Transit & Logistics`, `Morning`, `Afternoon`, `Evening`, `Supper / Night`, `Day Actions`) | Right **Persistent Backlog Drawer** (always visible!). Empty slots collapse to slim `+ Add or drop here` strips.
  - **Android:** Top horizontal Day Pill Strip with a `[☰ Days]` button opening the **Day Selector Sheet** | Center stacked Day slots | Bottom **Swipe-Up Backlog Tray (`▲ Backlog • N`)** above the bottom nav bar.
  - **`[1-Day | All Days]` Toggle:** `1-Day` focuses on the selected day. `All Days` scrolls smoothly through every day in the trip, and choosing a day in the navigator scrolls to it. Editing works the same in both.
  - **Trip, Parts & Days:** The Day Navigator (PC) / Day Selector Sheet (Android) holds the inline Trip Title and Dates editor, plus `[+ Part]` and `[+ Day]` to add, rename and remove Parts and Days.
    - Changing the **start date** moves every day and stay with it. Cancellation deadlines stay put; a toast says to recheck bookings.
    - Changing the **end date** adds empty days, or removes days from the end. Items on removed days go to the Backlog, their screenshots become unassigned, and stays that no longer fit are shortened or removed.
    - `[+ Day]` adds a day at the start or end, and only the first or last day can be removed, so dates never have gaps.
    - `[+ Part]` starts a Part at the selected day, up to the next Part. Removing a Part keeps its days.
  - **Day Header:** Date, inline editable route (`City A -> City B`), `🏨 STAY` banner, `📷` and the Day Screenshots Strip.
  - **Stay Popover (PC) / Drawer (Android):** Clicking the `🏨 STAY` banner, or `[+ Add Stay]` on a day without one, creates or edits a stay: hotel name, check-in/out dates, rooms, breakfast, cancellation deadline, notes and stay screenshots. A multi-night stay is one record, shown on every night it covers.
  - **Fast Inline `[+]` Entry:** Every slot has a `[+]` that opens an input in place. `Enter` saves the card, clears the input and keeps focus for the next one. A time typed first (`14:00 Museum`) sets the card's exact time. The time decides the slot, so it moves to `Afternoon` even if typed under `Morning`. Within a slot, timed cards come first, in time order; the rest can be reordered by dragging or with `Move up` / `Move down`.
  - **`Anytime` Strip:** Shown only on days that have plans with no time of day.
  - **Cards:** 1-click inline title edit, 1-click booking status cycling (`None` → `Not Booked` → `Booked` → `Buy at Venue` → `Pre-Ordered`), 1-click slot change, `📷` attach, and `[←]` return to Backlog.
- **Page 3 — `Calendar`:**
  - Top **Readiness Radar Strip**: `🔴 X Not Booked` • `⏰ Upcoming Cancellation Deadlines` • `📷 X Offline Screenshots`.
  - Desktop: 7-column (`Mon–Sun`) grid with continuous multi-day **Stay Ribbons** spanning check-in to check-out nights, key event pills, unbooked dots, and `📷 N` badges. Clicking a day opens a **Quick-Peek Slide-Over Drawer** with `[Open in Planner]`.
  - Android: Clean vertical **Agenda Week Cards** preserving Stay bars and badges.
- **Utility — `[📄 Print]`:**
  - Opens the browser's print window directly; its own preview is the only preview.
  - Prints the full itinerary, whichever page is open: trip header, then each Part and Day with its stay, transit, plans, actions, notes and screenshot thumbnails. `@media print` uses light colors, hides all app controls and avoids splitting a day across pages.
