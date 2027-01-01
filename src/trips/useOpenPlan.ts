import { useLiveQuery } from 'dexie-react-hooks'
import type { TripContents } from './model'
import { getOpenTrip, readTrip } from './tripStore'

export async function readOpenPlan(): Promise<TripContents | null> {
  const trip = await getOpenTrip()
  return (trip && (await readTrip(trip.id))) ?? null
}

/** The open trip with everything in it: `undefined` while loading, `null` if no trip is open. */
export const useOpenPlan = () => useLiveQuery(readOpenPlan)
