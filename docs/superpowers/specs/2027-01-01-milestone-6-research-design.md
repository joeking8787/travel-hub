# Milestone 6: Research Hub + mobile polish design

Implements milestone 6 of `SPEC.md` §PART 6, `WORKFLOWS.md` §3.3 Page 1 and `MOCKUPS.md` §4.1. Those documents are the approved design; this note adds only what they leave open.

**Intent:** collect rough notes and screenshots before planning, and turn a line into a plan without retyping it.

**Goals**
1. `📝 Research Notes`: searchable, filterable notes that save themselves, with bullets, checkboxes and screenshots.
2. `[→ Promote]` from a line to the Backlog or a day, with a badge on the line that follows the card.
3. `🖼️ Screenshot Vault`: every screenshot in the trip, filterable, with quick assigning.
4. Everything works offline and with a thumb.
5. Dark mode by default, with a switch to light (asked for during the build).

**Non-goals:** rich text, headings, images inside the text, editing cards in Research.

**Rules the docs leave open (builder's calls)**
- Notes are listed pinned first, then by latest edit. Pinning, tagging and filing do not count as edits.
- Filter chips are the trip's parts, then every tag in use. A new note takes the part or tag being filtered by.
- `[+ New Research Note]` opens the existing empty note if there is one, so blanks never pile up.
- Deleting a note leaves its promoted cards alone and makes its screenshots unassigned. Undo puts everything back.
- A note can have a day (`linkedDayId`). It is the day offered first when promoting; otherwise it is the day last chosen in Planner.
- Promoting takes the line with the cursor, without its bullet or checkbox. A time typed first works as in Planner.
- The badge shows where the card is now (`↗ Scheduled: Tue 12 Jan` or `↗ Backlog`), follows the line as it is edited, and disappears if the card is deleted. On such a line the toolbar offers `Open in Planner` instead.
- The toolbar is there on a PC too; `Ctrl+Enter` also promotes. On a phone it sits above the keyboard.
- Vault `By Day` counts a card's screenshots under its day and a stay's under its check-in day.
- The open note and the vault are part of the address (`#/research?note=…`), so Android's Back button returns to the list.

- The app ignores the device's own light or dark setting: it is dark until switched. The choice is a device setting, so it is kept in `localStorage`, where it can be read before the first paint, and is not part of backups.

**Data:** research notes gain `promotions: { line, cardId }[]`. Notes already stored, and older backups, start with none.

**Approaches to the editor**
1. *CodeMirror's core, as plain text with small per-line controls* (chosen): checkboxes can be 44px tall on a phone without spacing out every line, and undo, selection and Android keyboards are handled. Costs one bundled dependency.
2. *A plain text box with controls drawn over it*: no dependency, but every line has the same height, so checkboxes cannot be 44px without spacing out all text.
3. *One field per line*: selecting or pasting across lines breaks.
