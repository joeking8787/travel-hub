# Milestone 2: Data & Backup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Trips stored on the device, a demo trip, and backup files that move a trip between devices.

**Architecture:** One Dexie table per item type. Trip logic lives in `src/trips/` without React; pages call it and read through live queries. `TripContents` (a trip plus all its rows) is the unit that the demo, delete/undo, export and import share.

**Tech Stack:** existing stack + `jszip`

**Spec:** `docs/superpowers/specs/2027-01-01-milestone-2-data-backup-design.md`

## Global Constraints

- No external requests, no `localStorage`, no cost fields. Demo content is fictional.
- Interactive targets at least 44×44px on mobile. Colours from `STYLING.md` §5.1.
- No confirm dialogs except Replace Existing.

## Review Focus

- A card whose day was deleted: the backup still imports, with the card in the backlog.
- A truncated or corrupted zip: refused, nothing changed.
- A mistyped year in the new-trip form: refused with a message, not thousands of days.
- Device out of space midway through Replace: the existing trip is intact.
- Undo after the same demo trip was added again: no error, no duplicate.

## Task 1: Storage, new trips, demo, delete

Files: `src/db.ts`, `src/trips/{model,dates,tripStore,demoTrip}.ts` and tests

Produces: `TripContents`; `readTrip(id)`; `createTrip({ title, startDate, endDate }): Promise<string>`; `openTrip(id)`; `deleteTrip(id): Promise<TripContents | undefined>`; `restoreTrip(contents)`; `addDemoTrip(): Promise<string>`; `checkTripDates(start, end): string | null`

- [ ] Tests: v1 shared files survive the upgrade; dates create one day each across a month end; bad ranges refused; delete leaves other trips alone; restore is exact and harmless if repeated; the demo has 5 days and covers every category, status and slot.
- [ ] Implement.

## Task 2: Backup files

Files: `src/trips/{backup,backupSchema}.ts` and tests, `.gitignore`

Produces: `exportTrip(id, kind: 'FULL' | 'TEXT'): Promise<File>`; `readBackup(file: Blob): Promise<Backup>` (throws `BackupError` with a user-facing message); `importBackup(backup, 'NEW' | 'REPLACE'): Promise<string>`

- [ ] Tests: exact round trip for both kinds; each Review Focus line; newer version; missing image; text-only Replace keeps screenshots; copies share no ids.
- [ ] Implement.

## Task 3: Screens

Files: `src/pages/{WelcomePage,NewTripPage,TripPage}.tsx`, `src/components/{Toast,TopBar,ImportDialog,BlobThumbnail}.tsx`, `src/App.tsx`, `src/routing.ts`, `e2e/trips.spec.ts`

- [ ] Browser tests: demo offline and after reload; export then import on a second device, offline; Replace confirm; delete and Undo with images intact; 44px and no overflow at 360px.
- [ ] Implement.
