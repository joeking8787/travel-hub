# Milestone 4, Step 2: Visible Backlog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** A Backlog that is always in reach, and moving cards between it and the days by dragging or in two taps.

**Architecture:** `planStore.ts` gains the Backlog changes. One `Backlog` component is a drawer on wide screens and a pull-up tray below 1024px. `src/planner/drag.tsx` wraps `@dnd-kit/core`; drags, menus and buttons all end in the same functions in `moves.ts`. Backlog items reuse `CardRow`.

**Tech Stack:** adds `@dnd-kit/core`. Not `@dnd-kit/sortable`: a place between two cards needs only a line, not a list that rearranges itself.

**Spec:** `docs/superpowers/specs/2027-01-01-milestone-4-planner-design.md`

## Global Constraints

- No external requests, no `localStorage`, no confirm dialogs, no "Edit Mode". Tap targets at least 44×44px on mobile.
- Every drag has a menu alternative. Batch entry: `Enter` adds, clears and keeps focus.

## Review Focus

- Dragging inside a text field selects text and does not pick up the card.
- A file dropped on a Backlog item still attaches to it.
- On a phone the tray covers the day: a drop on the tray never lands in the slot behind it.
- Undo of a return to the Backlog after its day has been removed: the card stays in the Backlog.
- A card held in the tray and let go without moving stays there, though the tray has sunk from under the finger.
- Undo toasts never cover the closed tray.

## Task 1: Plan changes

Files: `src/trips/planStore.ts` and test

Produces: `addToBacklog(tripId, text, fields)`; `returnToBacklog(id)`; `moveCard(id, slot | null, dayId?)`, where `null` keeps the card's slot and time.

- [x] Tests, then implement.

## Task 2: Backlog, menus and dragging

Files: `src/planner/{Backlog,QuickAdd,drag,moves,CardRow,SlotSection,DayNavigator,DayView}`, `src/pages/PlannerPage.tsx`, `src/components/Toast.tsx`, `src/index.css`, `e2e/backlog.spec.ts`

- [x] Browser tests, all offline: quick add and filters; two-tap assign; return; drag to a slot, to another day and back; each remaining Review Focus line; 44px and no overflow at 360px.
- [x] Implement.
