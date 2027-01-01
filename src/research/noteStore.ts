import { db } from '../db'
import type { Slot } from '../planner/slots'
import type { ResearchNote } from '../trips/model'
import { change, changeRow, newCard, type Change } from '../trips/planStore'

/** What is typed into a note. */
export type NoteText = Pick<ResearchNote, 'title' | 'content' | 'promotions'>

/** Saves what has been typed so far. Does nothing if the note is gone. */
export async function saveNote(id: string, fields: Partial<NoteText>): Promise<void> {
  await db.transaction('rw', db.trips, db.researchNotes, async () => {
    const note = await db.researchNotes.get(id)
    if (!note) return
    const updatedAt = Date.now()
    await db.researchNotes.update(id, { ...fields, updatedAt })
    await db.trips.update(note.tripId, { updatedAt })
  })
}

/** Adds an empty note and returns its id, or the id of one that is already there. */
export async function addNote(
  tripId: string,
  fields: Partial<Pick<ResearchNote, 'partId' | 'tags'>> = {},
): Promise<Change & { id: string }> {
  let id = crypto.randomUUID() as string
  const result = await change(tripId, async (writer, { researchNotes, attachments }) => {
    const filed = { partId: null, tags: [], ...fields }
    const empty = researchNotes.find(
      (note) => !note.title.trim() && !note.content.trim() && !attachments.some((item) => item.researchNoteId === note.id),
    )
    if (empty) {
      id = empty.id
      await writer.update('researchNotes', empty, filed)
      return
    }
    await writer.add('researchNotes', {
      id, tripId, title: '', linkedDayId: null, content: '', promotions: [], isPinned: false, updatedAt: Date.now(),
      order: Math.max(-1, ...researchNotes.map((note) => note.order)) + 1,
      ...filed,
    })
  })
  return { ...result, id }
}

/** Changes how a note is filed. */
export const fileNote = (id: string, fields: Partial<Pick<ResearchNote, 'partId' | 'linkedDayId' | 'isPinned'>>) =>
  changeRow('researchNotes', id, (writer, _plan, note) => writer.update('researchNotes', note, fields))

export const addTag = (id: string, tag: string) =>
  changeRow('researchNotes', id, async (writer, _plan, note) => {
    if (note.tags.some((other) => other.toLowerCase() === tag.toLowerCase())) return
    await writer.update('researchNotes', note, { tags: [...note.tags, tag] })
  })

export const removeTag = (id: string, tag: string) =>
  changeRow('researchNotes', id, (writer, _plan, note) =>
    writer.update('researchNotes', note, { tags: note.tags.filter((other) => other !== tag) }),
  )

/** Removes a note. Cards made from it stay, and its screenshots become unassigned. */
export const removeNote = (id: string) =>
  changeRow('researchNotes', id, (writer, _plan, note) => writer.remove('researchNotes', note))

export type Destination = { type: 'IDEA' } | { type: 'TODO' } | { type: 'DAY'; dayId: string; slot: Slot }

/**
 * Makes a card from a line of a note, and saves the note, whose promotions already name the card.
 * Undo removes only the card: a promotion without one shows nothing, and lines may have moved since.
 */
export const promote = (
  noteId: string,
  note: Pick<NoteText, 'content' | 'promotions'>,
  cardId: string,
  text: string,
  to: Destination,
) =>
  changeRow('researchNotes', noteId, async (writer, plan) => {
    if (to.type === 'DAY' && !plan.days.some((day) => day.id === to.dayId)) throw new Error(`No day ${to.dayId}`)
    const card =
      to.type === 'DAY'
        ? newCard(plan, to.dayId, to.slot, text)
        : newCard(plan, null, to.type === 'TODO' ? 'ACTIONS' : 'ANYTIME', text)
    await writer.add('cards', { ...card, id: cardId })
    await saveNote(noteId, note)
  })
