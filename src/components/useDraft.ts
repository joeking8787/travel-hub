import { useEffect, useRef, useState } from 'react'

/**
 * Holds what is being typed until `commit`, which also happens if the field goes away.
 * `save` resolves to `false` if the value was refused, which brings the stored one back.
 */
export function useDraft(value: string, save: (next: string) => Promise<boolean>) {
  const [draft, setDraft] = useState<string | null>(null)
  const pending = useRef<string | null>(null)

  // What was typed stays on show until the saved value arrives, so the old one never flashes back.
  useEffect(() => {
    if (pending.current === null) setDraft(null)
  }, [value])

  const clear = () => {
    pending.current = null
    setDraft(null)
  }
  const commit = async () => {
    const next = pending.current?.trim()
    if (next === undefined) return
    pending.current = null
    if ((next === value || !(await save(next))) && pending.current === null) setDraft(null)
  }
  const latestCommit = useRef(commit)
  useEffect(() => {
    latestCommit.current = commit
  })
  useEffect(() => () => void latestCommit.current(), [])

  return {
    value: draft ?? value,
    change: (next: string) => {
      pending.current = next
      setDraft(next)
    },
    commit,
    clear,
  }
}
