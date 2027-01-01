import { BedDouble, Plus } from 'lucide-react'
import { AttachmentStrip } from '../attachments/AttachmentStrip'
import { CaptureButton } from '../attachments/CaptureButton'
import { SECTION_LABEL, targetKey, type Target } from '../attachments/target'
import { countDays, formatDay } from '../trips/dates'
import type { Card, Day, TripContents } from '../trips/model'
import { addCard } from '../trips/planStore'
import { useDropPlace } from './drag'
import type { Row } from './rows'
import { MatrixCard } from './MatrixCard'
import { perform } from './perform'
import { QuickAdd } from './QuickAdd'
import { inDayOrder, slotOf, type Slot } from './slots'

type Section = Card['sectionGroup']

const SECTIONS: Record<Section, { slot: Slot; empty: string; hint: string }> = {
  TRANSIT: { slot: 'TRANSIT', empty: 'No transit scheduled', hint: '+ Add… 08:05 Flight' },
  PLANS_BOOKINGS: { slot: 'ANYTIME', empty: 'Nothing planned', hint: '+ Add… Dinner: or 14:00' },
  ACTION_NOTES: { slot: 'ACTIONS', empty: 'All clear', hint: '+ Add…' },
}

/** For what is out of the way until the cell is pointed at. */
const IN_CELL = 'opacity-0 group-hover/cell:opacity-100 group-focus-within/cell:opacity-100 pointer-coarse:opacity-100'
export const SMALL_CAPTURE =
  'flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-brand-soft hover:text-brand pointer-coarse:size-11'
/** Keeps what Tab goes to clear of the bars at the top. */
const CLEAR = 'scroll-mt-36 scroll-mb-4'

/** The cards of one day and category, and a field to add more. */
export function CategoryCell({
  row: { day, cards },
  section,
  plan,
  isShown,
  own = true,
}: {
  row: Row
  section: Section
  plan: TripContents
  /** Whether the filters would show a new card. */
  isShown: (card: Card) => boolean
  /** Whether screenshots added here belong to this cell rather than to the whole day. */
  own?: boolean
}) {
  const { slot, empty, hint } = SECTIONS[section]
  const label = `${formatDay(day.date)}, ${SECTION_LABEL[section]}`
  const mine = inDayOrder(cards.filter((card) => card.sectionGroup === section))
  const target: Target = own ? { type: 'DAY', id: day.id, section } : { type: 'DAY', id: day.id }
  const pictures = own ? plan.attachments.filter((item) => item.dayId === day.id && item.section === section) : []
  const dropProps = useDropPlace({ type: 'DAY', dayId: day.id, section })
  return (
    <div
      role="group"
      aria-label={label}
      data-cell
      data-capture={targetKey(target)}
      {...dropProps}
      className="group/cell flex h-full flex-col px-4 py-3 in-data-compact:px-3 in-data-compact:py-1"
    >
      {mine.length > 0 ? (
        <ul className={section === 'PLANS_BOOKINGS' ? 'space-y-1 in-data-compact:space-y-0' : 'space-y-2 in-data-compact:space-y-1'}>
          {mine.map((card) => (
            <MatrixCard
              key={card.id}
              card={card}
              day={day}
              days={plan.days}
              sequence={mine.filter((other) => !other.exactTime && slotOf(other) === slotOf(card)).map(({ id }) => id)}
              attachments={plan.attachments}
            />
          ))}
        </ul>
      ) : (
        <p className="text-[13px] leading-6 text-muted italic opacity-70 group-focus-within/cell:hidden">{empty}</p>
      )}
      <AttachmentStrip attachments={pictures} size="size-10 pointer-coarse:size-11" />
      <div className={`mt-1 in-data-compact:mt-0 flex items-center gap-1 ${IN_CELL}`}>
        <QuickAdd
          label={label}
          hint={hint}
          onAdd={(text) =>
            perform(
              () => addCard(day.id, slot, text),
              (added) => (isShown(added.card) ? null : `Added “${added.card.title}”, which the filters hide`),
            )
          }
          className={`h-7 in-data-compact:h-6 w-full min-w-0 rounded-md border border-transparent bg-transparent px-1.5 text-[14px] placeholder:text-muted hover:border-line focus:border-brand focus:bg-surface pointer-coarse:h-11 ${CLEAR}`}
        />
        <CaptureButton target={target} label={`Add screenshot to ${label}`} className={SMALL_CAPTURE} />
      </div>
    </div>
  )
}

/** Where a day's night is spent. */
export function StayCell({
  row: { day, stays },
  plan,
  titled = false,
  onOpen,
  onAdd,
}: {
  row: Row
  plan: TripContents
  /** Shows what it is, when there is no column heading to say so. */
  titled?: boolean
  onOpen: (id: string, from: DOMRect) => void
  onAdd: (date: string, from: DOMRect) => void
}) {
  return (
    <div role="group" aria-label={`${formatDay(day.date)}, Stay`} data-cell className="group/cell space-y-2">
      {titled && (
        <p className="mb-0.5 flex items-center gap-1.5 text-[12px] font-bold tracking-wider text-stay-ink uppercase">
          <BedDouble aria-hidden className="size-4" />
          Stay
        </p>
      )}
      {stays.map((stay, index) => {
        const name = stay.hotelName || 'Unnamed stay'
        const nights = countDays(stay.checkInDate, stay.checkOutDate)
        const night = Math.max(1, countDays(stay.checkInDate, day.date) + 1)
        const target: Target = { type: 'STAY', id: stay.id }
        return (
          <div key={stay.id} data-capture={targetKey(target)} className="relative">
            <div>
              <button
                type="button"
                aria-label={`Stay: ${name}`}
                data-cell-stop={index === 0 ? '' : undefined}
                onClick={(event) => onOpen(stay.id, event.currentTarget.getBoundingClientRect())}
                className={`-mx-1.5 cursor-pointer rounded-md px-1.5 py-0.5 text-left leading-5 wrap-anywhere hover:bg-hover pointer-coarse:min-h-11 ${titled ? '' : 'font-medium'} ${CLEAR}`}
              >
                {name}
                {stay.roomDetails && <span className="text-ink-2"> ({stay.roomDetails})</span>}
                {stay.breakfastIncluded && <span className="text-[13px] font-normal text-muted"> • Breakfast</span>}
                {!titled && (
                  <span className="mt-1.5 block w-max rounded-[5px] border border-stay-line bg-stay-soft px-1.5 text-[12px] leading-5 font-semibold text-stay-ink tabular-nums in-data-compact:mt-0.5">
                    {nights === 1 ? '1 night' : `Night ${night} of ${nights}`}
                  </span>
                )}
              </button>
              <AttachmentStrip attachments={plan.attachments.filter((item) => item.stayId === stay.id)} size="size-10 pointer-coarse:size-11" />
            </div>
            <span className={`absolute -top-1 -right-2 rounded-md bg-surface pointer-coarse:static ${IN_CELL}`}>
              <CaptureButton target={target} label={`Add screenshot to ${name}`} className={SMALL_CAPTURE} />
            </span>
          </div>
        )
      })}
      {stays.length === 0 && (
        <button
          type="button"
          data-cell-stop
          onClick={(event) => onAdd(day.date, event.currentTarget.getBoundingClientRect())}
          className={`-ml-1.5 flex min-h-7 cursor-pointer items-center gap-1 rounded-md px-1.5 text-[13px] text-muted hover:bg-stay-soft hover:text-stay-ink pointer-coarse:min-h-11 ${CLEAR}`}
        >
          <Plus aria-hidden className="size-4" />
          Add stay
        </button>
      )}
    </div>
  )
}

/** Every screenshot of a day itself. Those of its cards and stays are shown with them. */
export const dayPictures = (day: Day, plan: TripContents) => plan.attachments.filter((item) => item.dayId === day.id)
