import { Camera, Trash2 } from 'lucide-react'
import { AttachmentStrip } from '../attachments/AttachmentStrip'
import { CaptureButton } from '../attachments/CaptureButton'
import { targetKey, type Target } from '../attachments/target'
import { DANGER_BUTTON, SECONDARY_BUTTON } from '../components/buttons'
import { Checkbox, PickerField, TextField } from '../components/fields'
import { Sheet } from '../components/Sheet'
import type { Attachment, Stay } from '../trips/model'
import { discardEmptyStay, removeStay, updateItem } from '../trips/planStore'
import { perform } from './perform'

interface Props {
  stay: Stay
  attachments: Attachment[]
  /** Where it was opened from. */
  anchor?: DOMRect
  onClose: () => void
}

export function StayEditor({ stay, attachments, anchor, onClose }: Props) {
  const target: Target = { type: 'STAY', id: stay.id }
  const save = (fields: Parameters<typeof updateItem<'stays'>>[2]) => perform(() => updateItem('stays', stay.id, fields))
  return (
    <Sheet
      title={stay.hotelName || 'New stay'}
      capture={targetKey(target)}
      anchor={anchor}
      onClose={() => {
        onClose()
        // Runs after anything still being typed has been saved.
        setTimeout(() => void perform(() => discardEmptyStay(stay.id)))
      }}
    >
      <div className="space-y-3">
        <TextField label="Hotel name" value={stay.hotelName} autoFocus={!stay.hotelName} onSave={(hotelName) => save({ hotelName })} />
        <div className="grid grid-cols-2 gap-2">
          <PickerField type="date" label="Check-in" value={stay.checkInDate} onSave={(date) => save({ checkInDate: date! })} />
          <PickerField type="date" label="Check-out" value={stay.checkOutDate} onSave={(date) => save({ checkOutDate: date! })} />
        </div>
        <TextField label="Rooms" value={stay.roomDetails} onSave={(roomDetails) => save({ roomDetails })} />
        <label className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
          <Checkbox checked={stay.breakfastIncluded} onSave={(breakfastIncluded) => save({ breakfastIncluded })} />
          Breakfast included
        </label>
        <PickerField
          type="date"
          label="Free cancellation until"
          value={stay.freeCancellationDeadline}
          optional
          onSave={(freeCancellationDeadline) => save({ freeCancellationDeadline })}
        />
        <TextField label="Notes" value={stay.notes} multiline onSave={(notes) => save({ notes })} />
        <AttachmentStrip attachments={attachments.filter((item) => item.stayId === stay.id)} />
        <div className="flex flex-wrap justify-between gap-2">
          <CaptureButton target={target} label="Add screenshot to this stay" className={SECONDARY_BUTTON}>
            <Camera aria-hidden className="size-4" />
            Add screenshot
          </CaptureButton>
          <button
            type="button"
            onClick={() => {
              onClose()
              void perform(() => removeStay(stay.id), () => `Removed ${stay.hotelName || 'the stay'}`)
            }}
            className={DANGER_BUTTON}
          >
            <Trash2 aria-hidden className="size-4" />
            Remove stay
          </button>
        </div>
      </div>
    </Sheet>
  )
}
