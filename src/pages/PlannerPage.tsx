import { Menu } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { defaultDay } from '../attachments/target'
import { Sheet } from '../components/Sheet'
import { Backlog } from '../planner/Backlog'
import { DayNavigator } from '../planner/DayNavigator'
import { dayElementId, DayView } from '../planner/DayView'
import { CardDragArea, useDropPlace } from '../planner/drag'
import { setLayout, useLayout, useMedia } from '../planner/layout'
import { Matrix } from '../planner/Matrix'
import { perform } from '../planner/perform'
import { StayEditor } from '../planner/StayEditor'
import { chooseDay, passDay, showAll, useView } from '../planner/view'
import { formatDay, localToday } from '../trips/dates'
import type { PlannerLayout } from '../db'
import type { Day, TripContents } from '../trips/model'
import { addStay } from '../trips/planStore'
import { useOpenPlan } from '../trips/useOpenPlan'
import { EmptyPage } from './EmptyPage'

function DayPill({ day, number, selected }: { day: Day; number: number; selected: boolean }) {
  const dropProps = useDropPlace({ type: 'DAY', dayId: day.id })
  return (
    <button
      type="button"
      {...dropProps}
      aria-label={`Day ${number}: ${formatDay(day.date)}`}
      aria-current={selected ? 'date' : undefined}
      onClick={() => chooseDay(day.id)}
      className="h-11 min-w-11 shrink-0 rounded-full border border-line px-3 text-[13px] font-semibold whitespace-nowrap text-ink-2 tabular-nums aria-[current=date]:border-accent aria-[current=date]:bg-accent aria-[current=date]:text-on-accent"
    >
      {formatDay(day.date).split(' ').slice(0, 2).join(' ')}
    </button>
  )
}

function DayPills({ days, selected }: { days: Day[]; selected: Day | undefined }) {
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const pill = strip.current?.querySelector<HTMLElement>('[aria-current]')
    if (pill) strip.current!.scrollTo({ left: pill.offsetLeft - strip.current!.clientWidth / 2 + pill.clientWidth / 2 })
  }, [selected?.id, days.length])
  return (
    <div ref={strip} className="relative flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none] md:hidden">
      {days.map((day, index) => (
        <DayPill key={day.id} day={day} number={index + 1} selected={day === selected} />
      ))}
    </div>
  )
}

function ViewToggle({ all }: { all: boolean }) {
  const style =
    'h-11 min-w-11 cursor-pointer px-2 text-[13px] font-semibold text-ink-2 hover:bg-hover aria-pressed:bg-brand-soft aria-pressed:text-brand md:h-9 md:px-3'
  return (
    <div role="group" aria-label="View" className="flex shrink-0 overflow-hidden rounded-md border border-line-strong md:ml-auto">
      <button type="button" aria-label="1-Day" aria-pressed={!all} onClick={() => showAll(false)} className={style}>
        1<span className="hidden md:inline">-Day</span>
      </button>
      <button type="button" aria-label="All Days" aria-pressed={all} onClick={() => showAll(true)} className={style}>
        All<span className="hidden md:inline"> Days</span>
      </button>
    </div>
  )
}

/** Brings a chosen day into view, and in All Days keeps track of the one being read. */
function useDayScroll(dayId: string | undefined, all: boolean, jumps: number, dayCount: number) {
  const before = useRef({ all, jumps })
  useEffect(() => {
    if (!dayId) return
    const smooth = before.current.all === all && before.current.jumps !== jumps && !matchMedia('(prefers-reduced-motion: reduce)').matches
    before.current = { all, jumps }
    if (all) document.getElementById(dayElementId(dayId))?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' })
    else window.scrollTo(0, 0)
    // Not when `dayId` alone changes: that is the person scrolling.
  }, [all, jumps])

  useEffect(() => {
    if (!all) return
    const observer = new IntersectionObserver(
      (entries) => {
        const reached = entries.find((entry) => entry.isIntersecting)
        if (reached) passDay((reached.target as HTMLElement).dataset.day!)
      },
      // A band just below the bars at the top.
      { rootMargin: '-130px 0px -70% 0px' },
    )
    document.querySelectorAll('[data-day]').forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [all, dayCount])
}

interface ViewProps {
  plan: TripContents
  selected: Day | undefined
  onEditTrip: () => void
  /** `from` is where a popover for it goes. */
  onOpenStay: (id: string, from?: DOMRect) => void
  onAddStay: (date: string, from?: DOMRect) => void
}

/** The days as stacked sections, for a phone, a tablet or a trip without dates. */
function DayStack({ plan, selected, onEditTrip, onOpenStay, onAddStay }: ViewProps) {
  const { parts, days } = plan
  const view = useView()
  useDayScroll(selected?.id, view.all, view.jumps, days.length)
  const shown = view.all ? days : selected ? [selected] : []
  return (
    <div className={`mx-auto flex max-w-7xl pb-14 md:flex-row md:gap-6 md:pt-4 lg:pb-4 ${days.length > 0 ? '' : 'flex-col'}`}>
      <aside
        className={`w-full shrink-0 md:sticky md:top-[72px] md:block md:max-h-[calc(100dvh-88px)] md:w-60 md:self-start md:overflow-y-auto md:rounded-lg md:border md:border-line md:bg-surface md:p-2 ${
          days.length > 0 ? 'hidden' : 'py-4'
        }`}
      >
        <DayNavigator plan={plan} selected={selected} />
      </aside>
      {days.length === 0 ? (
        <p className="flex-1 text-ink-2 md:py-4">Choose a start date to begin.</p>
      ) : (
        <div className="min-w-0 flex-1">
          <div className="sticky top-[calc(56px+env(safe-area-inset-top))] z-5 -mx-4 flex h-13 items-center gap-2 bg-backdrop px-4 md:mx-0 md:px-0">
            <button
              type="button"
              aria-label="Edit trip and days"
              onClick={onEditTrip}
              className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md border border-line-strong bg-surface md:hidden"
            >
              <Menu aria-hidden className="size-5" />
            </button>
            <DayPills days={days} selected={selected} />
            <ViewToggle all={view.all} />
          </div>
          <div className={`space-y-4 ${view.all ? 'pb-[60dvh]' : ''}`}>
            {shown.map((day) => {
              const part = parts.find((candidate) => candidate.id === day.partId)
              const startsPart = view.all && part && days[days.indexOf(day) - 1]?.partId !== part.id
              return (
                <div key={day.id}>
                  {startsPart && (
                    <p className="mb-2 border-b-2 pb-1 font-bold wrap-anywhere" style={{ borderColor: part.color }}>
                      {part.title}
                      {part.subtitle && <span className="font-normal text-muted"> ({part.subtitle})</span>}
                    </p>
                  )}
                  <DayView day={day} plan={plan} onOpenStay={onOpenStay} onAddStay={onAddStay} />
                </div>
              )
            })}
          </div>
        </div>
      )}
      <Backlog plan={plan} selected={selected} />
    </div>
  )
}

function Planner({ plan, layout }: { plan: TripContents; layout: PlannerLayout }) {
  const { trip, days, stays, attachments } = plan
  const view = useView()
  const isDesktop = useMedia('(min-width: 64rem)')
  const isWide = useMedia('(min-width: 80rem)')
  const isPhone = !useMedia('(min-width: 48rem)')
  const [choosing, setChoosing] = useState(false)
  const [open, setOpen] = useState<{ stayId: string; from?: DOMRect } | null>(null)
  const selected = days.find((day) => day.id === view.dayId) ?? defaultDay(days, localToday())
  const stay = stays.find(({ id }) => id === open?.stayId)

  // The first date has just been chosen. The end date comes next, and the fields for it have moved,
  // except on a tablet, which always shows them.
  const hadDays = useRef(days.length > 0)
  useEffect(() => {
    if (!hadDays.current && days.length > 0 && (isDesktop || isPhone)) setChoosing(true)
    hadDays.current = days.length > 0
  }, [days.length])

  const views: ViewProps = {
    plan,
    selected,
    onEditTrip: () => setChoosing(true),
    onOpenStay: (stayId, from) => setOpen({ stayId, from }),
    onAddStay: (date, from) =>
      void perform(async () => {
        const added = await addStay(trip.id, date)
        setOpen({ stayId: added.id, from })
        return added
      }),
  }

  return (
    <>
      <h1 className="sr-only">Planner</h1>
      {isDesktop && days.length > 0 ? (
        <div className="mx-auto flex max-w-[1920px] gap-4 pt-4">
          <Matrix {...views} layout={layout} />
          <Backlog
            plan={plan}
            selected={selected}
            docked={layout.backlogOpen ?? isWide}
            onDock={(backlogOpen) => setLayout({ backlogOpen })}
          />
        </div>
      ) : (
        <DayStack {...views} />
      )}
      {choosing && (
        <Sheet title="Trip and days" onClose={() => setChoosing(false)}>
          <DayNavigator plan={plan} selected={selected} onChoose={() => setChoosing(false)} />
        </Sheet>
      )}
      {stay && <StayEditor key={stay.id} stay={stay} attachments={attachments} anchor={open?.from} onClose={() => setOpen(null)} />}
    </>
  )
}

export function PlannerPage() {
  const plan = useOpenPlan()
  const layout = useLayout()
  if (plan === undefined || layout === undefined) return null
  if (plan === null) return <EmptyPage title="Planner" description="Build and edit your whole itinerary, day by day." />
  return (
    <CardDragArea key={plan.trip.id} days={plan.days}>
      <Planner plan={plan} layout={layout} />
    </CardDragArea>
  )
}
