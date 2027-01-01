import { Plus } from 'lucide-react'
import { useState } from 'react'
import type { Attachment, Card, Day } from '../trips/model'
import { addCard } from '../trips/planStore'
import { CardRow } from './CardRow'
import { useDropPlace } from './drag'
import { perform } from './perform'
import { QuickAdd } from './QuickAdd'
import { slotLabel, sortCards, type Slot } from './slots'

interface Props {
  day: Day
  days: Day[]
  slot: Slot
  hint: string
  cards: Card[]
  attachments: Attachment[]
}

export function SlotSection({ day, days, slot, hint, cards, attachments }: Props) {
  const [adding, setAdding] = useState(false)
  const label = slotLabel(slot)
  const sorted = sortCards(cards)
  const sequence = sorted.filter((card) => !card.exactTime).map((card) => card.id)
  const dropProps = useDropPlace({ type: 'DAY', dayId: day.id, slot })
  return (
    <section aria-label={label} {...dropProps}>
      <button
        type="button"
        aria-label={`Add to ${label}`}
        onClick={() => setAdding(true)}
        className={`flex min-h-11 w-full cursor-pointer items-center justify-between rounded-md px-2 text-xs font-bold tracking-wider text-muted uppercase hover:bg-brand-soft hover:text-brand md:min-h-8 ${
          cards.length === 0 && !adding ? 'border border-dashed border-line-strong' : ''
        }`}
      >
        {label}
        <Plus aria-hidden className="size-4" />
      </button>
      {cards.length > 0 && (
        <ul className="mt-1 space-y-1.5">
          {sorted.map((card) => (
            <CardRow key={card.id} card={card} days={days} sequence={sequence} attachments={attachments} />
          ))}
        </ul>
      )}
      {adding && (
        <div className="mt-1">
          <QuickAdd
            autoFocus
            label={label}
            hint={hint}
            onAdd={(text) =>
              perform(
                () => addCard(day.id, slot, text),
                (added) => (added.slot === slot ? null : `Added to ${slotLabel(added.slot)}`),
              )
            }
            onEscape={() => setAdding(false)}
          />
        </div>
      )}
    </section>
  )
}
