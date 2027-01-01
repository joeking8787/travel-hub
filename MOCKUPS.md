# MOCKUPS: Desktop & Android Visual Layouts

> Companion docs: [SPEC](SPEC.md) · [WORKFLOWS](WORKFLOWS.md) · [MOCKUPS](MOCKUPS.md) · [STYLING](STYLING.md)

## PART 4: VISUAL MOCKUPS (Generic Sample Labels)

### 4.0 Landing page (`#/`, also behind the logo)
No trips yet (PC and Android; on a phone everything stacks and `☀️ / 🌙` is in the corner of the first box):
```text
+---------------------------------------------------------------------+
|                           Where to next?                            |
|      Plan your next journey, build itineraries, and save travel     |
|                notes. Everything works offline.                     |
|                     [ + Plan a new trip        ]                    |
|                     [ Explore demo trip (5 days) ]                  |
|                     [ Import backup (.zip or .json) ]               |
+---------------------------------------------------------------------+
| GET STARTED WITH TEMPLATES                                          |
| [ 5-day city break ]   [ Road trip route ]   [ Weekend getaway ]    |
+---------------------------------------------------------------------+
| 🔒 Did you know? Your trips stay on this device, available          |
|    completely offline.                                              |
+---------------------------------------------------------------------+
```

With trips (Desktop). On a phone the filters are a row that scrolls sideways under the search:
```text
+---------------------------------------------------------------------------------------------------+
| Welcome back                                                       [Import backup] [+ New Trip]   |
| [🔍 Search your trips...                                          ] | SHOW TRIPS                  |
|                                                                     | [All (4)*] [Upcoming (2)]   |
| UPCOMING TRIPS                                                      | [Past (1)] [Drafts (1)]     |
| +-----------------------------------------------------------------+ |                             |
| | Sample Trip                                             [cover] | |                             |
| | 11 Jan – 26 Jan 2027 • City A → City B • 16 days                | |                             |
| | (In 31 days)                                                    | |                             |
| |-----------------------------------------------------------------| |                             |
| | (2 Stays) (4 Backlog) (3 Notes)                [View itinerary] | |                             |
| +-----------------------------------------------------------------+ |                             |
| DRAFTS                                                              |                             |
| [ Someday · No dates yet       ]                                    |                             |
| PAST TRIPS                                                          |                             |
| [ Sample Weekend               ]  [ Sample Week                 ]   |                             |
| [ Nov 2026 · 3 days            ]  [ Jun 2026 · 7 days           ]   |                             |
+---------------------------------------------------------------------------------------------------+
```
- A card opens the trip's own page (backups, delete); `View itinerary` opens it in `Planner`.
- A trip under way comes first and shows `Day 3 of 5`. Upcoming trips are soonest first, past ones latest first, and drafts (trips without dates) newest edit first.
- A template opens New Trip filled in, and adds its generic to-dos to the Backlog.

### 4.1 `Research` (Desktop)
```text
+---------------------------------------------------------------------------------------------------+
| [Trip: Sample Trip v]  |  [Research*] [Planner] [Calendar]  | [📄 Print] [📷] [✓Offline]          |
+---------------------------------------------------------------------------------------------------+
| Sub-view:  ( 📝 Research Notes )   ( 🖼️ Screenshot Vault [12] )                                    |
+-------------------------------+-------------------------------------------------------------------+
| LEFT RAIL (260px)             | MAIN SCRATCHPAD EDITOR (Auto-saves on keystroke • "Saved ✓")      |
| [🔍 Search research...      ] |                                                                   |
| [All] [Tokyo] [Kyoto] [Train] | Title: City Transit & IC Card Notes                  [📌 Pin] [🗑] |
|                               | City/Part: [Tokyo v]   Tags: [Transit x] [IC Card x] [+ tag]      |
| [+ New Research Note]         |-------------------------------------------------------------------|
|                               | - Pick up physical IC card at Airport terminal machine            |
| > 📌 City Transit & IC Card   |   -> [↗ Scheduled: Tue 12 Jan]                                    |
|   Tokyo • 2📷 • 2m ago        | - Luggage forwarding counter closes 18:00 at hotel  [→ Schedule]    |
|                               | - [ ] Check limousine bus timetable vs train                      |
|   Kyoto Food & Matcha Spots   |-------------------------------------------------------------------|
|   Kyoto • 4📷 • 1h ago        | ATTACHED SCREENSHOTS (Ctrl+V anywhere here, or drag files)  [+ 📷]|
|                               | [thumb1: IC Map]   [thumb2: Exit B2]   [ Ctrl+V / Drop File Here ]|
+-------------------------------+-------------------------------------------------------------------+
```

### 4.2 `Planner` (Desktop Matrix, Stacked Days & Android Pull-Up Tray)
Desktop (>= 1024px), expanded. Every active category is a column, and the headings stay in view:
```text
+---------------------------------------------------------------------------------------------------+
| [Trip: Sample Trip v]  |  [Research] [Planner*] [Calendar]  | [📄 Print] [📷] [✓Offline]          |
+---------------------------------------------------------------------------------------------------+
| Sample Trip ✎                                  ● 4 booked  ● 3 to-do  ● 0 done | BACKLOG • 8  [>|]|
| [📅 11 – 26 Jan · Dates, parts & days]                                         | [+ Add an idea ] |
| +----------------------------------------------------------------------------+ | [All][To-Do][!]  |
| | [🔍 Search...] [All*|PART 1|PART 2] [☑ Action items only]                  | |------------------|
| |   [🛏 Stay own column*] [Transit*] [Plans & Bookings*] [Action / Notes*]   | | Luggage forward. |
| |                                          [Consolidate All] [Compact]       | |      [Assign ->] |
| +----------------------------------------------------------------------------+ |------------------|
| | DAY / ROUTE | 🛏 STAY      | ✈ TRANSIT       | PLANS & BOOKINGS | ACTION / | | Salt bread       |
| |             |              |                 |                  | NOTES    | |      [Assign ->] |
| |-------------+--------------+-----------------+------------------+----------| |------------------|
| | v PART 2: CITY B ✎  3 Nights  (3 days)                          Collapse   | |                  |
| |-------------+--------------+-----------------+------------------+----------| |                  |
| | Tue 12 Jan  | Sample Hotel | [✈ 08:05 Flight | ● Explore area   | [☐ Pick  | |                  |
| | 📍 A → B    | (2 rooms)    |    [Booked]   ] | ● [Dinner] Sushi |  up IC   | |                  |
| | [thumb]     | [Night 1 of  | [🚕 15:35 Taxi  |                  |  cards]  | |                  |
| |             |  3]          |    [Booked]   ] | + Add...     [📷]|          | |                  |
| |-------------+--------------+-----------------+------------------+----------| |                  |
| | Thu 14 Jan  | Sample Hotel | No transit      | ● [Morning] Mkt  | [☐ NOT   | |                  |
| | 📍 City B   | [Night 3 of  | scheduled       | ● [Afternoon]    |  BOOKED  | |                  |
| |             |  3]          |                 |   14:00 Exhibit  |  Luggage | |                  |
| |             |              |                 |   [Booked]       |  forward]| |                  |
| +----------------------------------------------------------------------------+ |                  |
| |                                  [+ Day]                                   | |                  |
+---------------------------------------------------------------------------------------------------+

- `+ Add...` and the cell's [📷] show when the cell is pointed at or focused.
- A card's [Status] [📷] [←] [⋯] show just above it when it is pointed at or focused.
- The Backlog closes to a slim strip at the right edge: [|<] BACKLOG (8).
```

Stay inside Day (the `Stay` toggle off):
```text
| DAY · ROUTE · STAY      | ✈ TRANSIT          | PLANS & BOOKINGS              | ACTION / NOTES    |
|-------------------------+--------------------+-------------------------------+-------------------|
| Tue 12 Jan              | [✈ 08:05 Flight    | ● Explore area                | [☐ Pick up IC     |
| 📍 City A → City B      |    [Booked]      ] | ● [Dinner] Sushi              |  cards          ] |
| ----------------------- |                    |                               |                   |
| 🛏 STAY                 |                    |                               |                   |
| Sample Hotel (2 rooms)  |                    |                               |                   |
```

Consolidated (`[Consolidate All ⇄ Expand Columns]`). All categories share one column:
```text
| DAY / ROUTE        | ITINERARY                                                                    |
|--------------------+------------------------------------------------------------------------------|
| Tue 12 Jan         | STAY         Sample Hotel (2 rooms) • Breakfast  [Night 1 of 3]              |
| 📍 City A → City B |------------------------------------------------------------------------------|
|                    | TRANSIT      [✈ 08:05 Flight [Booked]]  [🚕 15:35 Taxi [Booked]]             |
|                    |------------------------------------------------------------------------------|
|                    | PLANS        ● Explore area                                                  |
|                    |              ● [Dinner] Sushi                                                |
|                    |------------------------------------------------------------------------------|
|                    | ACTIONS      [☐ Pick up IC cards]                                            |
|                    |------------------------------------------------------------------------------|
|                    | SCREENSHOTS  [thumb] [thumb]                                                 |
```

```text
Stay popover (opens beside the Stay cell, or from the 🏨 STAY banner or [+ Add stay]):
+------------------------------------------------+
| 🏨 Sample Hotel                            [x] |
| Check-in [Tue 12 Jan]   Check-out [Fri 15 Jan] |
| Rooms    [2 rooms                            ] |
| [x] Breakfast included                         |
| Free cancellation until [Thu 31 Dec]           |
| Notes    [                                   ] |
| 📷 [thumb] [+ 📷 / Ctrl+V]       [🗑 Remove]   |
+------------------------------------------------+

Android (< 768px). A tablet (768–1023px) shows the same days with the Day Navigator at the left:
+-----------------------------------+
| Sample Trip              [📄] [✓] |
+-----------------------------------+
| [☰ Days] [Tue 12] [Wed 13] [Thu*] | <-- Horizontal Day Pill Strip
+-----------------------------------+
| [1-Day* | All Days]               |
| 📅 Thu 14 Jan              [+ 📷] |
| City A -> City B ✎                |
| 🏨 Sample Hotel > [thumb] [thumb] | <-- Tap opens the Stay drawer
| 🌅 MORNING                    [+] |
| | 🛍️ Market & Arcade [None v][📷] |
| ☀️ AFTERNOON                  [+] |
| | 🎟️ 14:00 Exhibit [Booked v][📷] |
| ☑️ DAY ACTIONS                [+] |
| [ ] Print tickets                 |
+-----------------------------------+
| ▲ BACKLOG (8 items)  [+ QuickAdd] | <-- Swipe-up tray (stays over bottom 55%)
+-----------------------------------+
| [Research][Planner*][Calendar][+] | <-- 60px Bottom Nav; [+] is Capture
+-----------------------------------+

Android Day Selector Sheet (opens from [☰ Days]):
+-----------------------------------+
| Sample Trip ✎   11 – 26 Jan ✎ [x] |
| PART 1: TRANSIT ✎                 |
|   Mon 11  Airport             (2) |
| PART 2: CITY B ✎                  |
|   Tue 12  City A -> City B    (4) |
| > Thu 14  City B              (4) |
| [+ Part]                  [+ Day] |
+-----------------------------------+
```

### 4.3 `Calendar` (Desktop Grid + Stay Ribbons)
```text
+---------------------------------------------------------------------------------------------------+
| READINESS RADAR:  [🔴 2 Not Booked]   [⏰ CXL Cutoff: Resort A (Dec 31)]   [📷 14 Offline Images]  |
+---------------+---------------+---------------+---------------+---------------+----------+--------+
|   MON 11      |   TUE 12      |   WED 13      |   THU 14      |   FRI 15      |  SAT 16  | SUN 17 |
| [🏨 Airport ] | [🏨========= Sample Hotel B ==============] | [🏨=== Resort C =======] | [🏨 D |
| City A->CityB | City B->CityC | City C        | City C        | City C->CityD | City D   | D -> E |
| 🔵 XX 226     | 🔵 XX 632     | 🟠 Stores     | 🟢 14:00 Exh  | 🔵 Train 10:30| 🟢 Tour  | 🔵 Bus |
| 📷 1          | ☐ IC Cards    |               | 🔴 1 • 📷 3   | 📷 2          |          | 📷 4   |
+---------------+---------------+---------------+---------------+---------------+----------+--------+
```

### 4.4 Printout (from `[📄 Print]`, in the browser's print window)
```text
+---------------------------------------------------------------------------------------------------+
|  SAMPLE TRIP 2027   •   11 Jan – 26 Jan  •  16 Days  •  City A → City B → City C → City D         |
|  PART 2: CITY B (3 Nights)                                                                        |
|-------------------+-------------------------------------------------------------------------------|
| Tue 12 Jan        | STAY: Sample Hotel (breakfast included)                                       |
| City A → City B   | TRANSIT: 08:05 Flight XX 632 (Booked) • 15:35 Pre-booked taxi                 |
|                   | PLANS: Check in at hotel • Afternoon: Explore district • Dinner: Sushi        |
|                   | ACTIONS: ☐ Pick up transit IC cards at airport                                |
|                   | SCREENSHOTS: [thumb] [thumb]                                                  |
+-------------------+-------------------------------------------------------------------------------+
```
