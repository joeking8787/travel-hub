import { ArrowLeft, ArrowRight, ArrowUpRight, List, ListChecks, Pin, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AttachmentStrip } from '../attachments/AttachmentStrip'
import { CaptureButton } from '../attachments/CaptureButton'
import { targetKey, type Target } from '../attachments/target'
import { openInPlanner } from '../calendar/openInPlanner'
import { FIELD, Labelled } from '../components/fields'
import { perform } from '../planner/perform'
import { QuickAdd } from '../planner/QuickAdd'
import { slotLabel, slotOf } from '../planner/slots'
import { formatDay } from '../trips/dates'
import type { ResearchNote, TripContents } from '../trips/model'
import { createEditor, linkLine, readLine, readNote, returnTo, showBadges, toggleLine, type CurrentLine } from './editor'
import { badgesFor, noteTitle } from './notes'
import { addTag, fileNote, promote, removeNote, removeTag, type Destination } from './noteStore'
import { NOTES_HASH } from './place'
import { PromoteSheet } from './PromoteSheet'
import { useAutoSave } from './useAutoSave'
import { useKeyboardInset } from './useKeyboardInset'

const STATUS = { saved: 'Saved ✓', saving: 'Saving…', failed: 'Not saved' }
const ICON_BUTTON =
  'flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-hover aria-pressed:text-brand'

interface ToolProps {
  label: string
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}

function Tool({ label, disabled, onClick, children }: ToolProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      // Keeps the cursor in the text, and with it a phone's keyboard.
      onPointerDown={(event) => event.preventDefault()}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className="flex h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 text-[13px] font-semibold text-ink-2 hover:bg-hover disabled:cursor-default disabled:opacity-40"
    >
      {children}
    </button>
  )
}

interface Props {
  note: ResearchNote
  plan: TripContents
  /** Puts the cursor in the title, for a note that was just added. */
  isNew: boolean
}

/** One note: its title, how it is filed, its text and its screenshots. Typing saves itself. */
export function NoteEditor({ note, plan, isNew }: Props) {
  const { parts, days, cards, attachments } = plan
  const target: Target = { type: 'RESEARCH', id: note.id }
  const [title, setTitle] = useState(note.title)
  const [line, setLine] = useState<CurrentLine>({ text: '', cardId: null })
  const [promoting, setPromoting] = useState<{ text: string; position: number } | null>(null)
  const { status, edit, flush, isNewer, markSaved } = useAutoSave(note.id, note.updatedAt)
  const keyboard = useKeyboardInset()
  const badges = useMemo(() => badgesFor(plan), [plan])

  const holder = useRef<HTMLDivElement>(null)
  const editor = useRef<ReturnType<typeof createEditor>>(null)
  const startPromoting = () => {
    if (!editor.current) return
    const { view } = editor.current
    const { text, cardId } = readLine(view)
    if (text && !cards.some(({ id }) => id === cardId)) setPromoting({ text, position: view.state.selection.main.head })
  }
  // The editor outlives each render, so it calls whatever is current.
  const latest = useRef({ edit, startPromoting })
  useEffect(() => {
    latest.current = { edit, startPromoting }
  })
  useEffect(() => {
    const created = createEditor(holder.current!, {
      content: note.content,
      promotions: note.promotions,
      badges,
      onEdit: () => latest.current.edit(readNote(created.view)),
      onLine: setLine,
      onPromote: () => latest.current.startPromoting(),
    })
    editor.current = created
    setLine(readLine(created.view))
    return () => created.view.destroy()
  }, [])
  useEffect(() => {
    if (editor.current) showBadges(editor.current.view, badges)
  }, [badges])
  useEffect(() => {
    // Saved in another window.
    if (!isNewer(note.updatedAt) || !editor.current) return
    setTitle(note.title)
    if (readNote(editor.current.view).content !== note.content) editor.current.replace({ ...note, badges })
  }, [note.updatedAt])

  // Runs after the window has closed and handed focus back.
  const lastPosition = useRef<number>(null)
  useEffect(() => {
    if (promoting) lastPosition.current = promoting.position
    else if (lastPosition.current !== null) {
      returnTo(editor.current!.view, lastPosition.current)
      lastPosition.current = null
    }
  }, [promoting])

  const choose = async (to: Destination) => {
    const { view } = editor.current!
    const { text, position } = promoting!
    const cardId = crypto.randomUUID()
    linkLine(view, position, cardId)
    setPromoting(null)
    await flush()
    await perform(
      () => promote(note.id, readNote(view), cardId, text, to),
      () => {
        const day = to.type === 'DAY' && days.find(({ id }) => id === to.dayId)
        return day ? `Scheduled for ${formatDay(day.date)}` : to.type === 'TODO' ? 'Added to the Backlog as a to-do' : 'Added to the Backlog'
      },
    )
    markSaved()
  }

  const remove = async () => {
    await flush()
    const removed = await perform(
      () => removeNote(note.id),
      () => `Deleted “${title.trim() || noteTitle(note)}”`,
    )
    if (removed) window.location.hash = NOTES_HASH
  }

  const card = cards.find(({ id }) => id === line.cardId)
  const mine = attachments.filter((item) => item.researchNoteId === note.id)

  return (
    <article
      aria-label={noteTitle(note)}
      data-capture={targetKey(target)}
      className="rounded-lg border border-line bg-surface shadow-card"
    >
      <div className="flex items-center gap-1 border-b border-line py-1 pr-1 pl-1 md:pl-3">
        <a href={NOTES_HASH} aria-label="All notes" className={`${ICON_BUTTON} md:hidden`}>
          <ArrowLeft aria-hidden className="size-5" />
        </a>
        <input
          aria-label="Title"
          placeholder="Title"
          autoFocus={isNew}
          autoComplete="off"
          enterKeyHint="next"
          value={title}
          onChange={(event) => {
            setTitle(event.target.value)
            edit({ title: event.target.value })
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
            event.preventDefault()
            editor.current?.view.focus()
          }}
          className="h-11 min-w-0 flex-1 rounded-md bg-transparent px-1.5 text-[18px] font-semibold placeholder:text-muted"
        />
        <button
          type="button"
          aria-label="Pin"
          title={note.isPinned ? 'Unpin' : 'Pin to the top'}
          aria-pressed={note.isPinned}
          onClick={() => void perform(() => fileNote(note.id, { isPinned: !note.isPinned }))}
          className={ICON_BUTTON}
        >
          <Pin aria-hidden className={`size-5 ${note.isPinned ? 'fill-current' : ''}`} />
        </button>
        <button type="button" aria-label="Delete note" title="Delete note" onClick={() => void remove()} className={ICON_BUTTON}>
          <Trash2 aria-hidden className="size-5" />
        </button>
      </div>

      <div className="flex flex-wrap items-end gap-2 border-b border-line p-2 md:px-4">
        {parts.length > 0 && (
          <Labelled label="Part" className="flex-1 basis-32 md:max-w-52">
            <select
              value={note.partId ?? ''}
              onChange={(event) => void perform(() => fileNote(note.id, { partId: event.target.value || null }))}
              className={FIELD}
            >
              <option value="">Any part</option>
              {parts.map((part) => (
                <option key={part.id} value={part.id}>
                  {part.title}
                </option>
              ))}
            </select>
          </Labelled>
        )}
        {days.length > 0 && (
          <Labelled label="Day" className="flex-1 basis-32 md:max-w-40">
            <select
              value={note.linkedDayId ?? ''}
              onChange={(event) => void perform(() => fileNote(note.id, { linkedDayId: event.target.value || null }))}
              className={FIELD}
            >
              <option value="">Any day</option>
              {days.map((day) => (
                <option key={day.id} value={day.id}>
                  {formatDay(day.date)}
                </option>
              ))}
            </select>
          </Labelled>
        )}
        <div className="flex min-w-0 basis-full flex-wrap items-center gap-1.5 lg:flex-1 lg:basis-60">
          {note.tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex max-w-full items-center rounded-full border border-brand-line bg-brand-soft pl-3 text-[13px] font-semibold text-brand"
            >
              <span className="truncate">{tag}</span>
              <button
                type="button"
                aria-label={`Remove tag ${tag}`}
                onClick={() => void perform(() => removeTag(note.id, tag), () => `Removed the tag “${tag}”`)}
                className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full hover:text-alert md:size-9"
              >
                <X aria-hidden className="size-4" />
              </button>
            </span>
          ))}
          <div className="w-48">
            <QuickAdd label="Tags" hint="Add a tag" onAdd={(tag) => perform(() => addTag(note.id, tag))} />
          </div>
        </div>
      </div>

      <div ref={holder} className="note-text px-0.5 py-2 md:px-1" />

      <div
        role="toolbar"
        aria-label="Line"
        style={keyboard > 0 ? { position: 'fixed', insetInline: 0, bottom: keyboard } : undefined}
        className="sticky bottom-[calc(60px+env(safe-area-inset-bottom))] z-8 flex items-center gap-1 border-y border-line bg-drawer px-2 md:bottom-0"
      >
        {card ? (
          <Tool
            label="Open in Planner"
            onClick={() => openInPlanner(days.find(({ id }) => id === card.dayId))}
          >
            <ArrowUpRight aria-hidden className="size-4 shrink-0 text-brand" />
            Planner
            <span className="hidden font-normal text-muted md:inline">{card.dayId && slotLabel(slotOf(card))}</span>
          </Tool>
        ) : (
          <Tool label="Promote line" disabled={!line.text} onClick={startPromoting}>
            <ArrowRight aria-hidden className="size-4 shrink-0 text-brand" />
            Promote
          </Tool>
        )}
        <Tool label="Bullet" onClick={() => toggleLine(editor.current!.view, 'BULLET')}>
          <List aria-hidden className="size-5" />
        </Tool>
        <Tool label="Checkbox" onClick={() => toggleLine(editor.current!.view, 'TASK')}>
          <ListChecks aria-hidden className="size-5" />
        </Tool>
        <span
          role="status"
          className={`ml-auto shrink-0 text-[12px] font-semibold ${status === 'failed' ? 'text-alert' : 'text-muted'}`}
        >
          {STATUS[status]}
        </span>
        <span>
          <CaptureButton target={target} label={`Add screenshot to ${noteTitle(note)}`} />
        </span>
      </div>

      <div className="p-3 md:px-4">
        {mine.length > 0 ? (
          <AttachmentStrip attachments={mine} />
        ) : (
          <p className="text-[13px] text-muted">
            No screenshots yet.<span className="hidden md:inline"> Press Ctrl+V or drop files anywhere on this note.</span>
          </p>
        )}
      </div>
      {promoting !== null && (
        <PromoteSheet
          text={promoting.text}
          days={days}
          linkedDayId={note.linkedDayId}
          onChoose={(to) => void choose(to)}
          onClose={() => setPromoting(null)}
        />
      )}
    </article>
  )
}
