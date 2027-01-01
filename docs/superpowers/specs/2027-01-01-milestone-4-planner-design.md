# Milestone 4: Planner design

Implements milestone 4 of `SPEC.md` §PART 6, `WORKFLOWS.md` §3.3 Page 2 and `MOCKUPS.md` §4.2. Approved 2027-01-01.

**Intent:** one fast place to enter and change the whole itinerary, replacing the Word document.

**Goals:** everything on the `Planner` page in `WORKFLOWS.md`, including its rules for dates, Days, Parts, typed times and the `Anytime` strip. Delivered in two usable steps:
1. Three-tab navigation and all Planner editing.
2. The visible Backlog: drawer and tray, drag-and-drop, `[Assign ->]` and `[←]`.

**Non-goals:** Calendar and Print (milestone 5), Research (milestone 6), any document-style editor.

**Rules the docs leave open (builder's calls)**
- Times: 05:00–11:59 Morning, 12:00–16:59 Afternoon, 17:00–20:59 Evening, 21:00–04:59 Supper / Night. A time before 05:00 typed under Morning stays in Morning.
- Choosing a slot by hand wins over the time: moving a 14:00 card to Evening drops the time, and the toast says so.
- Transit and Day Actions keep their own slot whatever the time.
- Text being typed is saved on `Enter`, on leaving the field, or if the window closes. `Esc` cancels.
- A stay may cover the night of the last day. Changing check-in past check-out keeps the number of nights.
- A deleted card's or stay's screenshots become unassigned, never deleted.
- A stay closed without anything filled in is discarded.
- Undo puts back only what the change touched, so edits made since then survive.
- The Backlog shows the newest item first, so what was just added or returned is at the top. An item added while a filter is on gets that filter's category or status.
- Cards without a time can be reordered within a slot by dragging, or with `Move up` and `Move down` in the card's details. Cards with a time stay in time order.
- A card dropped beside an untimed card goes before or after it; moved any other way, it goes after the untimed cards already there.
- Dropping a card on a day in the navigator keeps its slot and time.
- Returning a card to the Backlog keeps its time, notes, status and screenshots.
- The Backlog is a side drawer from 1024px wide and a tray below that.
- A new trip opens in Planner. The trip overview stays for backup and delete.

**Approaches**
1. *Two steps, editing first* (chosen): a usable Planner sooner, each step tested alone.
2. *Everything at once*: a long wait for the first usable version.
3. *Backlog first*: nowhere good to edit days.
