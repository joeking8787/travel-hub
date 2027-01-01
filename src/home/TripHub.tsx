import { FolderInput, Plus, Search } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { FILTER_CHIP, PRIMARY_BUTTON, SECONDARY_BUTTON } from '../components/buttons'
import { ThemeToggle } from '../components/ThemeToggle'
import { navigate, type Route } from '../routing'
import { PastTripCard } from './PastTripCard'
import { SECTION_LABEL } from './styles'
import { FILTERS, filterTrips, sections, type TripFilter } from './summary'
import { TripCard } from './TripCard'
import type { TripTile } from './useTripSummaries'

const LABELS: Record<TripFilter, string> = { all: 'All', upcoming: 'Upcoming', past: 'Past', drafts: 'Drafts' }
const NOTHING: Record<TripFilter, string> = {
  all: '',
  upcoming: 'No trips coming up.',
  past: 'No past trips yet.',
  drafts: 'No drafts. Trips without dates are kept here.',
}

function Section({ title, grid = false, children }: { title: string; grid?: boolean; children: ReactNode[] }) {
  if (children.length === 0) return null
  return (
    <section>
      <h2 className={SECTION_LABEL}>{title}</h2>
      <ul aria-label={title} className={`mt-3 grid gap-3 ${grid ? 'min-[480px]:grid-cols-2' : ''}`}>
        {children}
      </ul>
    </section>
  )
}

interface Props {
  trips: TripTile[]
  busy: boolean
  error: ReactNode
  onImport: () => void
  onOpen: (id: string, page?: Route) => void
}

/** The landing page once there are trips. */
export function TripHub({ trips, busy, error, onImport, onOpen }: Props) {
  const [filter, setFilter] = useState<TripFilter>('all')
  const [search, setSearch] = useState('')
  const query = search.trim()
  const found = filterTrips(trips, filter, query)
  const { upcoming, drafts, past } = sections(found)
  const small = (tile: TripTile) => <PastTripCard key={tile.trip.id} tile={tile} onOpen={() => onOpen(tile.trip.id)} />

  return (
    <div className="mx-auto max-w-6xl py-4 md:py-8">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <h1 className="flex-1 text-[22px] font-bold whitespace-nowrap md:text-[28px]">Welcome back</h1>
        <span className="md:hidden">
          <ThemeToggle />
        </span>
        <div className="flex w-full gap-2 md:w-auto">
          <button type="button" disabled={busy} onClick={onImport} className={`${SECONDARY_BUTTON} flex-1 whitespace-nowrap`}>
            <FolderInput aria-hidden className="size-4" />
            Import backup
          </button>
          <button type="button" disabled={busy} onClick={() => navigate('new')} className={`${PRIMARY_BUTTON} flex-1 whitespace-nowrap`}>
            <Plus aria-hidden className="size-5" />
            New Trip
          </button>
        </div>
      </div>
      {error}

      <div className="mt-5 grid grid-cols-1 gap-x-6 gap-y-4 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute top-3.5 left-3 size-4 text-muted" />
          <input
            type="search"
            aria-label="Search your trips"
            placeholder="Search your trips…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-11 w-full rounded-md border border-line-strong bg-surface pr-3 pl-9 placeholder:text-muted"
          />
        </div>

        <div className="min-w-0 lg:sticky lg:top-[72px] lg:row-span-2 lg:self-start lg:rounded-lg lg:border lg:border-line lg:bg-surface lg:p-4 lg:shadow-card">
          <p aria-hidden className={`hidden lg:block ${SECTION_LABEL}`}>
            Show trips
          </p>
          {/* The padding leaves room for focus rings, which the scrolling row would cut off. */}
          <div
            role="group"
            aria-label="Show trips"
            className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 lg:mx-0 lg:mt-2 lg:flex-wrap lg:overflow-visible lg:px-0"
          >
            {FILTERS.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={name === filter}
                onClick={() => setFilter(name)}
                className={`shrink-0 tabular-nums ${FILTER_CHIP}`}
              >
                {LABELS[name]} ({filterTrips(trips, name, '').length})
              </button>
            ))}
          </div>
        </div>

        <div className="min-w-0 space-y-8 pt-2">
          <Section title="Upcoming trips">
            {upcoming.map((tile) => (
              <TripCard
                key={tile.trip.id}
                tile={tile}
                onOpen={() => onOpen(tile.trip.id)}
                onPlan={() => onOpen(tile.trip.id, 'planner')}
              />
            ))}
          </Section>
          <Section title="Drafts" grid>
            {drafts.map(small)}
          </Section>
          <Section title="Past trips" grid>
            {past.map(small)}
          </Section>
          <div role="status">
            {found.length === 0 && (
              <div className="rounded-lg border border-line bg-surface p-4 text-ink-2">
                <p className="wrap-anywhere">{query ? `No trips match “${query}”.` : NOTHING[filter]}</p>
                {query && (
                  <button type="button" onClick={() => setSearch('')} className={`mt-3 ${SECONDARY_BUTTON}`}>
                    Clear search
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
