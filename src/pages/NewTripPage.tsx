import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '../components/buttons'
import { ErrorMessage } from '../components/ErrorMessage'
import { findTemplate } from '../home/templates'
import { navigate, useHash } from '../routing'
import { addDays, checkTripDates } from '../trips/dates'
import { createTrip, openTrip } from '../trips/tripStore'

const INPUT = 'mt-1 block h-11 w-full rounded-md border border-line-strong bg-surface px-3 font-normal'

export function NewTripPage() {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const template = findTemplate(new URLSearchParams(useHash().split('?')[1]).get('template'))
  const endInput = useRef<HTMLInputElement>(null)
  const filledEnd = useRef('')

  /** Gives a template its length, until an end date is chosen. Typing a year passes through ones like 0002. */
  function suggestEnd({ target }: ChangeEvent<HTMLInputElement>) {
    const end = endInput.current
    if (!template || !end || end.value !== filledEnd.current) return
    filledEnd.current = target.value < '1900' ? '' : addDays(target.value, template.days - 1)
    end.value = filledEnd.current
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const title = String(form.get('title')).trim()
    const startDate = String(form.get('start')) || null
    const endDate = String(form.get('end')) || null
    const problem = title ? checkTripDates(startDate, endDate) : 'Give the trip a title.'
    setError(problem)
    if (problem) return
    setBusy(true)
    try {
      await openTrip(await createTrip({ title, startDate, endDate, backlog: template?.backlog }))
      navigate('planner')
    } catch (cause) {
      console.error('Could not create the trip', cause)
      setError('The trip couldn’t be saved. This device may be out of space.')
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl py-6 md:py-14">
      <h1 className="text-[22px] font-bold">New trip</h1>
      <ErrorMessage>{error}</ErrorMessage>
      <form key={template?.id} noValidate onSubmit={(event) => void submit(event)} className="mt-6 space-y-4">
        <label className="block font-semibold">
          Title
          <input name="title" defaultValue={template?.title} autoFocus autoComplete="off" className={INPUT} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block font-semibold">
            Start date
            <input name="start" type="date" onChange={suggestEnd} className={INPUT} />
          </label>
          <label className="block font-semibold">
            End date
            <input ref={endInput} name="end" type="date" className={INPUT} />
          </label>
        </div>
        <p className="text-[13px] text-muted">Dates are optional. Adding them creates an empty day for each date.</p>
        {template && (
          <p className="text-[13px] text-muted">Starts with these in your Backlog: {template.backlog.join(' • ')}.</p>
        )}
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className={PRIMARY_BUTTON}>
            Create trip
          </button>
          <a href="#/" className={SECONDARY_BUTTON}>
            Cancel
          </a>
        </div>
      </form>
    </div>
  )
}
