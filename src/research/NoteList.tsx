import { Camera, Pin, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { FILTER_CHIP, PRIMARY_BUTTON } from '../components/buttons'
import { formatAgo } from '../trips/dates'
import type { ResearchNote, TripContents } from '../trips/model'
import { findNotes, noteTitle, tagsIn, type NoteFilter } from './notes'
import { noteHash } from './place'

interface Props {
  plan: TripContents
  shown: ResearchNote | undefined
  onAdd: (filter: NoteFilter) => void
}

/** Every note, with search and filters. */
export function NoteList({ plan, shown, onAdd }: Props) {
  const { parts, researchNotes, attachments } = plan
  const [search, setSearch] = useState('')
  const [chosen, setChosen] = useState<NoteFilter>(null)
  const filters = [
    { label: 'All', filter: null },
    ...parts.map((part) => ({ label: part.title, filter: { type: 'PART' as const, value: part.id } })),
    ...tagsIn(researchNotes).map((tag) => ({ label: tag, filter: { type: 'TAG' as const, value: tag } })),
  ]
  // A part or tag that is gone stops filtering.
  const active = filters.find(({ filter }) => filter?.type === chosen?.type && filter?.value === chosen?.value) ?? filters[0]
  const found = findNotes(researchNotes, search, active.filter)

  return (
    <div className="space-y-3">
      <label className="relative block">
        <Search aria-hidden className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
        <input
          type="search"
          aria-label="Search research"
          placeholder="Search research…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="h-11 w-full rounded-md border border-line-strong bg-surface pr-2 pl-9"
        />
      </label>
      {filters.length > 1 && (
        <div role="group" aria-label="Show" className="flex flex-wrap gap-1">
          {filters.map((option) => (
            <button
              key={`${option.filter?.type}:${option.filter?.value}`}
              type="button"
              aria-pressed={option === active}
              onClick={() => setChosen(option.filter)}
              className={FILTER_CHIP}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        onClick={() => {
          setSearch('') // so that the new note is in the list
          onAdd(active.filter)
        }}
        className={`${PRIMARY_BUTTON} w-full`}
      >
        <Plus aria-hidden className="size-5" />
        New Research Note
      </button>
      {found.length > 0 ? (
        <ul aria-label="Notes" className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
          {found.map((note) => {
            const count = attachments.filter((item) => item.researchNoteId === note.id).length
            const part = parts.find(({ id }) => id === note.partId)
            return (
              <li key={note.id}>
                <a
                  href={noteHash(note.id)}
                  aria-current={note === shown ? 'true' : undefined}
                  className="flex min-h-14 items-center gap-2 border-l-4 border-transparent px-3 py-2 hover:bg-hover md:aria-[current]:border-brand md:aria-[current]:bg-brand-soft"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{noteTitle(note)}</span>
                    <span className="flex items-center gap-1 text-[12px] text-muted tabular-nums">
                      {part && <span className="truncate">{part.title} •</span>}
                      {count > 0 && (
                        <span className="flex shrink-0 items-center gap-0.5">
                          {count}
                          <Camera aria-label={count === 1 ? 'screenshot' : 'screenshots'} className="size-3.5" /> •
                        </span>
                      )}
                      <span className="shrink-0">{formatAgo(note.updatedAt)}</span>
                    </span>
                  </span>
                  {note.isPinned && <Pin aria-label="Pinned" className="size-4 shrink-0 fill-current text-brand" />}
                </a>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-[13px] text-muted">
          {researchNotes.length > 0 ? 'No notes match.' : 'Keep links, tips and ideas here, then promote the good ones to your plan.'}
        </p>
      )}
    </div>
  )
}
