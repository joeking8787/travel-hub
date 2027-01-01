import type { Day, Stay } from './model'

/** Whether any night of the day is spent at the stay. */
export const coversDay = (stay: Stay, day: Day) =>
  stay.checkInDate <= (day.endDate ?? day.date) && stay.checkOutDate > day.date
