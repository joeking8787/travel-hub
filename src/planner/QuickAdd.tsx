import type { Ref } from 'react'
import { useDraft } from '../components/useDraft'

interface Props {
  /** What is being added to, e.g. `Morning`. */
  label: string
  hint: string
  /** Resolves to whether it worked. */
  onAdd: (text: string) => Promise<boolean>
  onEscape?: () => void
  autoFocus?: boolean
  ref?: Ref<HTMLInputElement>
  /** Replaces the look of a field that is always there. */
  className?: string
}

/** Adds one item after another: Enter saves and stays in the field. */
export function QuickAdd({ label, hint, onAdd, onEscape, autoFocus, ref, className }: Props) {
  const draft = useDraft('', async (text) => {
    const saved = await onAdd(text)
    if (!saved) draft.change(text)
    return saved
  })
  const add = () => {
    void draft.commit()
    draft.clear()
  }
  return (
    <form
      className="min-w-0 flex-1"
      onSubmit={(event) => {
        event.preventDefault()
        add()
      }}
    >
      <input
        ref={ref}
        autoFocus={autoFocus}
        autoComplete="off"
        enterKeyHint="enter"
        aria-label={`New in ${label}`}
        placeholder={className ? hint : `${hint}, then Enter`}
        data-cell-stop={className ? '' : undefined}
        value={draft.value}
        onChange={(event) => draft.change(event.target.value)}
        onBlur={add}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
          draft.clear()
          onEscape?.()
        }}
        className={className ?? 'h-11 w-full rounded-md border border-line-strong bg-surface px-3 md:h-9'}
      />
    </form>
  )
}
