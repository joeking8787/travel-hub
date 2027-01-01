import { useSyncExternalStore } from 'react'
import type { SharedFile } from '../db'
import type { Attachment } from '../trips/model'
import type { Target } from './target'

/** What the save window is being asked to do. */
export type AssignRequest =
  | { kind: 'NEW'; tripId: string; files: File[] }
  | { kind: 'SHARED'; tripId: string; files: SharedFile[] }
  | { kind: 'MOVE'; tripId: string; attachments: Attachment[]; from: Target }

interface Overlays {
  assign: AssignRequest | null
  /** The attachments to step through, and the one to start at. */
  viewer: { ids: string[]; startId: string } | null
}

let current: Overlays = { assign: null, viewer: null }
const listeners = new Set<() => void>()

function update(change: Partial<Overlays>) {
  current = { ...current, ...change }
  listeners.forEach((listener) => listener())
}

export const openAssign = (assign: AssignRequest) => update({ assign })
export const closeAssign = () => update({ assign: null })
export const openViewer = (ids: string[], startId: string) => update({ viewer: { ids, startId } })
export const closeViewer = () => update({ viewer: null })
export const getOverlays = () => current

export function useOverlays(): Overlays {
  return useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, getOverlays)
}
