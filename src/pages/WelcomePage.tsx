import { useRef, type ChangeEvent } from 'react'
import { ErrorMessage } from '../components/ErrorMessage'
import { ImportDialog } from '../components/ImportDialog'
import { BlankSlate } from '../home/BlankSlate'
import { TripHub } from '../home/TripHub'
import { useTripImport } from '../home/useTripImport'
import { useTripSummaries } from '../home/useTripSummaries'
import { addDemoTrip } from '../trips/demoTrip'

/** The first screen: a place to start when there are no trips, and the list of them otherwise. */
export function WelcomePage() {
  const trips = useTripSummaries()
  const fileInput = useRef<HTMLInputElement>(null)
  const { busy, error, conflict, importFile, open, resolve } = useTripImport()

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = '' // so choosing the same file again still counts as a change
    if (file) importFile(file)
  }

  if (!trips) return null
  const shared = { busy, error: <ErrorMessage>{error}</ErrorMessage>, onImport: () => fileInput.current?.click() }
  return (
    <>
      {trips.length === 0 ? (
        <BlankSlate {...shared} onDemo={() => open(addDemoTrip)} />
      ) : (
        <TripHub {...shared} trips={trips} onOpen={open} />
      )}
      <input
        ref={fileInput}
        type="file"
        hidden
        aria-label="Trip backup file"
        accept=".zip,.json,.txt,application/zip,application/x-zip-compressed,application/json,text/plain"
        onChange={chooseFile}
      />
      {conflict && <ImportDialog {...conflict} onCancel={() => resolve(null)} onChoose={resolve} />}
    </>
  )
}
