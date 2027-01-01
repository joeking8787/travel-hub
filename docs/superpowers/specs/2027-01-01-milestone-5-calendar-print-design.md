# Milestone 5: Calendar + Print design

Implements milestone 5 of `SPEC.md` §PART 6, `WORKFLOWS.md` §3.3 Page 3 and Utility, and `MOCKUPS.md` §4.3–4.4. Those documents are the approved design; this note adds only what they leave open.

**Intent:** see the whole trip at a glance, spot what still needs booking, and keep a paper or PDF copy.

**Goals**
1. `Calendar`: readiness strip, week grid with stay ribbons (PC), week agenda (Android), and a day drawer with `[Open in Planner]`.
2. `[📄 Print]`: the full itinerary in the browser's own print window, from any page.

**Non-goals:** editing the itinerary in Calendar, a print preview screen, Research (milestone 6).

**Rules the docs leave open (builder's calls)**
- `Not Booked` counts every card with that status, Backlog included, except ones ticked as done. Choosing it lists them, and each opens its day in Planner.
- Cancellation deadlines show from today onwards, the nearest one on the strip and all of them in its list.
- The screenshot chip counts every file in the trip and opens the viewer.
- A ribbon covers the nights stayed, so check-out day belongs to the next stay. Overlapping stays get a row each. Colors rotate by check-in order.
- A day in the grid shows up to four items: transit, timed and bookable ones first, then other plans, then open to-dos. `+N more` covers the rest. Everything is in the day drawer.
- A day's `📷` count is its own screenshots plus its cards'. A stay's are shown with the stay.
- Calendar never edits the itinerary, but days, stays and cards still accept screenshots there.
- Print leaves out the Backlog, unassigned screenshots and research notes, which are not part of any day. Stay details are printed on its first night, and its name on the others.
- The route in the printed header comes from the days' routes, so it follows edits.
- `Ctrl+P` does the same as `[📄 Print]`. Printing from the browser's own menu prints the page on screen without the app's bars, because the browser does not wait for the itinerary and its images to load.
- The suggested PDF file name is the trip's title.

**Approaches to printing**
1. *Build the itinerary when asked, wait for its images, then print* (chosen): costs nothing until used, and no thumbnail is ever missing.
2. *Keep a hidden printable copy on every page*: also covers the browser's menu, but every screenshot preview stays loaded all the time.
3. *A print page of its own*: ruled out, because there must be no preview screen.
