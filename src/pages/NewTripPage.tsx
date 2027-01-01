import { useState, type FormEvent } from 'react'
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '../components/buttons'
import { ErrorMessage } from '../components/ErrorMessage'
import { navigate } from '../routing'
import { checkTripDates } from '../trips/dates'
import { createTrip, openTrip } from '../trips/tripStore'

const INPUT = 'mt-1 block h-11 w-full rounded-md border border-line-strong bg-surface px-3 font-normal'

export function NewTripPage() {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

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
      await openTrip(await createTrip({ title, startDate, endDate }))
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
      <form noValidate onSubmit={(event) => void submit(event)} className="mt-6 space-y-4">
        <label className="block font-semibold">
          Title
          <input name="title" autoFocus autoComplete="off" className={INPUT} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block font-semibold">
            Start date
            <input name="start" type="date" className={INPUT} />
          </label>
          <label className="block font-semibold">
            End date
            <input name="end" type="date" className={INPUT} />
          </label>
        </div>
        <p className="text-[13px] text-muted">Dates are optional. Adding them creates an empty day for each date.</p>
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
