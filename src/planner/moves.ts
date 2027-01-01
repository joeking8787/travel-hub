import { formatDay } from '../trips/dates'
import type { Card, Day } from '../trips/model'
import { moveCard, returnToBacklog } from '../trips/planStore'
import { perform } from './perform'
import { slotLabel, slotOf, type Slot } from './slots'

/** Moves a card to a day, and says where it went. Without a slot it keeps its own. `beforeId` is as for `moveCard`. */
export const sendToDay = (card: Card, day: Day, slot: Slot | null, beforeId: string | null = null) =>
  perform(
    () => moveCard(card.id, slot, day.id, beforeId),
    (moved) => {
      if (day.id === card.dayId && moved.slot === slotOf(card)) return `Reordered “${card.title}”`
      return (
        `Moved to ${day.id === card.dayId ? '' : `${formatDay(day.date)} • `}${slotLabel(moved.slot)}` +
        (moved.droppedTime ? `, without its ${moved.droppedTime} time` : '')
      )
    },
  )

export const sendToBacklog = (card: Card) =>
  perform(() => returnToBacklog(card.id), () => `Returned “${card.title}” to the Backlog`)
