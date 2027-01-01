import { Download, HardDrive, TriangleAlert } from 'lucide-react'
import { useOfflineStatus } from '../pwa'

const STYLES = {
  ready: 'border-booked-line bg-booked-soft text-booked',
  preparing: 'border-line bg-surface text-muted',
  unavailable: 'border-alert-line bg-alert-soft text-alert',
}

const LABELS = {
  ready: 'Offline Ready ✓',
  preparing: 'Saving for offline…',
  unavailable: 'Offline unavailable',
}

const ICONS = { ready: HardDrive, preparing: Download, unavailable: TriangleAlert }

export function OfflineBadge() {
  const status = useOfflineStatus()
  const Icon = ICONS[status]
  return (
    <span
      role="status"
      className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${STYLES[status]}`}
    >
      {/* A phone's bar needs the room for the trip's title. */}
      <Icon aria-hidden className="hidden size-3.5 shrink-0 md:block" />
      {LABELS[status]}
    </span>
  )
}
