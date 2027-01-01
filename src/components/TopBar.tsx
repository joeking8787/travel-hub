import { useLiveQuery } from 'dexie-react-hooks'
import { Inbox, Map } from 'lucide-react'
import { db } from '../db'
import type { Route } from '../routing'
import { NAV_ITEMS } from './navigation'
import { OfflineBadge } from './OfflineBadge'

export function TopBar({ route }: { route: Route }) {
  const sharedCount = useLiveQuery(() => db.sharedInbox.count(), [], 0)
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-surface pt-[env(safe-area-inset-top)]">
      <div className="flex h-14 items-center gap-2 px-3 md:px-4">
        <a href="#/" className="flex h-11 items-center gap-2 rounded-md pr-2 font-bold whitespace-nowrap">
          <Map aria-hidden className="size-5 text-brand" />
          Travel Planner
        </a>
        <nav aria-label="Pages" className="hidden gap-1 md:flex">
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
        <div className="ml-auto flex items-center gap-1">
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
          <OfflineBadge />
        </div>
      </div>
    </header>
  )
}
