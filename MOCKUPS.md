# MOCKUPS: Desktop & Android Visual Layouts

> Companion docs: [SPEC](SPEC.md) · [WORKFLOWS](WORKFLOWS.md) · [MOCKUPS](MOCKUPS.md) · [STYLING](STYLING.md)

## PART 4: VISUAL MOCKUPS (Generic Sample Labels)

### 4.1 `Research` (Desktop)
```text
+---------------------------------------------------------------------------------------------------+
| [Trip: Sample Trip v]  |  [Research*] [Planner] [Calendar]  | [📄 Print Summary] [📷] [✓Offline]  |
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

### 4.2 `Planner` (Desktop 3-Pane & Android Pull-Up Tray)
```text
Desktop:
+---------------------------------------------------------------------------------------------------+
| [Trip: Sample Trip v]  |  [Research] [Planner*] [Calendar]  | [📄 Print Summary] [📷] [✓Offline]  |
+------------------+------------------------------------------------+-------------------------------+
| Sample Trip    ✎ | THU 14 JAN              [1-Day* | All Days]    | PERSISTENT BACKLOG (320px)    |
| 11 – 26 Jan    ✎ | 📅 Thu 14 Jan  |  City A -> City B ✎  [+ 📷]   | [+ Quick add to Backlog... ]  |
|------------------| 🏨 STAY: Sample Hotel (2 rooms) • Breakfast  > | [All] [To-Do] [!] [Food][Shop]|
| PART 1: TRANSIT  | 📷 Day Screenshots: [thumb] [thumb] [+ 📷/Paste]|-------------------------------|
|   Mon 11 (2)     |------------------------------------------------| [📦][!] Luggage forwarding    |
| PART 2: CITY B   | 🚆 TRANSIT & LOGISTICS (collapsed: + or drop)  |  Category: To-Do  [Assign ->] |
|   Tue 12 (4)     | 🌅 MORNING                                [+]  |-------------------------------|
|   Wed 13 (5) 🔴  | | 🛍️ Market & Arcade Area       [None v] [📷] | | [🍜] Salt bread bakery        |
| > Thu 14 (4) 🔴  | | [Type a plan, Enter to add next...|       ] |  Central area     [Assign ->] |
|                  | ☀️ AFTERNOON                              [+]  |-------------------------------|
|                  | | 🎟️ 14:00 Character Exhibit     [Booked v]  | | [🎡] Observatory Night View   |
|                  | |    Dome City • [📷1]            [📷] [←]   |  Stamp rally      [Assign ->] |
|                  | | 🕹️ VR Experience         [Buy at Venue v]  |                               |
|                  | 🌆 EVENING                                [+]  |  [Assign ->] Popover:         |
|                  | | 🍽️ 18:00 Seafood Dinner       [Booked v]   |  Day: [Thu 14 (Current) v]    |
|------------------| 🌙 SUPPER / NIGHT (collapsed)             [+]  |  [Morning][Afternoon][Evening]|
| [+ Part] [+ Day] | ☑️ DAY ACTIONS / CHECKLIST                [+]  |  [Supper] [Transit] [Action]  |
|                  | [ ] Print or access tickets     [🔴 NotBk]   |                               |
+------------------+------------------------------------------------+-------------------------------+

Stay popover (opens from the 🏨 STAY banner or [+ Add Stay]):
+------------------------------------------------+
| 🏨 Sample Hotel                            [x] |
| Check-in [Tue 12 Jan]   Check-out [Fri 15 Jan] |
| Rooms    [2 rooms                            ] |
| [x] Breakfast included                         |
| Free cancellation until [Thu 31 Dec]           |
| Notes    [                                   ] |
| 📷 [thumb] [+ 📷 / Ctrl+V]       [🗑 Remove]   |
+------------------------------------------------+

Android (< 768px):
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

### 4.4 `Print Summary` (Read-Only Modal / Sheet)
```text
+---------------------------------------------------------------------------------------------------+
| Print Summary                                                          [🖨️ Print / Save PDF]  [x] |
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
