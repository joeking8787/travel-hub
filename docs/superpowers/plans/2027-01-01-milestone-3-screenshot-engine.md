# Milestone 3: Screenshot Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Capture, assign and view screenshots, offline, on PC and Android.

**Architecture:** `src/attachments/` holds storage and zoom maths without React, plus the components pages use. An item becomes a capture target through a `data-capture="TYPE:id"` attribute, so one document-level listener serves paste and drop for every page.

**Tech Stack:** existing stack, no new dependencies

**Spec:** `docs/superpowers/specs/2027-01-01-milestone-3-screenshot-engine-design.md`

## Global Constraints

- No external requests, no `localStorage`, no confirm dialogs. Tap targets at least 44×44px on mobile.

## Review Focus

- Pasting from Word or Excel into a text field: the text is pasted, nothing is attached.
- A file dropped outside any item: the save window opens; the browser never navigates away.
- A broken image: saved with a file icon.
- Device full while assigning a shared file: it stays in the inbox.
- A very tall screenshot: can be zoomed until its text is readable.

## Task 1: Storage and zoom maths

Files: `src/attachments/{target,attachmentStore,thumbnail,zoom}.ts` and tests

Produces: `Target`; `addAttachments({ tripId, files, target, caption, sharedIds })`; `moveAttachment(id, target)`; `setCaption(id, caption)`; `removeAttachments(ids)`; `restoreAttachments(rows)`; `makeThumbnail(blob)`; `zoomAt(view, factor, point, bounds)`; `pan(view, dx, dy, bounds)`

- [x] Tests: links for each target; missing target refused; shared files leave only on success; undo restores exactly; zoom keeps the point under the cursor; pan stays in bounds.
- [x] Implement.

## Task 2: Capture, assign window and viewer

Files: `src/attachments/{CaptureLayer,AssignDialog,Lightbox,ZoomStage,CaptureButton,AttachmentStrip}.tsx`, `src/components/{Toast,TopBar,BottomNav,BlobThumbnail}.tsx`, `src/pages/{TripPage,SharedPage}.tsx`, `src/sw.ts`, `e2e/screenshots.spec.ts`

- [x] Browser tests, all offline: paste on a hovered card with Change and Undo; paste elsewhere; each Review Focus line; `📷`; share then assign; viewer zoom, cycling, caption, move, delete and undo; 44px and no overflow at 360px.
- [x] Implement.
