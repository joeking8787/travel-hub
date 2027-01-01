import { useEffect, useState } from 'react'
import { DayPeek } from '../calendar/DayPeek'
import { ReadinessStrip } from '../calendar/ReadinessStrip'
import { WeekAgenda, WeekGrid } from '../calendar/WeekGrid'
import { weeksOf } from '../calendar/weeks'
import { localToday } from '../trips/dates'
import type { TripContents } from '../trips/model'
import { useOpenPlan } from '../trips/useOpenPlan'
import { EmptyPage } from './EmptyPage'

function Calendar({ plan }: { plan: TripContents }) {
  const [openId, setOpenId] = useState<string | null>(null)
  useEffect(() => {
    window.scrollTo(0, 0) // Planner may have been scrolled far down
  }, [])
  const open = plan.days.find(({ id }) => id === openId)
  const today = localToday()
  return (
    <div className="mx-auto max-w-7xl space-y-3 py-4">
      <h1 className="sr-only">Calendar</h1>
      <ReadinessStrip plan={plan} today={today} />
      {plan.days.length === 0 && (
        <p className="text-ink-2">
          This trip has no dates yet.{' '}
          <a href="#/planner" className="inline-flex min-h-11 items-center font-semibold text-brand hover:text-brand-hover">
            Add them in Planner
          </a>
        </p>
      )}
      {weeksOf(plan.days).map((week) => {
        const props = { week, plan, today, onOpen: setOpenId }
        return (
          <div key={week[0]}>
            <WeekGrid {...props} />
            <WeekAgenda {...props} />
          </div>
        )
      })}
      {open && <DayPeek key={open.id} day={open} plan={plan} onClose={() => setOpenId(null)} />}
    </div>
  )
}

export function CalendarPage() {
  const plan = useOpenPlan()
  if (plan === undefined) return null
  if (plan === null) return <EmptyPage title="Calendar" description="See every day and stay at a glance." />
  return <Calendar key={plan.trip.id} plan={plan} />
}
