import { FolderInput, Plus, Sparkles } from 'lucide-react'

const ACTIONS = [
  { label: 'Create New Trip', hint: 'Start with an empty itinerary.', icon: Plus },
  { label: 'Import Trip Bundle', hint: 'Open a backup from another device.', icon: FolderInput },
  { label: 'Demo Trip (5-Day Sample)', hint: 'Look around with a made-up trip.', icon: Sparkles },
]

export function WelcomePage() {
  return (
    <div className="mx-auto max-w-xl py-6 md:py-14">
      <h1 className="text-[22px] font-bold">Plan a trip, online or off</h1>
      <p className="mt-2 text-ink-2">
        Your trips and screenshots stay in this browser, on this device. Nothing is uploaded.
      </p>
      <ul className="mt-6 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface shadow-card">
        {ACTIONS.map(({ label, hint, icon: Icon }) => (
          <li key={label}>
            <button
              type="button"
              disabled
              aria-describedby="coming-soon"
              className="flex min-h-16 w-full items-center gap-4 px-4 py-3 text-left disabled:cursor-not-allowed"
            >
              <Icon aria-hidden className="size-5 shrink-0 text-muted" />
              <span>
                <span className="block font-semibold text-ink-2">{label}</span>
                <span className="block text-[13px] text-muted">{hint}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p id="coming-soon" className="mt-3 text-[13px] text-muted">
        Trips aren’t available yet. They arrive in the next update.
      </p>
    </div>
  )
}
