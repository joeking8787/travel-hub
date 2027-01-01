import { useDndContext } from '@dnd-kit/core'
import { ChevronDown, ChevronUp, Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { Card, Day, TripContents } from '../trips/model'
import { addToBacklog } from '../trips/planStore'
import { CardRow } from './CardRow'
import { useDropPlace } from './drag'
import { perform } from './perform'
import { QuickAdd } from './QuickAdd'

/** Each filter shows the cards that have its fields, and gives them to cards added while it is on. */
const FILTERS: { label: string; short?: string; fields: Partial<Pick<Card, 'category' | 'bookingStatus'>> }[] = [
  { label: 'All', fields: {} },
  { label: 'To-Do', fields: { category: 'TODO' } },
  { label: 'Not booked', short: '!', fields: { bookingStatus: 'NOT_BOOKED' } },
  { label: 'Food', fields: { category: 'FOOD' } },
  { label: 'Shop', fields: { category: 'SHOPPING' } },
]
const SWIPE = 30

/** Cards without a day: a drawer at the side of a wide screen, and a tray to pull up on a narrow one. */
export function Backlog({ plan, selected }: { plan: TripContents; selected: Day | undefined }) {
  const { trip, days, cards, attachments } = plan
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState(FILTERS[0])
  const input = useRef<HTMLInputElement>(null)
  const swipeStart = useRef<number | null>(null)
  const dropProps = useDropPlace({ type: 'BACKLOG' })
  const dragging = useDndContext().active !== null

  const all = cards.filter((card) => card.dayId === null).sort((a, b) => b.order - a.order)
  const shown = all.filter((card) =>
    Object.entries(filter.fields).every(([field, value]) => card[field as keyof Card] === value),
  )
  const count = `${all.length} ${all.length === 1 ? 'item' : 'items'}`
  const Chevron = open ? ChevronDown : ChevronUp

  return (
    <section
      aria-label="Backlog"
      data-tray
      {...dropProps}
      // During a drag the tray only sinks: taking the card away would end a touch.
      className={`fixed inset-x-0 bottom-[calc(60px+env(safe-area-inset-bottom))] z-9 flex flex-col rounded-t-xl border border-line bg-drawer shadow-[0_-4px_12px_rgba(15,23,42,0.08)] md:bottom-0 lg:sticky lg:inset-auto lg:top-[72px] lg:z-auto lg:h-[calc(100dvh-88px)] lg:w-72 lg:shrink-0 lg:translate-y-0 lg:self-start lg:rounded-lg lg:shadow-none xl:w-80 ${
        open ? 'h-[55dvh]' : ''
      } ${dragging && open ? 'translate-y-[calc(100%-49px)]' : ''}`}
    >
      <div
        className="flex h-12 shrink-0 touch-none items-center gap-1 pr-2 lg:touch-auto lg:px-3"
        onPointerDown={(event) => (swipeStart.current = event.pointerType === 'mouse' ? null : event.clientY)}
        onPointerUp={(event) => {
          const distance = swipeStart.current === null ? 0 : event.clientY - swipeStart.current
          if (Math.abs(distance) > SWIPE) setOpen(distance < 0)
        }}
      >
        <button
          type="button"
          aria-label={`Backlog, ${count}`}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex h-12 flex-1 cursor-pointer items-center gap-2 px-4 text-xs font-bold tracking-wider uppercase lg:hidden"
        >
          <Chevron aria-hidden className="size-4 text-brand" />
          Backlog
          <span className="font-semibold text-muted tabular-nums">• {all.length}</span>
        </button>
        <p className="hidden flex-1 text-xs font-bold tracking-wider text-ink-2 uppercase lg:block">
          Backlog <span className="font-semibold text-muted tabular-nums">• {all.length}</span>
        </p>
        <button
          type="button"
          aria-label="Add to Backlog"
          onClick={() => {
            flushSync(() => setOpen(true))
            input.current?.focus()
          }}
          className="flex size-11 cursor-pointer items-center justify-center rounded-md text-brand hover:bg-brand-soft lg:hidden"
        >
          <Plus aria-hidden className="size-5" />
        </button>
      </div>
      <div className={`min-h-0 flex-1 flex-col lg:flex ${open ? 'flex' : 'hidden'}`}>
        <div className="space-y-2 border-b border-line px-3 pb-2">
          <QuickAdd
            ref={input}
            label="Backlog"
            hint="Add an idea"
            onAdd={(text) => perform(() => addToBacklog(trip.id, text, filter.fields))}
          />
          <div role="group" aria-label="Show" className="flex flex-wrap gap-1">
            {FILTERS.map((option) => (
              <button
                key={option.label}
                type="button"
                aria-label={option.label}
                title={option.short && option.label}
                aria-pressed={option === filter}
                onClick={() => setFilter(option)}
                className="h-11 min-w-11 cursor-pointer rounded-full border border-line bg-surface px-3 text-[12px] font-semibold text-ink-2 hover:bg-hover aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-surface lg:h-7 lg:min-w-7 lg:px-2.5"
              >
                {option.short ?? option.label}
              </button>
            ))}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
          {shown.length > 0 ? (
            <ul className="space-y-1.5">
              {shown.map((card) => (
                <CardRow key={card.id} card={card} days={days} current={selected} attachments={attachments} />
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-muted">
              {all.length > 0 ? 'Nothing in the Backlog matches this filter.' : 'Keep ideas and to-dos here until you give them a day.'}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
