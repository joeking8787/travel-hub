import { formatDay } from '../trips/dates'
import type { Card, Day } from '../trips/model'
import { moveCard, returnToBacklog } from '../trips/planStore'
import { perform } from './perform'
import { slotLabel, type Slot } from './slots'

/** Moves a card to a day, and says where it went. Without a slot it keeps its own. */
export const sendToDay = (card: Card, day: Day, slot: Slot | null) =>
  perform(
    () => moveCard(card.id, slot, day.id),
    (moved) =>
      `Moved to ${day.id === card.dayId ? '' : `${formatDay(day.date)} • `}${slotLabel(moved.slot)}` +
      (moved.droppedTime ? `, without its ${moved.droppedTime} time` : ''),
  )

export const sendToBacklog = (card: Card) =>
  perform(() => returnToBacklog(card.id), () => `Returned “${card.title}” to the Backlog`)
