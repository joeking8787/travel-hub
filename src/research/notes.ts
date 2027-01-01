import { formatDay } from '../trips/dates'
import type { ResearchNote, TripContents } from '../trips/model'

export type NoteFilter = { type: 'PART' | 'TAG'; value: string } | null

export const noteTitle = (note: Pick<ResearchNote, 'title'>) => note.title.trim() || 'Untitled note'

const sameText = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/** Every tag in use, once each whatever its case, in alphabetical order. */
export function tagsIn(notes: ResearchNote[]): string[] {
  const tags: string[] = []
  for (const tag of notes.flatMap((note) => note.tags)) {
    if (!tags.some((known) => sameText(known, tag))) tags.push(tag)
  }
  return tags.sort((a, b) => a.localeCompare(b))
}

/** The notes that match, pinned first and then the latest edited. Every word must appear somewhere in a note. */
export function findNotes(notes: ResearchNote[], search: string, filter: NoteFilter): ResearchNote[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  return notes
    .filter((note) => {
      if (filter?.type === 'PART' && note.partId !== filter.value) return false
      if (filter?.type === 'TAG' && !note.tags.some((tag) => sameText(tag, filter.value))) return false
      const text = [note.title, note.content, ...note.tags].join('\n').toLowerCase()
      return words.every((word) => text.includes(word))
    })
    .sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.updatedAt - a.updatedAt || a.order - b.order)
}

/** What the badge of a promoted line says, by the id of its card. */
export const badgesFor = ({ cards, days }: TripContents): Map<string, string> =>
  new Map(
    cards.map((card) => {
      const day = days.find(({ id }) => id === card.dayId)
      return [card.id, day ? `↗ Scheduled: ${formatDay(day.date)}` : '↗ Backlog']
    }),
  )
