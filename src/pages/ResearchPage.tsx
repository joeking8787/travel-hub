import { Images, NotebookPen } from 'lucide-react'
import { useEffect, useState } from 'react'
import { perform } from '../planner/perform'
import { NoteEditor } from '../research/NoteEditor'
import { NoteList } from '../research/NoteList'
import { findNotes, type NoteFilter } from '../research/notes'
import { addNote } from '../research/noteStore'
import { noteHash, NOTES_HASH, useResearchPlace, VAULT_HASH } from '../research/place'
import { Vault } from '../research/Vault'
import type { TripContents } from '../trips/model'
import { useOpenPlan } from '../trips/useOpenPlan'
import { EmptyPage } from './EmptyPage'

// Kept outside the page so that a PC comes back to the same note from another tab.
let lastNoteId: string | null = null

const TAB =
  'flex h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-[14px] font-semibold text-ink-2 hover:bg-hover aria-[current]:border-brand aria-[current]:bg-brand-soft aria-[current]:text-brand'

function Research({ plan }: { plan: TripContents }) {
  const { trip, researchNotes, attachments } = plan
  const { vault, noteId } = useResearchPlace()
  const [newId, setNewId] = useState<string | null>(null)
  const byId = (id: string | null) => researchNotes.find((note) => note.id === id)
  const chosen = byId(noteId)
  // A PC always has room for a note, so it shows one even before any is chosen.
  const shown = chosen ?? byId(lastNoteId) ?? findNotes(researchNotes, '', null)[0]
  useEffect(() => {
    if (shown) lastNoteId = shown.id
  }, [shown?.id])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [vault, noteId])

  const add = (filter: NoteFilter) =>
    void perform(async () => {
      const added = await addNote(trip.id, {
        ...(filter?.type === 'PART' && { partId: filter.value }),
        ...(filter?.type === 'TAG' && { tags: [filter.value] }),
      })
      setNewId(added.id)
      window.location.hash = noteHash(added.id)
      return added
    })

  return (
    <div className="mx-auto max-w-7xl space-y-3 py-3 md:py-4">
      <h1 className="sr-only">Research</h1>
      <nav aria-label="Research views" className={`gap-2 ${chosen && !vault ? 'hidden md:flex' : 'flex'}`}>
        <a href={NOTES_HASH} aria-current={vault ? undefined : 'true'} className={TAB}>
          <NotebookPen aria-hidden className="size-4" />
          Notes
        </a>
        <a href={VAULT_HASH} aria-current={vault ? 'true' : undefined} className={TAB}>
          <Images aria-hidden className="size-4" />
          Screenshot Vault
          <span className="tabular-nums">{attachments.length}</span>
        </a>
      </nav>
      {vault ? (
        <Vault plan={plan} />
      ) : (
        <div className="md:flex md:items-start md:gap-4">
          <div
            className={`md:sticky md:top-[72px] md:block md:max-h-[calc(100dvh-88px)] md:w-65 md:shrink-0 md:overflow-y-auto ${chosen ? 'hidden' : ''}`}
          >
            <NoteList plan={plan} shown={shown} onAdd={add} />
          </div>
          {shown && (
            <div className={`min-w-0 flex-1 md:block ${chosen ? '' : 'hidden'}`}>
              <NoteEditor key={shown.id} note={shown} plan={plan} isNew={shown.id === newId} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function ResearchPage() {
  const plan = useOpenPlan()
  if (plan === undefined) return null
  if (plan === null) return <EmptyPage title="Research" description="Collect notes and screenshots before you plan." />
  return <Research key={plan.trip.id} plan={plan} />
}
