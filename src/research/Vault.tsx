import { FolderInput } from 'lucide-react'
import { useState } from 'react'
import { openAssign, openViewer } from '../attachments/overlays'
import { describeTarget, targetOf } from '../attachments/target'
import { BlobThumbnail } from '../components/BlobThumbnail'
import { FILTER_CHIP } from '../components/buttons'
import type { Attachment, TripContents } from '../trips/model'
import { countIn, VAULT_FILTERS, vaultGroups, type VaultFilter } from './vault'

const EMPTY: Record<VaultFilter, string> = {
  ALL: 'No screenshots yet. Paste, drop or share one, or use the camera button.',
  UNASSIGNED: 'Every screenshot has a place.',
  DAY: 'No screenshots on any day yet.',
  RESEARCH: 'No screenshots in your notes yet.',
}

function Tile({ item, ids, plan }: { item: Attachment; ids: string[]; plan: TripContents }) {
  const target = targetOf(item)
  const name = item.caption || item.fileName
  const isLoose = target.type === 'UNASSIGNED'
  return (
    <li className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-card">
      <button
        type="button"
        aria-label={`View ${name}`}
        onClick={() => openViewer(ids, item.id)}
        className="cursor-zoom-in hover:opacity-80"
      >
        <BlobThumbnail blob={item.thumbnailBlob ?? item.blob} size="aspect-square w-full" />
      </button>
      <div className="flex flex-1 flex-col px-2 pt-1.5">
        <p className="truncate text-[13px] font-medium" title={name}>
          {name}
        </p>
        <p className={`truncate text-[12px] ${isLoose ? 'font-semibold text-alert' : 'text-muted'}`}>
          {describeTarget(target, plan)}
        </p>
        <button
          type="button"
          aria-label={`${isLoose ? 'Assign' : 'Move'} ${name}`}
          onClick={() => openAssign({ kind: 'MOVE', tripId: item.tripId, attachments: [item], from: target })}
          className="mt-auto -ml-2 flex h-11 cursor-pointer items-center gap-1.5 self-start rounded-md px-2 text-[13px] font-semibold text-brand hover:bg-brand-soft"
        >
          <FolderInput aria-hidden className="size-4" />
          {isLoose ? 'Assign' : 'Move'}
        </button>
      </div>
    </li>
  )
}

/** Every screenshot in the trip. */
export function Vault({ plan }: { plan: TripContents }) {
  const [filter, setFilter] = useState<VaultFilter>('ALL')
  const groups = vaultGroups(plan, filter)
  const ids = groups.flatMap(({ items }) => items.map(({ id }) => id))
  return (
    <div className="space-y-4">
      <div role="group" aria-label="Show" className="flex flex-wrap gap-1">
        {VAULT_FILTERS.map(({ id, label }) => {
          const count = countIn(vaultGroups(plan, id))
          return (
            <button
              key={id}
              type="button"
              aria-pressed={id === filter}
              onClick={() => setFilter(id)}
              className={`${FILTER_CHIP} ${id === 'UNASSIGNED' && count > 0 ? 'not-aria-pressed:border-alert-line not-aria-pressed:text-alert' : ''}`}
            >
              {label} <span className="tabular-nums">{count}</span>
            </button>
          )
        })}
      </div>
      {groups.length === 0 && <p className="text-ink-2">{EMPTY[filter]}</p>}
      {groups.map(({ key, title, items }) => (
        <section key={key} aria-label={title ?? 'Screenshots'}>
          {title && <h2 className="mb-2 font-semibold wrap-anywhere tabular-nums">{title}</h2>}
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 md:gap-3 lg:grid-cols-6">
            {items.map((item) => (
              <Tile key={item.id} item={item} ids={ids} plan={plan} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
