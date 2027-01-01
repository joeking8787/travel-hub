import { useHash } from '../routing'

// Where you are in Research is part of the address, so a phone's Back button goes from a note to the list.
export const NOTES_HASH = '#/research'
export const VAULT_HASH = '#/research?vault'
export const noteHash = (id: string) => `#/research?note=${encodeURIComponent(id)}`

export function useResearchPlace(): { vault: boolean; noteId: string | null } {
  const query = new URLSearchParams(useHash().split('?')[1])
  return { vault: query.has('vault'), noteId: query.get('note') }
}
