import { useLiveQuery } from 'dexie-react-hooks'
import { Inbox, Map, Printer } from 'lucide-react'
import { db } from '../db'
import type { Route } from '../routing'
import { DrivePill } from '../sync/DrivePill'
import { CaptureButton } from '../attachments/CaptureButton'
import { getOpenTrip } from '../trips/tripStore'
import { requestPrint } from '../print/request'
import { NAV_ITEMS } from './navigation'
import { OfflineBadge } from './OfflineBadge'
import { ThemeToggle } from './ThemeToggle'

export function TopBar({ route }: { route: Route }) {
  const sharedCount = useLiveQuery(() => db.sharedInbox.count(), [], 0)
  const trip = useLiveQuery(getOpenTrip)
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-surface pt-[env(safe-area-inset-top)] print:hidden">
      <div className="flex h-14 items-center gap-2 px-3 md:px-4">
        <a
          href="#/"
          aria-label="Travel Planner: all trips"
          className="flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-md font-bold whitespace-nowrap hover:bg-hover md:px-2"
        >
          <Map aria-hidden className="size-5 text-brand" />
          <span className={trip ? 'hidden lg:inline' : undefined}>Travel Planner</span>
        </a>
        {trip && (
          <a
            href="#/trip"
            aria-label={`Open trip: ${trip.title}`}
            aria-current={route === 'trip' ? 'page' : undefined}
            className="flex h-11 min-w-11 items-center rounded-md px-2 font-semibold hover:bg-hover aria-[current=page]:text-brand md:max-w-56"
          >
            <span className="truncate">{trip.title}</span>
          </a>
        )}
        <nav aria-label="Pages" className="hidden shrink-0 gap-1 md:flex">
          {NAV_ITEMS.map(({ route: target, label }) => (
            <a
              key={target}
              href={`#/${target}`}
              aria-current={route === target ? 'page' : undefined}
              className="flex h-11 items-center rounded-md px-3 font-medium text-ink-2 hover:bg-hover aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand"
            >
              {label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {trip && (
            <button
              type="button"
              aria-label="Print itinerary"
              title="Print or save as PDF"
              onClick={() => void requestPrint()}
              className="flex h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-md font-medium text-ink-2 hover:bg-hover lg:px-3"
            >
              <Printer aria-hidden className="size-5" />
              <span className="hidden lg:inline">Print</span>
            </button>
          )}
          {trip && (
            <span className="hidden md:block">
              <CaptureButton target={null} label="Add screenshot" />
            </span>
          )}
          {sharedCount > 0 && (
            <a
              href="#/shared"
              aria-label={`Shared files (${sharedCount})`}
              className="flex h-11 min-w-11 items-center justify-center gap-1 rounded-md px-2 text-sm font-semibold text-brand tabular-nums hover:bg-hover"
            >
              <Inbox aria-hidden className="size-5" />
              {sharedCount}
            </a>
          )}
          {/* A phone's bar has no room for it, so there it is on the list of trips. */}
          <span className="hidden md:block">
            <ThemeToggle />
          </span>
          {/* On a phone, waiting files take its place: with both, the bar would not fit. */}
          <span className={sharedCount > 0 ? 'hidden md:block' : undefined}>
            <DrivePill />
          </span>
          <OfflineBadge />
        </div>
      </div>
    </header>
  )
}
