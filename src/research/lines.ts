/** What a line of a note starts with: an indent, then `- `, a checkbox such as `[] ` or `[x] `, or both. */
const START = /^(\s*)(- )?(?:\[([ xX]?)\] )?/

export interface Line {
  indent: string
  kind: 'TEXT' | 'BULLET' | 'TASK'
  done: boolean
  /** The length of everything before the text itself. */
  start: number
  text: string
}

export function parseLine(line: string): Line {
  const [whole, indent, bullet, box] = START.exec(line)!
  return {
    indent,
    kind: box !== undefined ? 'TASK' : bullet ? 'BULLET' : 'TEXT',
    done: box?.toLowerCase() === 'x',
    start: whole.length,
    text: line.slice(whole.length).trim(),
  }
}

/** How the line after this one starts, or `null` if this one is an empty item, which ends the list. */
export function nextStart(line: string): string | null {
  const { kind, indent, start, text } = parseLine(line)
  if (kind === 'TEXT') return indent
  if (!text) return null
  return line.slice(0, start).replace(/\[.?\]/, '[ ]')
}

/** The bullet or checkbox to give a line, or nothing if it has that one already. */
export const markFor = (line: Line, kind: 'BULLET' | 'TASK') => (line.kind === kind ? '' : kind === 'TASK' ? '[ ] ' : '- ')
