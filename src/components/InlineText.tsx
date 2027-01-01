import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type RefObject } from 'react'
import { useDraft } from './useDraft'

interface Props {
  value: string
  /** What the field is, e.g. `Edit route`. */
  label: string
  onSave: (next: string) => Promise<boolean>
  /** Shown when there is no text. Without it, the text cannot be emptied. */
  placeholder?: string
  startOpen?: boolean
  /** Runs on in the line, like words in a sentence, and grows to fit while editing. */
  flow?: boolean
  className?: string
}

/** Text that turns into a field when clicked. Enter or leaving saves; Escape cancels. */
export function InlineText({ value, label, onSave, placeholder, startOpen = false, flow = false, className = '' }: Props) {
  const [editing, setEditing] = useState(startOpen)
  const draft = useDraft(value, async (next) => (next || placeholder !== undefined ? onSave(next) : false))
  const button = useRef<HTMLElement>(null)
  const refocus = useRef(false)
  useEffect(() => {
    if (!editing && refocus.current) button.current?.focus({ preventScroll: true })
    refocus.current = false
  }, [editing])

  const open = () => {
    draft.clear()
    setEditing(true)
  }
  if (!editing && flow) {
    // A real button cannot break across lines.
    return (
      <span
        ref={button}
        role="button"
        tabIndex={0}
        aria-label={label}
        onClick={open}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          open()
        }}
        className={`cursor-text rounded-sm wrap-anywhere hover:bg-hover pointer-coarse:inline-block pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:py-2.5 ${className}`}
      >
        {draft.value}
      </span>
    )
  }
  if (!editing) {
    return (
      <button
        ref={button as RefObject<HTMLButtonElement>}
        type="button"
        aria-label={label}
        onClick={open}
        className={`min-h-11 min-w-11 cursor-text rounded-md px-1.5 py-1 text-left wrap-anywhere hover:bg-hover md:min-h-8 pointer-coarse:min-h-11 ${className}`}
      >
        {draft.value || <span className="font-normal text-muted">{placeholder}</span>}
      </button>
    )
  }

  const close = () => {
    refocus.current = true
    setEditing(false)
  }
  const field = {
    autoFocus: true,
    autoComplete: 'off',
    enterKeyHint: 'done' as const,
    'aria-label': label,
    placeholder,
    value: draft.value,
    onFocus: (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => event.target.select(),
    onBlur: () => {
      void draft.commit()
      setEditing(false)
    },
    onKeyDown: (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (event.nativeEvent.isComposing) return
      if (flow && event.key === 'Enter') {
        event.preventDefault()
        event.currentTarget.form!.requestSubmit()
      }
      if (event.key !== 'Escape') return
      event.preventDefault() // so a surrounding dialog stays open
      draft.clear()
      close()
    },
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
      {flow ? (
        <textarea
          {...field}
          rows={1}
          data-inline-edit
          onChange={(event) => draft.change(event.target.value.replace(/\s*\n\s*/g, ' '))}
          className={`block field-sizing-content min-h-8 w-full resize-none rounded-md border border-brand bg-surface px-1.5 py-1 ${className}`}
        />
      ) : (
        <input
          {...field}
          onChange={(event) => draft.change(event.target.value)}
          className={`h-11 w-full rounded-md border border-brand bg-surface px-1.5 md:h-8 ${className}`}
        />
      )}
    </form>
  )
}
