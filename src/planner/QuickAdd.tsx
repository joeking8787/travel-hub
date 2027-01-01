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
}

/** Adds one item after another: Enter saves and stays in the field. */
export function QuickAdd({ label, hint, onAdd, onEscape, autoFocus, ref }: Props) {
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
        placeholder={`${hint}, then Enter`}
        value={draft.value}
        onChange={(event) => draft.change(event.target.value)}
        onBlur={add}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
          draft.clear()
          onEscape?.()
        }}
        className="h-11 w-full rounded-md border border-line-strong bg-surface px-3 md:h-9"
      />
    </form>
  )
}
