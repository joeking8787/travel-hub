import { useState } from 'react'
import { defaultDay } from '../attachments/target'
import { FIELD, Labelled } from '../components/fields'
import { Sheet } from '../components/Sheet'
import { SLOTS } from '../planner/slots'
import { useView } from '../planner/view'
import { formatDay, localToday } from '../trips/dates'
import type { Day } from '../trips/model'
import type { Destination } from './noteStore'

const CHOICE =
  'min-h-11 cursor-pointer rounded-md border border-brand-line bg-brand-soft px-2 text-[13px] font-semibold text-brand hover:border-brand'

interface Props {
  text: string
  days: Day[]
  /** The day the note is about. */
  linkedDayId: string | null
  onChoose: (to: Destination) => void
  onClose: () => void
}

/** Asks where a line of a note goes. One tap on any choice does it. */
export function PromoteSheet({ text, days, linkedDayId, onChoose, onClose }: Props) {
  const view = useView()
  const has = (id: string | null) => days.find((day) => day.id === id)
  const [dayId, setDayId] = useState((has(linkedDayId) ?? has(view.dayId) ?? defaultDay(days, localToday()))?.id)
  return (
    <Sheet title="Promote to" onClose={onClose}>
      <p className="line-clamp-3 border-l-4 border-brand-line pl-2 wrap-anywhere text-ink-2">{text}</p>
      <div className="mt-4 grid grid-cols-2 gap-1.5">
        <button type="button" onClick={() => onChoose({ type: 'IDEA' })} className={CHOICE}>
          Backlog Idea
        </button>
        <button type="button" onClick={() => onChoose({ type: 'TODO' })} className={CHOICE}>
          Backlog To-Do
        </button>
      </div>
      {dayId && (
        <div className="mt-4 space-y-2 border-t border-line pt-3">
          <Labelled label="Day">
            <select value={dayId} onChange={(event) => setDayId(event.target.value)} className={FIELD}>
              {days.map((day) => (
                <option key={day.id} value={day.id}>
                  {[formatDay(day.date), day.routeLabel].filter(Boolean).join(' • ')}
                </option>
              ))}
            </select>
          </Labelled>
          <div className="grid grid-cols-2 gap-1.5">
            {SLOTS.filter(({ id }) => id !== 'ANYTIME').map(({ id, label }) => (
              <button key={id} type="button" onClick={() => onChoose({ type: 'DAY', dayId, slot: id })} className={CHOICE}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
    </Sheet>
  )
}
