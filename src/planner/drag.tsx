import {
  DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
  type CollisionDetection, type DragEndEvent, type Modifier,
} from '@dnd-kit/core'
import { useId, useState, type ReactNode, type SyntheticEvent } from 'react'
import type { Card, Day } from '../trips/model'
import { CATEGORY } from './labels'
import { sendToBacklog, sendToDay } from './moves'
import { slotOf, type Slot } from './slots'

/** Somewhere a card can be dropped. A day without a slot leaves the card in its own. */
type Place = { type: 'DAY'; dayId: string; slot?: Slot } | { type: 'BACKLOG' }

/** A card held but moved less than this stays put. The tray sinking may have put a slot under the finger. */
const MIN_DISTANCE = 10

/** Props that make an element pick up a card. */
export function useCardDrag(card: Card) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: card.id, data: { card } })
  const handlers = Object.fromEntries(
    Object.entries(listeners ?? {}).map(([name, pickUp]) => [
      name,
      // Dragging in a field selects its text.
      (event: SyntheticEvent) => !(event.target as Element).closest('input, textarea, select') && pickUp(event),
    ]),
  )
  return { isDragging, dragProps: { ref: setNodeRef, ...handlers } }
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
    if (found) return [{ id: found.id }]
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

// Moves are announced by their messages, and the menus do the same without dragging.
const silent = () => undefined
const SILENT = { onDragStart: silent, onDragOver: silent, onDragEnd: silent, onDragCancel: silent }

/** Lets cards be dragged between the places inside it. */
export function CardDragArea({ days, children }: { days: Day[]; children: ReactNode }) {
  const [dragged, setDragged] = useState<Card | null>(null)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // A hold, so that a swipe still scrolls.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  )

  const drop = ({ active, over, delta }: DragEndEvent) => {
    setDragged(null)
    const card = active.data.current?.card as Card
    const place = over?.data.current?.place as Place | undefined
    if (!place || Math.hypot(delta.x, delta.y) < MIN_DISTANCE) return
    if (place.type === 'BACKLOG') {
      if (card.dayId) void sendToBacklog(card)
      return
    }
    const day = days.find(({ id }) => id === place.dayId)
    const stays = card.dayId === place.dayId && (!place.slot || place.slot === slotOf(card))
    if (day && !stays) void sendToDay(card, day, place.slot ?? null)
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
      onDragCancel={() => setDragged(null)}
    >
      {children}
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
