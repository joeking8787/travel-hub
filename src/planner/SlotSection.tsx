import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useDraft } from '../components/useDraft'
import type { Attachment, Card } from '../trips/model'
import { addCard } from '../trips/planStore'
import { CardRow } from './CardRow'
import { perform } from './perform'
import { slotLabel, sortCards, type Slot } from './slots'

interface Props {
  dayId: string
  slot: Slot
  hint: string
  cards: Card[]
  attachments: Attachment[]
}

/** Adds one item after another: Enter saves and stays in the field. */
function QuickAdd({ dayId, slot, hint, onClose }: Pick<Props, 'dayId' | 'slot' | 'hint'> & { onClose: () => void }) {
  const draft = useDraft('', async (text) => {
    const saved = await perform(
      () => addCard(dayId, slot, text),
      (added) => (added.slot === slot ? null : `Added to ${slotLabel(added.slot)}`),
    )
    if (!saved) draft.change(text)
    return saved
  })
  const add = () => {
    void draft.commit()
    draft.clear()
  }
  return (
    <form
      className="mt-1"
      onSubmit={(event) => {
        event.preventDefault()
        add()
      }}
    >
      <input
        autoFocus
        autoComplete="off"
        enterKeyHint="enter"
        aria-label={`New in ${slotLabel(slot)}`}
        placeholder={`${hint}, then Enter`}
        value={draft.value}
        onChange={(event) => draft.change(event.target.value)}
        onBlur={add}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
          draft.clear()
          onClose()
        }}
        className="h-11 w-full rounded-md border border-line-strong bg-surface px-3 md:h-9"
      />
    </form>
  )
}

export function SlotSection({ dayId, slot, hint, cards, attachments }: Props) {
  const [adding, setAdding] = useState(false)
  const label = slotLabel(slot)
  return (
    <section aria-label={label}>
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
          {sortCards(cards).map((card) => (
            <CardRow key={card.id} card={card} attachments={attachments} />
          ))}
        </ul>
      )}
      {adding && <QuickAdd dayId={dayId} slot={slot} hint={hint} onClose={() => setAdding(false)} />}
    </section>
  )
}
