# Milestone 1: Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** An installable, offline app shell that receives Android shares and deploys to GitHub Pages.

**Architecture:** Static Vite + React app with hash routing. A custom service worker precaches the build and writes shared files to IndexedDB through a small module the page also reads.

**Tech Stack:** React, TypeScript, Vite, Tailwind CSS, lucide-react, Dexie, vite-plugin-pwa (`injectManifest`), Vitest, Playwright

**Spec:** `docs/superpowers/specs/2027-01-01-milestone-1-foundation-design.md`

## Global Constraints

- `base` is `process.env.VITE_BASE_PATH ?? './'`; hash routing only.
- No external requests, fonts or icons. No `localStorage`. No cost fields.
- Interactive targets at least 44×44px on mobile. Colours from `STYLING.md` §5.1.

## Review Focus

- Several files shared at once: all are kept, in order.
- An unsupported file type in a share: skipped, supported ones kept.
- Storage is full during a share: the user sees an error, not a blank page.
- An unknown hash: shows the welcome screen.
- The app opened offline directly on a page's hash: that page renders.

## Task 1: Shell and routing

Files: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/index.css`, `src/App.tsx`, `src/routing.ts`, `src/routing.test.ts`, `src/pages/*`, `src/components/*`

Produces: `parseHash(hash: string): Route`; `useRoute(): Route`

- [x] Test: known hashes map to their route; `''` and unknown hashes map to `home`.
- [x] Implement routing, navigation, welcome and empty pages.

## Task 2: Shared-file inbox

Files: `src/db.ts`, `src/share/receiveShare.ts`, `src/share/receiveShare.test.ts`, `src/pages/SharedPage.tsx`

Produces: `db.sharedInbox`; `receiveShare(form: FormData): Promise<number>` (number of files stored)

- [x] Tests: multiple files kept in order; unsupported types skipped; a repeat share appends.
- [x] Implement storage and the received list.

## Task 3: Offline, install and share target

Files: `src/sw.ts`, `src/pwa.ts`, `src/components/OfflineBadge.tsx`, `public/*`, `e2e/server.ts`, `e2e/app.spec.ts`, `playwright.config.ts`

- [x] Browser tests, served from a `/travel-hub/` subpath: reload and deep link with the server stopped; no external requests; share POST while offline; failed share shows an error; manifest contents; 44px mobile navigation.
- [x] Implement the service worker, registration, badge, manifest and icons.

## Task 4: Deployment

Files: `.github/workflows/deploy.yml`

- [x] Test and build on pull requests and `main`; deploy only from `main`.
