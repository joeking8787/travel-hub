const DAY_MS = 86_400_000
const MAX_DAYS = 180

// Trip dates are calendar dates, so all arithmetic and formatting stays in UTC to avoid time zone shifts.
const toTime = (date: string) => Date.parse(`${date}T00:00:00Z`)
const toDate = (time: number) => new Date(time).toISOString().slice(0, 10)

export function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const time = toTime(value)
  return !Number.isNaN(time) && toDate(time) === value
}

export const addDays = (date: string, count: number) => toDate(toTime(date) + count * DAY_MS)

/** How many days after `start` `end` is. */
export const countDays = (start: string, end: string) => (toTime(end) - toTime(start)) / DAY_MS

/** The Monday on or before a date. */
export const mondayOf = (date: string) => addDays(date, -((new Date(toTime(date)).getUTCDay() + 6) % 7))

/** Today on this device's own calendar. */
export function localToday(now = new Date()): string {
  return toDate(now.getTime() - now.getTimezoneOffset() * 60_000)
}

/** Every date from start to end, including both. */
export function datesBetween(start: string, end: string): string[] {
  return Array.from({ length: countDays(start, end) + 1 }, (_, index) => addDays(start, index))
}

/** Explains what is wrong with a trip's dates, or returns `null` if they are fine. */
export function checkTripDates(start: string | null, end: string | null): string | null {
  if (!start && !end) return null
  if (!start) return 'Add a start date, or clear the end date.'
  if (!end) return 'Add an end date, or clear the start date.'
  if (end < start) return 'The end date is before the start date.'
  if (countDays(start, end) >= MAX_DAYS) return `Trips can be up to ${MAX_DAYS} days. Check the year.`
  return null
}

const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(toTime(date)).replace(',', '')

/** `Thu 14 Jan` */
export const formatDay = (date: string) => format(date, { weekday: 'short', day: 'numeric', month: 'short' })

/** `31 Dec` */
export const formatShortDay = (date: string) => format(date, { day: 'numeric', month: 'short' })

/** `Jan 2027` */
export const formatMonth = (date: string) => format(date, { month: 'short', year: 'numeric' })

/** `Thu 14 Jan`, or `Thu 14 Jan – Fri 15 Jan` for a day that lasts longer. */
export const formatDaySpan = ({ date, endDate }: { date: string; endDate: string | null }) =>
  formatDay(date) + (endDate ? ` – ${formatDay(endDate)}` : '')

/** `11 Jan – 26 Jan 2027`, with the first year only when it differs. */
export function formatRange(start: string, end: string): string {
  const long = (date: string) => format(date, { day: 'numeric', month: 'short', year: 'numeric' })
  if (start === end) return long(start)
  const first = start.slice(0, 4) === end.slice(0, 4) ? format(start, { day: 'numeric', month: 'short' }) : long(start)
  return `${first} – ${long(end)}`
}

/** `just now`, `5m ago`, `3h ago`, `2d ago`, or the date after a week. */
export function formatAgo(time: number, now = Date.now()): string {
  const minutes = Math.floor((now - time) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h ago`
  const days = Math.floor(minutes / (24 * 60))
  return days < 7 ? `${days}d ago` : formatShortDay(localToday(new Date(time)))
}

/** `1 Jan 2027, 14:02`, in the device's own time zone. */
export const formatTimestamp = (time: number) =>
  new Date(time).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
