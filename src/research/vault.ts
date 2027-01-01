import { targetOf } from '../attachments/target'
import { dayOn } from '../calendar/weeks'
import { formatDaySpan } from '../trips/dates'
import type { Attachment, Day, TripContents } from '../trips/model'
import { noteTitle } from './notes'

export const VAULT_FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'UNASSIGNED', label: 'Unassigned' },
  { id: 'DAY', label: 'By Day' },
  { id: 'RESEARCH', label: 'Research' },
] as const
export type VaultFilter = (typeof VAULT_FILTERS)[number]['id']

export interface VaultGroup {
  key: string
  title: string | null
  items: Attachment[]
}

/** The day a screenshot is for: its own, its card's, or the one its stay starts on. */
function dayFor(attachment: Attachment, { days, cards, stays }: TripContents): Day | undefined {
  const target = targetOf(attachment)
  if (target.type === 'STAY') {
    const stay = stays.find(({ id }) => id === target.id)
    return stay && dayOn(days, stay.checkInDate)
  }
  const dayId = target.type === 'CARD' ? cards.find(({ id }) => id === target.id)?.dayId : target.type === 'DAY' ? target.id : null
  return days.find(({ id }) => id === dayId)
}

/** The screenshots a filter shows. Without groups of its own, a filter gives one without a title, newest first. */
export function vaultGroups(plan: TripContents, filter: VaultFilter): VaultGroup[] {
  const { attachments, days, researchNotes } = plan
  const groups: VaultGroup[] =
    filter === 'DAY'
      ? days.map((day) => ({
          key: day.id,
          title: [formatDaySpan(day), day.routeLabel].filter(Boolean).join(' • '),
          items: attachments.filter((item) => dayFor(item, plan) === day),
        }))
      : filter === 'RESEARCH'
        ? researchNotes.map((note) => ({
            key: note.id,
            title: noteTitle(note),
            items: attachments.filter((item) => item.researchNoteId === note.id),
          }))
        : [
            {
              key: filter,
              title: null,
              items: attachments.filter((item) => filter === 'ALL' || item.targetType === 'UNASSIGNED').reverse(),
            },
          ]
  return groups.filter(({ items }) => items.length > 0)
}

export const countIn = (groups: VaultGroup[]) => groups.reduce((total, { items }) => total + items.length, 0)
