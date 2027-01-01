# MOCKUPS: Desktop & Android Visual Layouts

> Companion docs: [SPEC](SPEC.md) · [WORKFLOWS](WORKFLOWS.md) · [MOCKUPS](MOCKUPS.md) · [STYLING](STYLING.md)

## PART 4: VISUAL MOCKUPS (Generic Sample Labels)

### 4.1 `Research` (Desktop)
```text
+---------------------------------------------------------------------------------------------------+
| [Trip: Sample Trip v]  |  [Research*] [Day Planner] [Edit Doc] [Calendar]  | [📷 Paste] [✓Offline] |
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

### 4.2 `Day Planner` (Desktop 3-Pane & Android Pull-Up Tray)
```text
Desktop:
+------------------+------------------------------------------------+-------------------------------+
| DAYS (190px)     | CENTER CANVAS: THU 14 JAN  [1-Day* | 3-Day]    | PERSISTENT BACKLOG (320px)    |
| PART 1: TRANSIT  | 📅 Thu 14 Jan  |  City B (Explore)  [+ 📷]    | [+ Quick add to Backlog... ]  |
|   Mon 11 (2)     | 🏨 STAY: Sample Hotel (2 rooms) • Breakfast    | [All] [To-Do] [!] [Food][Shop]|
| PART 2: CITY B   | 📷 Day Screenshots: [thumb] [thumb] [+ 📷/Paste]|-------------------------------|
|   Tue 12 (4)     |------------------------------------------------| [📦][!] Luggage forwarding    |
|   Wed 13 (5) 🔴  | 🚆 TRANSIT & LOGISTICS (collapsed: + or drop)  |  Category: To-Do  [Assign ->] |
| > Thu 14 (4) 🔴  | 🌅 MORNING                                [+]  |-------------------------------|
|                  | | 🛍️ Market & Arcade Area       [None v] [📷] | | [🍜] Salt bread bakery        |
|                  | ☀️ AFTERNOON                              [+]  |  Central area     [Assign ->] |
|                  | | 🎟️ 14:00 Character Exhibit     [Booked v]  | |-------------------------------|
|                  | |    Dome City • [📷1]            [📷] [←]   | | [🎡] Observatory Night View   |
|                  | | 🕹️ VR Experience         [Buy at Venue v]  |  Stamp rally      [Assign ->] |
|                  | 🌆 EVENING                                [+]  |                               |
|                  | | 🍽️ 18:00 Seafood Dinner       [Booked v]   |  [Assign ->] Popover:         |
|                  | 🌙 SUPPER / NIGHT (collapsed)             [+]  |  Day: [Thu 14 (Current) v]    |
|                  | ☑️ DAY ACTIONS / CHECKLIST                [+]  |  [Morning][Afternoon][Evening]|
|                  | [ ] Print or access tickets     [🔴 NotBk]   |  [Supper] [Transit] [Action]  |
+------------------+------------------------------------------------+-------------------------------+

Android (< 768px):
+-----------------------------------+
| < [Tue 12] [Wed 13] [Thu 14*] >   | <-- Horizontal Day Pill Strip
+-----------------------------------+
| 📅 Thu 14 Jan • City B     [+ 📷] |
| 🏨 Sample Hotel   [thumb] [thumb] |
| 🌅 MORNING                    [+] |
| | 🛍️ Market & Arcade [None v][📷] |
| ☀️ AFTERNOON                  [+] |
| | 🎟️ 14:00 Exhibit [Booked v][📷] |
| ☑️ DAY ACTIONS                [+] |
| [ ] Print tickets                 |
+-----------------------------------+
| ▲ BACKLOG (8 items)  [+ QuickAdd] | <-- Swipe-up tray (stays over bottom 55%)
+-----------------------------------+
| [Research] [Plan*] [Doc] [Cal][+] | <-- 60px Bottom Nav
+-----------------------------------+
```

### 4.3 `Edit Doc` (Desktop Word Twin)
```text
+---------------------------------------------------------------------------------------------------+
| [Trip: Sample Trip v]  |  [Research] [Day Planner] [Edit Doc*] [Calendar]  | [🖨️ Print/PDF] [Backlog]|
+---------------------------------------------------------------------------------------------------+
|  SAMPLE TRIP 2027   •   11 Jan – 26 Jan  •  16 Days  •  City A → City B → City C → City D         |
|  ▼ PART 2: CITY B (3 Nights)                                                         [+ Add Day]  |
|-------------------+-------------------------------------------------------------------------------|
| Tue 12 Jan        | STAY: Sample Hotel (breakfast included)                                       |
| City A → City B   | TRANSIT: Flight XX 632 (08:05 → 15:35) • Pre-booked taxi (15:35)       [+ Add]|
|                   | PLANS & BOOKINGS:                                                             |
| [+ 📷 Day Shot]   | • Check in at hotel  • Afternoon: Explore district  • Dinner: Sushi   [+ Add]|
|                   | ACTION / NOTES: ☐ Pick up transit IC cards at airport                  [+ Add]|
|                   | SCREENSHOTS: [48px thumb] [48px thumb] [+ 📷 / Ctrl+V]                        |
+-------------------+-------------------------------------------------------------------------------+
```

### 4.4 `Calendar` (Desktop Grid + Stay Ribbons)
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
