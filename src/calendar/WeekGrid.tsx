import { targetKey } from '../attachments/target'
import { formatDay, formatRange } from '../trips/dates'
import type { Day, TripContents } from '../trips/model'
import { coversDay } from '../trips/stays'
import { DaySummary, ribbonStyle } from './Badges'
import { dayOn, ribbonsIn, type Ribbon } from './weeks'

interface Props {
  week: string[]
  plan: TripContents
  today: string
  onOpen: (dayId: string) => void
}

/** A day's own screenshots and its cards'. */
function contentsOf(day: Day, { cards, attachments }: TripContents) {
  const mine = cards.filter((card) => card.dayId === day.id)
  const ids = new Set(mine.map((card) => card.id))
  return { cards: mine, attachments: attachments.filter((item) => item.dayId === day.id || (item.cardId && ids.has(item.cardId))) }
}

function DateLabel({ date, today }: { date: string; today: string }) {
  return (
    <span
      className={`text-[12px] font-bold whitespace-nowrap tabular-nums ${
        date === today ? 'rounded-full bg-accent px-2 text-on-accent' : ''
      }`}
    >
      {formatDay(date)}
      {date === today && <span className="sr-only"> (today)</span>}
    </span>
  )
}

const stayName = (ribbon: Ribbon) => ribbon.stay.hotelName || 'Unnamed stay'

const DATE_HEIGHT = 30
const LANE_HEIGHT = 26

/** A week as seven columns, with stays drawn across them. */
export function WeekGrid({ week, plan, today, onOpen }: Props) {
  const ribbons = ribbonsIn(week, plan.stays)
  const lanes = Math.max(0, ...ribbons.map(({ lane }) => lane + 1))
  return (
    <section
      aria-label={`Week of ${formatRange(week[0], week[6])}`}
      className="relative hidden grid-cols-7 overflow-hidden rounded-lg border border-line bg-line shadow-card md:grid"
      style={{ columnGap: 1 }}
    >
      {week.map((date) => {
        const day = dayOn(plan.days, date)
        if (!day) {
          return (
            <div key={date} className="min-h-32 bg-backdrop p-1.5 text-muted">
              <span className="flex items-start">
                <DateLabel date={date} today={today} />
              </span>
            </div>
          )
        }
        const continued = date !== day.date
        return (
          <button
            key={date}
            type="button"
            data-capture={targetKey({ type: 'DAY', id: day.id })}
            onClick={() => onOpen(day.id)}
            className="flex min-h-32 min-w-0 cursor-pointer flex-col items-stretch bg-surface p-1.5 text-left hover:bg-hover focus-visible:z-1 focus-visible:-outline-offset-2"
          >
            <span className="flex items-start" style={{ height: DATE_HEIGHT - 6 }}>
              <DateLabel date={date} today={today} />
            </span>
            <span className="sr-only">
              {plan.stays.filter((stay) => coversDay(stay, day)).map((stay) => ` Stay: ${stay.hotelName || 'Unnamed stay'}. `)}
            </span>
            <span aria-hidden className="shrink-0" style={{ height: lanes * LANE_HEIGHT }} />
            <span className="flex flex-col gap-1">
              {day.routeLabel && <span className="line-clamp-2 text-[12px] font-semibold wrap-anywhere text-ink-2">{day.routeLabel}</span>}
              {continued ? <span className="text-[11px] text-muted">Continued</span> : <DaySummary {...contentsOf(day, plan)} />}
            </span>
          </button>
        )
      })}
      {/* Clicks go through to the day underneath. The names are read out with each day. */}
      {ribbons.map((ribbon) => (
        <span
          key={ribbon.stay.id}
          aria-hidden
          data-ribbon={stayName(ribbon)}
          className={`pointer-events-none absolute z-1 truncate px-2 text-[12px] leading-[22px] font-semibold ${ribbonStyle(ribbon.color)} ${
            ribbon.starts ? 'rounded-l-full' : ''
          } ${ribbon.ends ? 'rounded-r-full' : ''}`}
          style={{
            top: DATE_HEIGHT + ribbon.lane * LANE_HEIGHT,
            height: LANE_HEIGHT - 4,
            left: `calc(${(ribbon.from / 7) * 100}% + ${ribbon.starts ? 4 : 0}px)`,
            right: `calc(${((6 - ribbon.to) / 7) * 100}% + ${ribbon.ends ? 4 : 0}px)`,
          }}
        >
          🏨 {stayName(ribbon)}
        </span>
      ))}
    </section>
  )
}

/** A week as a list of its days, for narrow screens. */
export function WeekAgenda({ week, plan, today, onOpen }: Props) {
  const ribbons = ribbonsIn(week, plan.stays)
  return (
    <section aria-label={`Agenda for ${formatRange(week[0], week[6])}`} className="md:hidden">
      <h2 className="mb-1 text-xs font-bold tracking-wider text-muted uppercase tabular-nums">{formatRange(week[0], week[6])}</h2>
      <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface shadow-card">
        {week.map((date, column) => {
          const day = dayOn(plan.days, date)
          if (!day) return null
          return (
            <li key={date}>
              <button
                type="button"
                data-capture={targetKey({ type: 'DAY', id: day.id })}
                onClick={() => onOpen(day.id)}
                className="flex min-h-14 w-full cursor-pointer flex-col items-stretch gap-1 px-3 py-2 text-left hover:bg-hover focus-visible:-outline-offset-2"
              >
                <span className="flex items-baseline gap-2">
                  <DateLabel date={date} today={today} />
                  <span className="min-w-0 truncate text-[13px] font-semibold text-ink-2">{day.routeLabel}</span>
                </span>
                {ribbons
                  .filter(({ from, to }) => from <= column && column <= to)
                  .map((ribbon) => (
                    // Runs to the edges, so that one night leads into the next.
                    <span
                      key={ribbon.stay.id}
                      className={`truncate py-0.5 text-[12px] font-semibold ${ribbonStyle(ribbon.color)} ${
                        ribbon.starts && ribbon.from === column ? 'rounded-l-full pl-2' : '-ml-3 pl-5'
                      } ${ribbon.ends && ribbon.to === column ? 'rounded-r-full pr-2' : '-mr-3 pr-5'}`}
                    >
                      <span aria-hidden>🏨 </span>
                      {stayName(ribbon)}
                    </span>
                  ))}
                {date === day.date ? <DaySummary {...contentsOf(day, plan)} /> : <span className="text-[11px] text-muted">Continued</span>}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
