import { useEffect, useRef, useState } from 'react'
import { SAVE_ERROR } from '../attachments/capture'
import { showToast } from '../components/Toast'
import { saveNote, type NoteText } from './noteStore'

const DELAY_MS = 200

/** Saves a note shortly after each edit, and at once if the note is closed or the app goes to the background. */
export function useAutoSave(noteId: string, updatedAt: number) {
  const [status, setStatus] = useState<'saved' | 'saving' | 'failed'>('saved')
  const pending = useRef<Partial<NoteText> | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const savedAt = useRef(updatedAt)

  const flush = async () => {
    clearTimeout(timer.current)
    const fields = pending.current
    if (!fields) return
    pending.current = null
    try {
      await saveNote(noteId, fields)
      savedAt.current = Date.now()
      if (!pending.current) setStatus('saved')
    } catch (error) {
      console.error('Could not save a note', error)
      const since = pending.current as Partial<NoteText> | null
      pending.current = { ...fields, ...since } // goes with the next edit
      setStatus('failed')
      showToast(SAVE_ERROR)
    }
  }
  const latestFlush = useRef(flush)
  useEffect(() => {
    latestFlush.current = flush
  })
  useEffect(() => {
    const save = () => void latestFlush.current()
    document.addEventListener('visibilitychange', save)
    window.addEventListener('pagehide', save)
    return () => {
      document.removeEventListener('visibilitychange', save)
      window.removeEventListener('pagehide', save)
      save()
    }
  }, [])

  return {
    status,
    edit(fields: Partial<NoteText>) {
      pending.current = { ...pending.current, ...fields }
      setStatus('saving')
      clearTimeout(timer.current)
      timer.current = setTimeout(() => void latestFlush.current(), DELAY_MS)
    },
    flush,
    /** Whether a stored version is newer than everything typed here. */
    isNewer: (time: number) => pending.current === null && time > savedAt.current,
    /** Takes note of a save made some other way. */
    markSaved() {
      savedAt.current = Date.now()
    },
  }
}
