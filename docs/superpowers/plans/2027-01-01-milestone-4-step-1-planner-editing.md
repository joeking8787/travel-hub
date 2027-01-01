# Milestone 4, Step 1: Planner Editing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Three-tab navigation and a Planner in which every part of an itinerary can be entered and edited.

**Architecture:** `src/trips/planStore.ts` holds every change to a plan as one transaction that returns its own undo. `src/planner/` holds the page; `src/components/` gains reusable inline fields and a `Sheet`. Items are capture targets through the existing `data-capture` attribute.

**Tech Stack:** existing stack, no new dependencies (`@dnd-kit` arrives in step 2)

**Spec:** `docs/superpowers/specs/2027-01-01-milestone-4-planner-design.md`

## Global Constraints

- No external requests, no `localStorage`, no confirm dialogs, no "Edit Mode". Tap targets at least 44×44px on mobile.
- Batch entry: `Enter` adds, clears and keeps focus.

## Review Focus

- Typing a new end date key by key: half-typed dates never remove days.
- `Enter` that only confirms an IME suggestion: nothing is added.
- Undo after shrinking a trip: every card, screenshot and stay returns to its place.
- Undo of an added day that already has a card: the card goes to the Backlog, not lost.
- `Ctrl+V` with the stay window open: attaches to that stay.

## Task 1: Plan changes

Files: `src/trips/planStore.ts`, `src/planner/slots.ts` and tests

Produces: `Change = { undo(): Promise<void>; backlogged: number }`; `PlanError` (message is shown to the person); `updateTrip(tripId, { title })`; `updateItem(table, id, fields)`; `changeStart(tripId, date)`; `changeEnd(tripId, date)`; `addDay(tripId, 'START' | 'END')`; `removeDay(id)`; `addPart(dayId)`; `removePart(id)`; `addCard(dayId, slot, text)`; `removeCard(id)`; `addStay(tripId, date)`; `removeStay(id)`; `parseEntry(text)`; `slotOf(card)`; `placeIn(slot, time)`; `sortCards(cards)`

- [x] Tests for each date, Day, Part, time and undo rule in the design, and the Review Focus undo lines.
- [x] Implement.

## Task 2: Navigation and Planner page

Files: `src/planner/*.tsx`, `src/pages/PlannerPage.tsx`, `src/components/{InlineText,DateField,Sheet,useDraft,navigation,TopBar,BottomNav,Toast}`, `src/attachments/CaptureLayer.tsx`, `src/{App,routing}.ts*`, `e2e/planner.spec.ts`

- [x] Browser tests, all offline: three tabs; build a trip from nothing; rapid entry; inline edits survive reload; stays; All Days; each remaining Review Focus line; 44px and no overflow at 360px.
- [x] Implement.
