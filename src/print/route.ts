import type { Day } from '../trips/model'

/** The places a trip passes through, from its days' routes. */
export const tripRoute = (days: Pick<Day, 'routeLabel'>[]): string[] =>
  days
    .flatMap((day) => day.routeLabel.split(/→|->/))
    .map((place) => place.trim())
    .filter((place, index, all) => place && place !== all.slice(0, index).findLast(Boolean))
