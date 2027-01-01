# Milestone 1: Foundation design

Implements milestone 1 of `SPEC.md` §PART 6. Approved 2027-01-01.

**Intent:** prove install, offline use, Android sharing and GitHub Pages deployment before any real trip data depends on them.

**Goals**
- Installable app shell: top bar on desktop, bottom bar on Android, hash-routed Research / Day Planner / Edit Doc / Calendar empty pages.
- Welcome screen with Import, Create New Trip and Demo Trip visible but disabled.
- `Offline Ready ✓` appears only when the app is actually cached; `navigator.storage.persist()` runs at startup.
- Shared images and PDFs are stored on the device and listed as received.
- `main` tests, builds and deploys to GitHub Pages.

**Non-goals:** trip tables, demo data, import/export (milestone 2); assigning shared files to days (milestone 3).

**Constraints:** the rules in `CLAUDE.md`. The browser's update check for the service worker is the only network request after first load.

**Approaches**
1. *Own service worker, with Workbox precaching built in* (chosen): handles the share POST directly and in a testable way.
2. *Generated service worker*: less setup, but receiving shared files needs bolted-on code.
3. *Defer sharing to milestone 3*: simpler, but `SPEC.md` places it here.

**Left to the builder:** versions, file layout, and icon artwork.
