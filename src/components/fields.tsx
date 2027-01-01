import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useDraft } from './useDraft'

export const FIELD = 'mt-0.5 block min-h-11 w-full rounded-md border border-line-strong bg-surface px-2 text-[15px] font-normal text-ink'

export function Labelled({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <label className={`block min-w-0 text-[13px] font-semibold text-ink-2 ${className}`}>
      {label}
      {children}
    </label>
  )
}

interface TextProps {
  label: string
  value: string
  onSave: (next: string) => Promise<boolean>
  multiline?: boolean
  autoFocus?: boolean
}

/** A text field that saves on Enter (unless multi-line) and when left. */
export function TextField({ label, value, onSave, multiline = false, autoFocus }: TextProps) {
  const draft = useDraft(value, onSave)
  const shared = { value: draft.value, autoFocus, onBlur: () => void draft.commit() }
  return (
    <Labelled label={label}>
      {multiline ? (
        <textarea rows={3} {...shared} onChange={(event) => draft.change(event.target.value)} className={`${FIELD} py-2`} />
      ) : (
        <input
          autoComplete="off"
          {...shared}
          onChange={(event) => draft.change(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) void draft.commit()
          }}
          className={FIELD}
        />
      )}
    </Labelled>
  )
}

interface CheckboxProps {
  checked: boolean
  onSave: (next: boolean) => Promise<boolean>
  /** Needed when there is no text beside it. */
  label?: string
}

/** A checkbox that shows the new state at once and goes back if it cannot be saved. */
export function Checkbox({ checked, onSave, label }: CheckboxProps) {
  const [shown, setShown] = useState(checked)
  useEffect(() => setShown(checked), [checked])
  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={shown}
      onChange={async (event) => {
        const next = event.target.checked
        setShown(next)
        if (!(await onSave(next))) setShown(!next)
      }}
      className="size-5 cursor-pointer accent-brand"
    />
  )
}

interface PickerProps {
  type: 'date' | 'time'
  label: string
  value: string | null
  onSave: (next: string | null) => Promise<boolean>
  optional?: boolean
}

/**
 * A date or time. Choosing from the picker saves at once. Typing passes through values that were not meant
 * (the 1st on the way to the 15th), so that saves on Enter or when left.
 */
export function PickerField({ type, label, value, onSave, optional = false }: PickerProps) {
  const typing = useRef(false)
  const draft = useDraft(value ?? '', async (next) => {
    if (!next) return optional ? onSave(null) : false
    if (type === 'date' && next < '1900') return false
    return onSave(next)
  })
  return (
    <Labelled label={label}>
      <input
        type={type}
        value={draft.value}
        onKeyDown={(event) => {
          typing.current = event.key !== 'Enter'
          if (!typing.current) void draft.commit()
        }}
        onPointerDown={() => (typing.current = false)}
        onChange={(event) => {
          draft.change(event.target.value)
          if (!typing.current) void draft.commit()
        }}
        onBlur={(event) => {
          typing.current = false
          // Half a date reads as empty, which must not clear the stored one.
          if (event.target.validity.badInput) draft.clear()
          else void draft.commit()
        }}
        className={`${FIELD} tabular-nums`}
      />
    </Labelled>
  )
}
