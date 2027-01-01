import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '../components/buttons'
import { useModal } from '../components/useModal'
import { formatTimestamp } from '../trips/dates'
import { useDriveSync } from './driveSync'

/** Asks which copy to keep when both this device and Drive have changed. */
export function ConflictDialog() {
  const { conflict } = useDriveSync()
  return conflict && <Choice {...conflict} />
}

function Choice({ localUpdatedAt, remoteUpdatedAt, choose }: NonNullable<ReturnType<typeof useDriveSync>['conflict']>) {
  const dialog = useModal()
  return (
    <dialog
      ref={dialog}
      aria-labelledby="conflict-title"
      onClose={() => choose('cancel')}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-lg border border-line bg-surface p-5 text-ink shadow-lg backdrop:bg-overlay/60"
    >
      <h2 id="conflict-title" className="text-[18px] font-semibold">
        Trips changed here and in Drive
      </h2>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 tabular-nums">
        <dt className="text-muted">On this device</dt>
        <dd>changed {formatTimestamp(localUpdatedAt)}</dd>
        <dt className="text-muted">In Drive</dt>
        <dd>changed {formatTimestamp(remoteUpdatedAt)}</dd>
      </dl>
      <p className="mt-3 text-ink-2">
        Choose which copy of your trips to keep. A backup of each trip that gets replaced is downloaded first.
      </p>
      <div className="mt-5 flex flex-col gap-2">
        <button type="button" className={PRIMARY_BUTTON} onClick={() => choose('pull_remote')}>
          Pull from Drive
        </button>
        <button type="button" className={SECONDARY_BUTTON} onClick={() => choose('push_local')}>
          Keep Local &amp; Overwrite Drive
        </button>
      </div>
    </dialog>
  )
}
