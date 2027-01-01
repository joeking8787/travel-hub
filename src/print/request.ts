import { useSyncExternalStore } from 'react'
import { showToast } from '../components/Toast'
import type { TripContents } from '../trips/model'
import { readOpenPlan } from '../trips/useOpenPlan'

export interface PrintRequest {
  plan: TripContents
  /** An address for each picture, by attachment. */
  urls: Map<string, string>
}

let current: PrintRequest | null = null
const listeners = new Set<() => void>()

function update(next: PrintRequest | null) {
  current?.urls.forEach((url) => URL.revokeObjectURL(url))
  current = next
  listeners.forEach((listener) => listener())
}

/** Prepares the open trip for paper. `PrintLayer` opens the print window once everything is ready. */
export async function requestPrint() {
  // Saves anything still being typed, so that it is printed too.
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  try {
    const plan = await readOpenPlan()
    if (!plan) return
    const images = plan.attachments.filter(({ mimeType }) => mimeType.startsWith('image/'))
    update({ plan, urls: new Map(images.map((item) => [item.id, URL.createObjectURL(item.thumbnailBlob ?? item.blob)])) })
  } catch (error) {
    console.error('Could not prepare the itinerary for printing', error)
    showToast('The itinerary couldn’t be printed. Reload the app and try again.')
  }
}

export const clearPrint = () => current && update(null)

export function usePrintRequest() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
}
