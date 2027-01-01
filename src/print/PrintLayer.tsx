import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { getOpenTrip } from '../trips/tripStore'
import { Itinerary } from './Itinerary'
import { clearPrint, requestPrint, usePrintRequest, type PrintRequest } from './request'

function PrintJob({ plan, urls }: PrintRequest) {
  const paper = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let cancelled = false
    const appTitle = document.title
    const start = async () => {
      const images = [...(paper.current?.querySelectorAll('img') ?? [])]
      await Promise.allSettled(images.map((image) => image.decode()))
      await new Promise((resolve) => setTimeout(resolve)) // broken ones are replaced by their name
      if (cancelled) return
      document.title = plan.trip.title || appTitle // the suggested PDF file name
      window.print()
    }
    void start()
    // Android's print window opens after `print()` returns and may lay out the page again, so the
    // itinerary stays until the app is used again.
    document.addEventListener('pointerdown', clearPrint)
    document.addEventListener('keydown', clearPrint)
    return () => {
      cancelled = true
      document.title = appTitle
      document.removeEventListener('pointerdown', clearPrint)
      document.removeEventListener('keydown', clearPrint)
    }
  }, [plan])
  return (
    <div ref={paper} data-print className="hidden leading-snug print:block">
      <Itinerary plan={plan} urls={urls} />
    </div>
  )
}

/** Prints the itinerary when asked. It is only ever visible on paper. */
export function PrintLayer() {
  const request = usePrintRequest()
  const hasTrip = !!useLiveQuery(getOpenTrip)
  useEffect(() => {
    if (!hasTrip) return
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'p') return
      event.preventDefault()
      if (!event.repeat) void requestPrint()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [hasTrip])
  return request && createPortal(<PrintJob {...request} />, document.body)
}
