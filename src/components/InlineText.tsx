import { useEffect, useRef, useState } from 'react'
import { useDraft } from './useDraft'

interface Props {
  value: string
  /** What the field is, e.g. `Edit route`. */
  label: string
  onSave: (next: string) => Promise<boolean>
  /** Shown when there is no text. Without it, the text cannot be emptied. */
  placeholder?: string
  startOpen?: boolean
  className?: string
}

/** Text that turns into a field when clicked. Enter or leaving saves; Escape cancels. */
export function InlineText({ value, label, onSave, placeholder, startOpen = false, className = '' }: Props) {
  const [editing, setEditing] = useState(startOpen)
  const draft = useDraft(value, async (next) => (next || placeholder !== undefined ? onSave(next) : false))
  const button = useRef<HTMLButtonElement>(null)
  const refocus = useRef(false)
  useEffect(() => {
    if (!editing && refocus.current) button.current?.focus({ preventScroll: true })
    refocus.current = false
  }, [editing])

  if (!editing) {
    return (
      <button
        ref={button}
        type="button"
        aria-label={label}
        onClick={() => {
          draft.clear()
          setEditing(true)
        }}
        className={`min-h-11 min-w-11 cursor-text rounded-md px-1.5 py-1 text-left wrap-anywhere hover:bg-hover md:min-h-8 ${className}`}
      >
        {draft.value || <span className="font-normal text-muted">{placeholder}</span>}
      </button>
    )
  }

  const close = () => {
    refocus.current = true
    setEditing(false)
  }
  return (
    <form
      className="min-w-0 flex-1"
      onSubmit={(event) => {
        event.preventDefault()
        void draft.commit()
        close()
      }}
    >
      <input
        autoFocus
        autoComplete="off"
        enterKeyHint="done"
        aria-label={label}
        placeholder={placeholder}
        value={draft.value}
        onFocus={(event) => event.target.select()}
        onChange={(event) => draft.change(event.target.value)}
        onBlur={() => {
          void draft.commit()
          setEditing(false)
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
          event.preventDefault() // so a surrounding dialog stays open
          draft.clear()
          close()
        }}
        className={`h-11 w-full rounded-md border border-brand bg-surface px-1.5 md:h-8 ${className}`}
      />
    </form>
  )
}
