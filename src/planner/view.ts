import { useSyncExternalStore } from 'react'

interface View {
  dayId: string | null
  all: boolean
  /** Goes up each time a day is chosen, as opposed to scrolled to. */
  jumps: number
}

// Kept outside the page so that it survives a visit to another tab.
let current: View = { dayId: null, all: false, jumps: 0 }
const listeners = new Set<() => void>()

function update(change: Partial<View>) {
  current = { ...current, ...change }
  listeners.forEach((listener) => listener())
}

/** Goes to a day. */
export const chooseDay = (dayId: string) => update({ dayId, jumps: current.jumps + 1 })
/** Records which day has been scrolled to. */
export const passDay = (dayId: string) => dayId !== current.dayId && update({ dayId })
export const showAll = (all: boolean) => update({ all })

export function useView(): View {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
}
