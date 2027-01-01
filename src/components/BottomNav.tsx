import { useLiveQuery } from 'dexie-react-hooks'
import { Camera } from 'lucide-react'
import type { Route } from '../routing'
import { CaptureButton } from '../attachments/CaptureButton'
import { getOpenTrip } from '../trips/tripStore'
import { NAV_ITEMS } from './navigation'

export function BottomNav({ route }: { route: Route }) {
  const trip = useLiveQuery(getOpenTrip)
  return (
    <nav
      aria-label="Pages"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="flex h-15">
        {NAV_ITEMS.map(({ route: target, label, shortLabel, icon: Icon }) => (
          <a
            key={target}
            href={`#/${target}`}
            aria-label={label}
            aria-current={route === target ? 'page' : undefined}
            className="flex flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-muted aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand"
          >
            <Icon aria-hidden className="size-5" />
            {shortLabel}
          </a>
        ))}
        {trip && (
          <CaptureButton
            target={null}
            label="Add screenshot"
            className="flex flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 text-xs font-semibold text-muted"
          >
            <Camera aria-hidden className="size-5" />
            Add
          </CaptureButton>
        )}
      </div>
    </nav>
  )
}
