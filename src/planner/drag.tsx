import {
  DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
  type CollisionDetection, type DragEndEvent, type DragMoveEvent, type Modifier,
} from '@dnd-kit/core'
import { createContext, useCallback, useContext, useId, useState, type ReactNode, type SyntheticEvent } from 'react'
import type { Card, Day } from '../trips/model'
import { CATEGORY } from './labels'
import { sendToBacklog, sendToDay } from './moves'
import { placeIn, slotInSection, slotOf, type Slot } from './slots'

/**
 * Somewhere a card can be dropped. A day without a slot leaves the card in its own, and one with a section
 * only changes it if it belongs to another.
 */
type Place =
  | { type: 'DAY'; dayId: string; slot?: Slot; section?: Card['sectionGroup'] }
  | { type: 'CARD'; card: Card; dayId: string; slot: Slot; nextId: string | null; inCell: boolean }
  | { type: 'BACKLOG' }

/** Which side of a card the dragged one would go. */
type Insert = { cardId: string; side: 'before' | 'after' }
const InsertContext = createContext<Insert | null>(null)

/** A card held but moved less than this stays put. The tray sinking may have put a slot under the finger. */
const MIN_DISTANCE = 10

/**
 * Props that make an element pick up a card and, on a day, accept others beside it.
 * `nextId` is the card without a time that follows it, or for a card with a time, the first one.
 * `inCell` is for a card shown together with those of other slots.
 */
export function useCardDrag(card: Card, nextId: string | null, inCell = false) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: card.id, data: { card, nextId } })
  const { setNodeRef: setDropRef } = useDroppable({
    id: useId(),
    disabled: card.dayId === null,
    data: { place: { type: 'CARD', card, dayId: card.dayId, slot: slotOf(card), nextId, inCell } },
  })
  const insert = useContext(InsertContext)
  const handlers = Object.fromEntries(
    Object.entries(listeners ?? {}).map(([name, pickUp]) => [
      name,
      // Dragging in a field selects its text.
      (event: SyntheticEvent) => !(event.target as Element).closest('input, textarea, select') && pickUp(event),
    ]),
  )
  const ref = useCallback(
    (element: HTMLElement | null) => {
      setNodeRef(element)
      setDropRef(element)
    },
    [setNodeRef, setDropRef],
  )
  return {
    isDragging,
    dragProps: { ref, 'data-insert': insert?.cardId === card.id ? insert.side : undefined, ...handlers },
  }
}

/** Props that make an element accept cards. */
export function useDropPlace(place: Place) {
  const { setNodeRef, isOver } = useDroppable({ id: useId(), data: { place } })
  return { ref: setNodeRef, 'data-drop-over': isOver || undefined }
}

/** The place that can be seen under the pointer, never one hidden behind the tray or a bar. */
const underPointer: CollisionDetection = ({ pointerCoordinates, droppableContainers }) => {
  let element = pointerCoordinates && document.elementFromPoint(pointerCoordinates.x, pointerCoordinates.y)
  for (; element; element = element.parentElement) {
    const found = droppableContainers.find((container) => container.node.current === element)
    if (found) {
      const { top, height } = element.getBoundingClientRect()
      return [{ id: found.id, data: { upperHalf: pointerCoordinates!.y < top + height / 2 } }]
    }
  }
  return []
}

/** Keeps the label beside the mouse, or above the finger. */
const besidePointer: Modifier = ({ activatorEvent, activeNodeRect, transform }) => {
  if (!activatorEvent || !activeNodeRect) return transform
  const touch = 'touches' in activatorEvent ? (activatorEvent as TouchEvent).touches[0] : null
  const { clientX, clientY } = touch ?? (activatorEvent as MouseEvent)
  return {
    ...transform,
    x: transform.x + clientX - activeNodeRect.left + (touch ? -24 : 12),
    y: transform.y + clientY - activeNodeRect.top + (touch ? -56 : 12),
  }
}

/** Where the dragged card would go among the cards without a time, or `null` if it would not move there. */
function insertAt({ active, over, collisions }: DragMoveEvent): (Insert & { beforeId: string | null }) | null {
  const place = over?.data.current?.place as Place | undefined
  if (place?.type !== 'CARD') return null
  const { card, nextId } = active.data.current as { card: Card; nextId: string | null }
  // In a cell with several slots, a card with a time goes to its own rather than lose it.
  if (place.inCell && card.exactTime && slotOf(placeIn(place.slot, card.exactTime)) !== place.slot) return null
  // Cards with a time all come first, so the nearest free place is after them.
  const before = !place.card.exactTime && collisions?.[0]?.data?.upperHalf
  const beforeId = before ? place.card.id : place.nextId
  const sameSlot = card.dayId === place.dayId && slotOf(card) === place.slot
  if (sameSlot && (card.exactTime || beforeId === card.id || beforeId === nextId)) return null
  return { cardId: place.card.id, side: before ? 'before' : 'after', beforeId }
}

// Moves are announced by their messages, and the menus do the same without dragging.
const silent = () => undefined
const SILENT = { onDragStart: silent, onDragOver: silent, onDragEnd: silent, onDragCancel: silent }

/** Lets cards be dragged between the places inside it. */
export function CardDragArea({ days, children }: { days: Day[]; children: ReactNode }) {
  const [dragged, setDragged] = useState<Card | null>(null)
  const [insert, setInsert] = useState<Insert | null>(null)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // A hold, so that a swipe still scrolls.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  )

  const finish = () => {
    setDragged(null)
    setInsert(null)
  }
  const drop = (event: DragEndEvent) => {
    const { active, over, delta } = event
    finish()
    const card = active.data.current?.card as Card
    const place = over?.data.current?.place as Place | undefined
    if (!place || Math.hypot(delta.x, delta.y) < MIN_DISTANCE) return
    if (place.type === 'BACKLOG') {
      if (card.dayId) void sendToBacklog(card)
      return
    }
    const day = days.find(({ id }) => id === place.dayId)
    if (place.type === 'CARD') {
      const at = insertAt(event)
      if (day && at) void sendToDay(card, day, place.slot, at.beforeId)
      if (at || !place.inCell) return
    }
    const section = place.type === 'CARD' ? place.card.sectionGroup : place.section
    const slot = section ? slotInSection(section, card) : place.type === 'DAY' ? (place.slot ?? null) : null
    const stays = card.dayId === place.dayId && (!slot || slot === slotOf(card))
    if (day && !stays) void sendToDay(card, day, slot)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={underPointer}
      // Otherwise the tray sinking counts as the finger moving.
      autoScroll={{ layoutShiftCompensation: false }}
      accessibility={{ announcements: SILENT }}
      onDragStart={({ active }) => setDragged(active.data.current?.card as Card)}
      onDragEnd={drop}
      onDragMove={(event) => {
        const next = insertAt(event)
        // Kept as it was when nothing changed, so that the cards are not drawn again on every move.
        setInsert((now) => (now?.cardId === next?.cardId && now?.side === next?.side ? now : next))
      }}
      onDragCancel={finish}
    >
      <InsertContext value={insert}>{children}</InsertContext>
      <DragOverlay dropAnimation={null} modifiers={[besidePointer]} style={{ pointerEvents: 'none' }}>
        {dragged && (
          <p
            data-testid="dragged"
            className={`w-max max-w-60 truncate rounded-lg border border-l-4 border-line bg-surface px-3 py-2 font-medium shadow-lg ${CATEGORY[dragged.category].stripe}`}
          >
            {dragged.exactTime} {dragged.title}
          </p>
        )}
      </DragOverlay>
    </DndContext>
  )
}
