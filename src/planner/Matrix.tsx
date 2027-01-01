import {
  BedDouble, CalendarDays, ChevronDown, ChevronRight, Columns4, Compass, ClipboardCheck, MapPin, PanelsTopLeft, Plane, Plus, Rows3, Search,
  SquareCheck, Trash2, type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { AttachmentStrip } from '../attachments/AttachmentStrip'
import { CaptureButton } from '../attachments/CaptureButton'
import { SECTION_LABEL, targetKey, type Target } from '../attachments/target'
import { SECONDARY_BUTTON } from '../components/buttons'
import { InlineText } from '../components/InlineText'
import type { PlannerLayout } from '../db'
import { formatDaySpan } from '../trips/dates'
import { SECTION_GROUPS, type Card, type Day, type Part, type TripContents } from '../trips/model'
import { addDay, removeDay, updateItem, updateTrip } from '../trips/planStore'
import { readTrip } from '../trips/tripStore'
import { dayElementId } from './DayView'
import { useDropPlace } from './drag'
import { setLayout } from './layout'
import { countCards, groupRows, NO_FILTER, rowsFor, showsCard, type Filter, type Row } from './rows'
import { CategoryCell, dayPictures, SMALL_CAPTURE, StayCell } from './MatrixCells'
import { backlogNote, perform } from './perform'
import { chooseDay, passDay, useView } from './view'

type Section = Card['sectionGroup']

const COLUMNS: Record<Section, { icon: LucideIcon; width: number; head: string; chip: string; ink: string }> = {
  TRANSIT: {
    icon: Plane, width: 20, ink: 'text-transit-ink', head: 'bg-transit-soft text-transit-ink',
    chip: 'aria-pressed:border-transit-line aria-pressed:bg-transit-soft aria-pressed:text-transit-ink',
  },
  PLANS_BOOKINGS: {
    icon: Compass, width: 27, ink: 'text-activity-ink', head: 'bg-activity-soft text-activity-ink',
    chip: 'aria-pressed:border-activity-line aria-pressed:bg-activity-soft aria-pressed:text-activity-ink',
  },
  ACTION_NOTES: {
    icon: ClipboardCheck, width: 20, ink: 'text-alert', head: 'bg-alert-soft text-alert',
    chip: 'aria-pressed:border-alert-line aria-pressed:bg-alert-soft aria-pressed:text-alert',
  },
}

const TOOL =
  'inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3 text-[13px] font-medium whitespace-nowrap text-ink-2 hover:bg-hover disabled:cursor-default disabled:opacity-50 pointer-coarse:h-11'
const ON = 'aria-pressed:border-brand-line aria-pressed:bg-brand-soft aria-pressed:text-brand'
const OFF = 'aria-[pressed=false]:text-muted aria-[pressed=false]:line-through'

function Count({ value, label, dot }: { value: number; label: string; dot: string }) {
  return (
    <span className="flex items-center gap-1.5 whitespace-nowrap">
      <span aria-hidden className={`size-2 rounded-full ${dot}`} />
      <span>
        <b className="text-ink">{value}</b> {label}
      </span>
    </span>
  )
}

function Header({ plan, onEditTrip }: { plan: TripContents; onEditTrip: () => void }) {
  const { trip, cards } = plan
  const { booked, todo, done } = countCards(cards)
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
      <div className="flex min-w-0 flex-1 flex-col items-start">
        <InlineText
          value={trip.title}
          label="Edit trip title"
          onSave={(title) => perform(() => updateTrip(trip.id, { title }))}
          className="text-[22px] font-bold"
        />
        <button
          type="button"
          aria-label="Edit trip and days"
          title="Change dates, add or remove parts and days"
          onClick={onEditTrip}
          className="flex min-h-7 cursor-pointer items-center gap-1.5 rounded-md px-1.5 text-[13px] text-muted tabular-nums hover:bg-hover hover:text-ink pointer-coarse:min-h-11"
        >
          <CalendarDays aria-hidden className="size-4" />
          {trip.dateRangeLabel} · Dates, parts & days
        </button>
      </div>
      <p role="status" aria-label="Progress" className="flex gap-4 text-ink-2 tabular-nums">
        <Count value={booked} label="booked" dot="bg-booked" />
        <Count value={todo} label="to-do" dot="bg-alert" />
        <Count value={done} label="done" dot="bg-muted" />
      </p>
    </div>
  )
}

function Toolbar({ parts, filter, onFilter, layout }: { parts: Part[]; filter: Filter; onFilter: (filter: Filter) => void; layout: PlannerLayout }) {
  const { consolidated, compact, stayColumn, hidden } = layout
  return (
    <div
      role="toolbar"
      aria-label="Planner view"
      className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface p-2.5 shadow-card"
    >
      <label className="relative min-w-40 flex-1 xl:max-w-72">
        <Search aria-hidden className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
        <input
          type="search"
          aria-label="Search the plan"
          placeholder="Search flights, hotels, spots…"
          value={filter.query}
          onChange={(event) => onFilter({ ...filter, query: event.target.value })}
          className="h-9 w-full rounded-lg border border-line bg-drawer pr-2 pl-9 text-[14px] pointer-coarse:h-11"
        />
      </label>
      {parts.length > 0 && (
        <div role="group" aria-label="Part" className="flex max-w-full min-w-0 overflow-x-auto rounded-lg bg-hover p-0.5 [scrollbar-width:none]">
          {[null, ...parts].map((part) => (
            <button
              key={part?.id ?? ''}
              type="button"
              aria-pressed={filter.partId === (part?.id ?? null)}
              onClick={() => onFilter({ ...filter, partId: part?.id ?? null })}
              className="h-8 max-w-44 shrink-0 cursor-pointer truncate rounded-md px-3 text-[13px] font-medium text-ink-2 hover:text-ink aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:shadow-card pointer-coarse:h-11"
            >
              {part?.title ?? 'All'}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        aria-pressed={filter.actionsOnly}
        onClick={() => onFilter({ ...filter, actionsOnly: !filter.actionsOnly })}
        className={`${TOOL} aria-pressed:border-alert-line aria-pressed:bg-alert-soft aria-pressed:text-alert`}
      >
        <SquareCheck aria-hidden className="size-4 text-alert" />
        Action items only
      </button>
      <div role="group" aria-label="Columns" className="ml-auto flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={stayColumn}
          disabled={consolidated}
          title={stayColumn ? 'Show stays with the day' : 'Give stays their own column'}
          onClick={() => setLayout({ stayColumn: !stayColumn })}
          className={`${TOOL} aria-pressed:border-stay-line aria-pressed:bg-stay-soft aria-pressed:text-stay-ink`}
        >
          <BedDouble aria-hidden className="size-4" />
          {stayColumn ? 'Stay own column' : 'Stay inside Day'}
        </button>
        {SECTION_GROUPS.map((section) => {
          const shown = !hidden.includes(section)
          return (
            <button
              key={section}
              type="button"
              aria-pressed={shown}
              title={`${shown ? 'Hide' : 'Show'} ${SECTION_LABEL[section]}`}
              onClick={() => setLayout({ hidden: shown ? [...hidden, section] : hidden.filter((other) => other !== section) })}
              className={`${TOOL} ${COLUMNS[section].chip} ${OFF}`}
            >
              {SECTION_LABEL[section]}
            </button>
          )
        })}
        <button type="button" onClick={() => setLayout({ consolidated: !consolidated })} className={TOOL}>
          {consolidated ? <Columns4 aria-hidden className="size-4" /> : <PanelsTopLeft aria-hidden className="size-4" />}
          {consolidated ? 'Expand Columns' : 'Consolidate All'}
        </button>
        <button type="button" aria-pressed={compact} onClick={() => setLayout({ compact: !compact })} className={`${TOOL} ${ON}`}>
          <Rows3 aria-hidden className="size-4" />
          Compact
        </button>
      </div>
    </div>
  )
}

/** Tab in a cell's field goes to the next cell, and Shift+Tab to the one before. After Escape it goes to the next control as usual. */
function useCellTabs() {
  const leaving = useRef(false)
  return (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Tab') {
      if (event.key !== 'Shift') leaving.current = event.key === 'Escape'
      return
    }
    const from = event.target as HTMLElement
    const left = leaving.current
    leaving.current = false
    const cell = from.closest('[data-cell]')
    if (left || !cell || !from.matches('[data-cell-stop], [data-inline-edit]')) return
    const cells = [...event.currentTarget.querySelectorAll('[data-cell]')]
    const next = cells[cells.indexOf(cell) + (event.shiftKey ? -1 : 1)]?.querySelector<HTMLElement>('[data-cell-stop]')
    if (!next) return // out of the table
    event.preventDefault()
    next.focus()
  }
}

interface CellProps {
  plan: TripContents
  layout: PlannerLayout
  isShown: (card: Card) => boolean
  onOpenStay: (id: string, from: DOMRect) => void
  onAddStay: (date: string, from: DOMRect) => void
}

const CELL = 'h-px border-b border-line align-top font-normal not-last:border-r'

function DayHeading({ row, plan, layout, onOpenStay, onAddStay }: CellProps & { row: Row }) {
  const { day } = row
  const { days } = plan
  const label = formatDaySpan(day)
  const target: Target = { type: 'DAY', id: day.id }
  const atAnEnd = days.length > 1 && (day === days[0] || day === days.at(-1))
  return (
    <div className="group/day relative px-4 py-3 in-data-compact:px-3 in-data-compact:py-1">
      <div>
        <h3 className="text-[16px] leading-7 font-semibold tabular-nums">{label}</h3>
        <span className="absolute top-2.5 right-1 flex rounded-md bg-drawer pointer-coarse:static in-data-compact:top-0.5 opacity-0 group-focus-within/day:opacity-100 group-hover/day:opacity-100 pointer-coarse:opacity-100">
          <CaptureButton target={target} label={`Add screenshot to ${label}`} className={SMALL_CAPTURE} />
          {atAnEnd && (
            <button
              type="button"
              aria-label={`Remove ${label}`}
              title="Remove day"
              onClick={() => void perform(() => removeDay(day.id), (change) => `Removed ${label}.${backlogNote(change)}`)}
              className={SMALL_CAPTURE}
            >
              <Trash2 aria-hidden className="size-4" />
            </button>
          )}
        </span>
      </div>
      <div className="flex items-start gap-1 text-[14px] text-muted">
        <MapPin aria-hidden className="mt-1.5 size-4 shrink-0" />
        <InlineText
          value={day.routeLabel}
          label="Edit route"
          placeholder="City A -> City B"
          onSave={(text) => perform(() => updateItem('days', day.id, { routeLabel: text.replace(/\s*->\s*/g, ' → ') }))}
          className="-ml-0.5 md:min-h-7 pointer-coarse:min-h-11"
        />
      </div>
      {!layout.consolidated && !layout.stayColumn && (
        <div className="mt-2 border-t border-line pt-2 in-data-compact:mt-1 in-data-compact:pt-1">
          <StayCell row={row} plan={plan} titled onOpen={onOpenStay} onAdd={onAddStay} />
        </div>
      )}
      {!layout.consolidated && (
        <AttachmentStrip attachments={dayPictures(day, plan).filter((item) => !item.section)} size="size-10 pointer-coarse:size-11" />
      )}
    </div>
  )
}

/** One category of a day, when they all share a column. */
function Stacked({ label, ink, children }: { label: string; ink: string; children: ReactNode }) {
  return (
    <div className="flex border-b border-line last:border-b-0">
      <p className={`w-28 shrink-0 py-3.5 pl-4 text-[12px] leading-6 font-bold tracking-wider uppercase in-data-compact:py-1 ${ink}`}>{label}</p>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

function DayRow({ row, ...props }: CellProps & { row: Row }) {
  const { plan, layout, isShown, onOpenStay, onAddStay } = props
  const { day } = row
  const shown = SECTION_GROUPS.filter((section) => !layout.hidden.includes(section))
  const dropProps = useDropPlace({ type: 'DAY', dayId: day.id })
  const pictures = dayPictures(day, plan)
  return (
    <tr
      id={dayElementId(day.id)}
      data-day={day.id}
      data-capture={targetKey({ type: 'DAY', id: day.id })}
      aria-label={formatDaySpan(day)}
      onFocusCapture={() => passDay(day.id)}
      onPointerDownCapture={() => passDay(day.id)}
      {...dropProps}
      className="h-40 scroll-mt-28 in-data-compact:h-auto"
    >
      <th scope="row" className={`${CELL} bg-drawer text-left`}>
        <DayHeading row={row} {...props} />
      </th>
      {layout.consolidated ? (
        <td className={CELL}>
          <Stacked label="Stay" ink="text-stay-ink">
            <div className="px-4 py-3 in-data-compact:px-3 in-data-compact:py-1">
              <StayCell row={row} plan={plan} onOpen={onOpenStay} onAdd={onAddStay} />
            </div>
          </Stacked>
          {shown.map((section) => (
            <Stacked key={section} label={{ TRANSIT: 'Transit', PLANS_BOOKINGS: 'Plans', ACTION_NOTES: 'Actions' }[section]} ink={COLUMNS[section].ink}>
              <CategoryCell row={row} section={section} plan={plan} isShown={isShown} own={false} />
            </Stacked>
          ))}
          {pictures.length > 0 && (
            <Stacked label="Screenshots" ink="text-muted">
              <div className="px-4 py-2 in-data-compact:px-3 in-data-compact:py-0.5">
                <AttachmentStrip attachments={pictures} size="size-10 pointer-coarse:size-11" />
              </div>
            </Stacked>
          )}
        </td>
      ) : (
        <>
          {layout.stayColumn && (
            <td className={CELL}>
              <div className="px-4 py-3 in-data-compact:px-3 in-data-compact:py-1">
                <StayCell row={row} plan={plan} onOpen={onOpenStay} onAdd={onAddStay} />
              </div>
            </td>
          )}
          {shown.map((section) => (
            <td key={section} className={CELL}>
              <CategoryCell row={row} section={section} plan={plan} isShown={isShown} />
            </td>
          ))}
        </>
      )}
    </tr>
  )
}

function PartBand({ part, count, span, open, onToggle }: { part: Part | undefined; count: number; span: number; open: boolean; onToggle: () => void }) {
  const Chevron = open ? ChevronDown : ChevronRight
  const name = part?.title ?? 'Other days'
  return (
    <tr>
      <th colSpan={span} scope="rowgroup" className="border-b border-line bg-hover p-0 text-left font-normal">
        <div className="flex min-h-10 items-center gap-1 border-l-4 px-2" style={{ borderColor: part?.color ?? 'transparent' }}>
          <button
            type="button"
            aria-label={`${open ? 'Collapse' : 'Expand'} ${name}`}
            aria-expanded={open}
            onClick={onToggle}
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-2 hover:bg-surface pointer-coarse:size-11"
          >
            <Chevron aria-hidden className="size-4" />
          </button>
          <h2 className="flex min-w-0 items-center font-bold">
            {part ? (
              <InlineText
                value={part.title}
                label="Edit part title"
                onSave={(title) => perform(() => updateItem('parts', part.id, { title }))}
                className="tracking-wide"
              />
            ) : (
              name
            )}
          </h2>
          {part?.subtitle && (
            <InlineText
              value={part.subtitle}
              label="Edit part subtitle"
              placeholder=""
              onSave={(subtitle) => perform(() => updateItem('parts', part.id, { subtitle }))}
              className="text-ink-2"
            />
          )}
          <span className="text-[13px] whitespace-nowrap text-muted">
            ({count} {count === 1 ? 'day' : 'days'})
          </span>
          <button
            type="button"
            tabIndex={-1}
            aria-hidden
            onClick={onToggle}
            className="ml-auto h-8 cursor-pointer rounded-md px-2 text-[13px] text-muted hover:text-ink pointer-coarse:h-11"
          >
            {open ? 'Collapse' : 'Expand'}
          </button>
        </div>
      </th>
    </tr>
  )
}

const HEAD = 'sticky top-[calc(56px+env(safe-area-inset-top))] z-5 border-b border-line first:rounded-tl-xl last:rounded-tr-xl not-last:border-r p-0 text-left'

function ColumnHead({ icon: Icon, style, children }: { icon: LucideIcon; style: string; children: ReactNode }) {
  return (
    <th scope="col" className={`${HEAD} ${style}`}>
      <span className="flex h-11 items-center gap-2 px-4 text-[12px] font-bold tracking-wider uppercase in-data-compact:h-9 in-data-compact:px-3">
        <Icon aria-hidden className="hidden size-4 shrink-0 xl:block" />
        <span className="truncate">{children}</span>
      </span>
    </th>
  )
}

interface Props extends Omit<CellProps, 'isShown'> {
  selected: Day | undefined
  onEditTrip: () => void
}

/** The whole trip as a table: a row for each day and, unless consolidated, a column for each category. */
export function Matrix({ selected, onEditTrip, ...props }: Props) {
  const { plan, layout } = props
  const { trip, parts, days } = plan
  const view = useView()
  const [filter, setFilter] = useState(NO_FILTER)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const onKeyDown = useCellTabs()

  // A part that has been removed is no longer a choice.
  const active = parts.some(({ id }) => id === filter.partId) ? filter : { ...filter, partId: null }
  const filtering = active.query.trim() !== '' || active.actionsOnly
  const rows = rowsFor(plan, active)
  const shown = SECTION_GROUPS.filter((section) => !layout.hidden.includes(section))
  const widths = layout.consolidated
    ? [18, 82]
    : [layout.stayColumn ? 14 : 19, ...(layout.stayColumn ? [15] : []), ...shown.map((section) => COLUMNS[section].width)]
  const total = widths.reduce((sum, width) => sum + width)

  // Goes to a day that is chosen elsewhere, or that was being worked on before.
  const first = useRef(true)
  useEffect(() => {
    const opening = first.current
    first.current = false
    if (!selected || (opening && selected === days[0])) return
    if (!document.getElementById(dayElementId(selected.id))) {
      setFilter(NO_FILTER)
      setCollapsed(new Set())
    }
    const smooth = !opening && !matchMedia('(prefers-reduced-motion: reduce)').matches
    const frame = requestAnimationFrame(() =>
      document.getElementById(dayElementId(selected.id))?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' }),
    )
    return () => cancelAnimationFrame(frame)
  }, [view.jumps])

  async function addLast() {
    if (!(await perform(() => addDay(trip.id, 'END'), () => 'Added a day'))) return
    const day = (await readTrip(trip.id))?.days.at(-1)
    if (day) chooseDay(day.id)
  }

  return (
    <div className="min-w-0 flex-1 space-y-3">
      <Header plan={plan} onEditTrip={onEditTrip} />
      <Toolbar parts={parts} filter={active} onFilter={setFilter} layout={layout} />
      <div className="rounded-xl border border-line bg-surface shadow-card">
        <table
          aria-label="Itinerary"
          data-compact={layout.compact || undefined}
          onKeyDown={onKeyDown}
          className="w-full table-fixed border-separate border-spacing-0 text-[15px] data-compact:text-[14px]"
        >
          <colgroup>
            {widths.map((width, index) => (
              <col key={index} style={{ width: `${(width / total) * 100}%` }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <ColumnHead icon={CalendarDays} style="bg-drawer text-ink-2">
                {layout.consolidated || layout.stayColumn ? 'Day / Route' : 'Day · Route · Stay'}
              </ColumnHead>
              {layout.consolidated ? (
                <ColumnHead icon={PanelsTopLeft} style="bg-drawer text-ink-2">
                  Itinerary
                </ColumnHead>
              ) : (
                <>
                  {layout.stayColumn && (
                    <ColumnHead icon={BedDouble} style="bg-stay-soft text-stay-ink">
                      Stay
                    </ColumnHead>
                  )}
                  {shown.map((section) => (
                    <ColumnHead key={section} icon={COLUMNS[section].icon} style={COLUMNS[section].head}>
                      {SECTION_LABEL[section]}
                    </ColumnHead>
                  ))}
                </>
              )}
            </tr>
          </thead>
          {groupRows(rows, parts).map(({ part, rows: group }) => {
            const key = part?.id ?? ''
            const open = filtering || !collapsed.has(key)
            return (
              <tbody key={group[0].day.id}>
                {(part || parts.length > 0) && (
                  <PartBand
                    part={part}
                    count={group.length}
                    span={widths.length}
                    open={open}
                    onToggle={() => {
                      const next = new Set(collapsed)
                      if (!next.delete(key)) next.add(key)
                      setCollapsed(next)
                    }}
                  />
                )}
                {open &&
                  group.map((row) => <DayRow key={row.day.id} row={row} {...props} isShown={(card) => showsCard(active, card)} />)}
              </tbody>
            )
          })}
        </table>
        {rows.length === 0 && (
          <div className="p-6 text-center text-ink-2">
            <p>Nothing in the plan matches.</p>
            <button type="button" onClick={() => setFilter(NO_FILTER)} className={`mt-3 ${SECONDARY_BUTTON}`}>
              Clear filters
            </button>
          </div>
        )}
        <button
          type="button"
          aria-label="Add day at the end"
          onClick={() => void addLast()}
          className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-1 rounded-b-xl text-[13px] font-semibold text-brand hover:bg-brand-soft"
        >
          <Plus aria-hidden className="size-4" />
          Day
        </button>
      </div>
    </div>
  )
}
