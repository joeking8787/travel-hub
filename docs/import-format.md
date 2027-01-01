# Trip file format for import

`Import Trip Bundle` on the welcome page takes three kinds of file:

- **A full backup** (`.tripbundle.zip`) made by `Export`. It holds `trip.json` and the screenshots, and it is checked exactly, because only the app makes it.
- **A text backup** (`.trip.json`) made by `Export`.
- **A trip written by hand or by an AI tool**, saved as `.json` or `.txt`. This is read forgivingly, as described below.

## The smallest file that works

```json
{
  "trip": { "title": "Weekend away" },
  "days": [{ "date": "2030-07-01" }, { "date": "2030-07-02" }],
  "cards": [{ "title": "Lunch by the harbour", "date": "2030-07-01", "time": "12:30", "category": "FOOD" }]
}
```

A file is read as a trip when it has a `trip` object and a `days` or `cards` list. `parts`, `stays` and `researchNotes` are optional lists. Screenshots can't go in a text file, so any `attachments` are ignored.

## Fields

The field names are the ones in `SPEC.md` PART 2, the same ones a text backup has, so the easiest way to see a full example is to export the Demo Trip as text.

| What | Rule |
| --- | --- |
| Dates | `YYYY-MM-DD`. A full date and time such as `2030-07-01T09:00:00Z` is cut to its date. A day's `date` and a stay's `checkInDate` must be real dates. Other dates that can't be read are left empty. |
| `exportedAt`, `updatedAt` | A number (milliseconds) or a date string. Missing means now. |
| `schemaVersion` or `version` | Optional. Above 1 is refused as made by a newer app. `format` is optional for a text file. |
| `id`, `tripId` | Optional. Missing ids are made up, and every row belongs to the file's trip. |
| A card's day | `dayId` with a day's `id`, or `date` with a day's date. With neither, the card goes to the backlog. |
| `exactTime` (or `time`) | The first clock time is used: `9:30`, `09:30`, `9.30am`, `2pm`, `10h30`. For a range such as `13:50 → 19:05`, or text such as `after breakfast`, the whole text is also put in front of the card's notes, unless the notes already say the end time. |
| Choices | Upper or lower case, spaces or `_`. Unknown values get a default: `sectionGroup` PLANS_BOOKINGS, `timeSlot` from the time (or ANYTIME), `category` ACTIVITY, `bookingStatus` NONE. |
| Everything else | Missing text is empty, missing flags are false, a missing `order` follows the list, a stay with no `checkOutDate` is one night, and a missing part colour is picked in turn. |

When a file still can't be used, nothing is imported and the message names the item and field, such as `Day 2 (“Coast”), “date” has “2030-02-30”, which isn’t a real date.`
