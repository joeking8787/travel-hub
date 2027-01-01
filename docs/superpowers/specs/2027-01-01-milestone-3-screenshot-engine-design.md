# Milestone 3: Screenshot Engine design

Implements milestone 3 of `SPEC.md` §PART 6 and `WORKFLOWS.md` §3.2. Approved 2027-01-01.

**Intent:** get a screenshot to the right place in a trip with almost no effort, then read its small print offline.

**Goals**
- Every day, card, stay and note on the trip overview has a `📷` button, its own thumbnails and file drop. `Ctrl+V` attaches to the one being hovered or focused. A toast offers Change and Undo.
- Paste, drop or `📷` anywhere else opens a save window: preview, focused Caption, Day (today if in the trip, else the first day), optional card, stay or note, or unassigned. `Enter` saves.
- Files shared from Android are assigned in the same window. They leave the inbox only in the same transaction that saves them to the trip.
- Viewer: wheel, pinch and button zoom, pan, `←`/`→`, caption, Move, Delete with Undo.
- Originals are stored untouched, with 300px-wide thumbnails alongside.

**Non-goals:** the Screenshot Vault (milestone 6), zooming PDFs inside the app (they open in the device's viewer), and editing anything other than attachments.

**Rules**
- Pasting text is never intercepted, including text that comes with a picture (Word, Excel) while typing in a field.
- An image the browser cannot preview is still saved, with a file icon.
- An attachment links only to its own target. A card's day is looked up through the card, so it cannot go stale when the card moves.

**Approaches**
1. *One shared capture system that items plug into* (chosen): the pages of milestones 4–6 reuse it.
2. *Build capture per page*: repeats the same work four times.
3. *Wait for those pages*: leaves shared files stuck in the inbox.

The zoom viewer is written in-house: small, and no new dependency.
