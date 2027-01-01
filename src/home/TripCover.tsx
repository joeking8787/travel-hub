import { MapPinned } from 'lucide-react'

/** A picture for a trip made from its colors, so there is nothing to download and nothing private to see. */
export function TripCover({ colors: [from, to] }: { colors: [string, string] }) {
  return (
    <span
      aria-hidden
      className="flex size-14 shrink-0 items-center justify-center rounded-lg text-on-accent lg:size-16"
      style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
    >
      <MapPinned className="size-6 lg:size-7" strokeWidth={1.75} />
    </span>
  )
}
