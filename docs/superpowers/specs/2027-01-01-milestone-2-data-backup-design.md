# Milestone 2: Data & Backup design

Implements milestone 2 of `SPEC.md` §PART 6. Approved 2027-01-01.

**Intent:** make the app safe to trust with real trip data before the editing screens arrive.

**Goals**
- Saved trips, listed on the welcome screen; Create New Trip (title, optional dates that create empty days); a fictional 5-day Demo Trip.
- A read-only trip overview, and the open trip's name in the top bar.
- Full (`.tripbundle.zip`) and text-only (`.trip.json`) export with a "Last backup" line.
- Import: saved straight away when the trip is not on the device; otherwise Import as New or Replace Existing. Only Replace asks for confirmation, and it shows both "last changed" times.
- Delete trip immediately, with a 5-second Undo.

**Non-goals:** editing trips, adding screenshots, merging two copies of a trip.

**Rules**
- A backup is checked completely before anything is saved. An import completes or changes nothing.
- Damaged files and files from a newer app version are refused with a clear message.
- Links to items that no longer exist are repaired, not refused, so a backup never becomes unusable: such a card goes to the backlog and such a screenshot becomes Unassigned.
- Replacing from a text-only backup keeps the screenshots already on the device.
- Import as New makes a fully separate copy. A first import keeps its identity, so later backups of the same trip are recognised.
- Backup filenames carry the date and time, and `.gitignore` also covers browser-renamed duplicates and unpacked bundles.
- Files shared to the app in milestone 1 survive the storage upgrade.

**Approaches**
1. *One table per item type, versioned backup file* (chosen): matches `SPEC.md` §PART 2 and keeps small edits cheap.
2. *One large record per trip*: simpler backups, but every edit rewrites the whole trip.
3. *Raw database dump*: least code, but ties old backups to today's internal layout.

**Additions to the data model:** `trips.lastBackup`, a `settings` table for the open trip, and `days.partId` may be `null` because a new trip has no parts.
