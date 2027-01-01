import { useLiveQuery } from 'dexie-react-hooks'
import { useSyncExternalStore } from 'react'
import { db, type PlannerLayout } from '../db'

const DEFAULT: PlannerLayout = { consolidated: false, compact: false, stayColumn: true, hidden: [], backlogOpen: null }

async function readLayout(): Promise<PlannerLayout> {
  const setting = await db.settings.get('plannerLayout')
  return { ...DEFAULT, ...(setting?.key === 'plannerLayout' ? setting.value : {}) }
}

/** The layout chosen on this device, or `undefined` while it loads. */
export const useLayout = () => useLiveQuery(readLayout)

export function setLayout(change: Partial<PlannerLayout>) {
  db.transaction('rw', db.settings, async () => {
    await db.settings.put({ key: 'plannerLayout', value: { ...(await readLayout()), ...change } })
  }).catch((error) => console.error('Could not save the layout', error))
}

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (listener) => {
      const media = matchMedia(query)
      media.addEventListener('change', listener)
      return () => media.removeEventListener('change', listener)
    },
    () => matchMedia(query).matches,
  )
}
