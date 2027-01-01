import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { localToday } from '../trips/dates'
import { coverColors, summarise, type TripSummary } from './summary'

export interface TripTile extends TripSummary {
  cover: [string, string]
}

async function readTiles(): Promise<TripTile[]> {
  const today = localToday()
  return Promise.all(
    (await db.trips.toArray()).map(async (trip) => {
      const mine = { tripId: trip.id }
      const [stays, backlog, notes, parts] = await Promise.all([
        db.stays.where(mine).count(),
        db.cards.where(mine).filter((card) => card.locationState === 'BACKLOG').count(),
        db.researchNotes.where(mine).count(),
        db.parts.where(mine).sortBy('order'),
      ])
      return {
        ...summarise(trip, { stays, backlog, notes }, today),
        cover: coverColors(trip.id, parts.map((part) => part.color)),
      }
    }),
  )
}

/** Every trip on this device, in no particular order. `undefined` while loading. */
export const useTripSummaries = () => useLiveQuery(readTiles)
