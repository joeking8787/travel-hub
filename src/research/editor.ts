import { defaultKeymap, history, historyKeymap, invertedEffects } from '@codemirror/commands'
import { EditorState, MapMode, StateEffect, StateField, type Extension, type Line, type Range } from '@codemirror/state'
import { Decoration, EditorView, keymap, placeholder, WidgetType, type DecorationSet } from '@codemirror/view'
import type { ResearchNote } from '../trips/model'
import { markFor, nextStart, parseLine } from './lines'

type Promotions = ResearchNote['promotions']

// --- Which lines were promoted ---

/** A promoted line, as a stretch of text that moves with it. Only its start matters for finding the line. */
interface Link {
  from: number
  to: number
  cardId: string
}

const addLinks = StateEffect.define<Link[]>({
  map: (links, changes) => links.map((link) => ({ ...link, from: changes.mapPos(link.from, 1), to: changes.mapPos(link.to) })),
})

const links = StateField.define<Link[]>({
  create: () => [],
  update(value, { changes, docChanged, effects, newDoc }) {
    let next = value
    if (docChanged) {
      next = value.flatMap((link) => {
        const from = changes.mapPos(link.from, 1)
        const to = changes.mapPos(link.to, -1, MapMode.TrackDel)
        return to === null || from >= to ? [] : [{ ...link, from, to }]
      })
    }
    for (const effect of effects) {
      if (!effect.is(addLinks)) continue
      // A line has one link, the latest.
      const lineOf = ({ from }: Link) => newDoc.lineAt(from).number
      const taken = effect.value.map(lineOf)
      next = [...next.filter((link) => !taken.includes(lineOf(link))), ...effect.value]
    }
    return next
  },
})

/** Undoing the removal of a promoted line brings its link back too. */
const restoreLinks = invertedEffects.of(({ startState, state, docChanged }) => {
  if (!docChanged) return []
  const left = state.field(links).map(({ cardId }) => cardId)
  const lost = startState.field(links).filter(({ cardId }) => !left.includes(cardId))
  return lost.length > 0 ? [addLinks.of(lost)] : []
})

const linkOn = (state: EditorState, line: Line) =>
  state.field(links).find(({ from }) => from >= line.from && from <= line.to)?.cardId ?? null

const linkFor = ({ from, to }: Line, cardId: string): Link => ({ from, to, cardId })

function readLinks(state: EditorState, promotions: Promotions): Link[] {
  return promotions
    .filter(({ line }) => line >= 0 && line < state.doc.lines)
    .map(({ line, cardId }) => linkFor(state.doc.line(line + 1), cardId))
    .filter(({ from, to }) => from < to)
}

/** The note as it is stored. */
export const readNote = ({ state }: EditorView) => ({
  content: state.doc.toString(),
  promotions: state.field(links).map(({ from, cardId }) => ({ line: state.doc.lineAt(from).number - 1, cardId })),
})

// --- What the lines look like ---

const setBadges = StateEffect.define<Map<string, string>>()
const badges = StateField.define<Map<string, string>>({
  create: () => new Map(),
  update: (value, { effects }) => effects.find((effect) => effect.is(setBadges))?.value ?? value,
})

class Bullet extends WidgetType {
  eq() {
    return true
  }
  toDOM() {
    const dot = document.createElement('span')
    dot.className = 'note-bullet'
    dot.textContent = '•'
    return dot
  }
}

class Box extends WidgetType {
  constructor(readonly done: boolean, readonly text: string) {
    super()
  }
  eq(other: Box) {
    return other.done === this.done && other.text === this.text
  }
  toDOM(view: EditorView) {
    const label = document.createElement('label')
    label.className = 'note-box'
    const input = label.appendChild(document.createElement('input'))
    input.type = 'checkbox'
    input.checked = this.done
    input.setAttribute('aria-label', `Done: ${this.text}`)
    input.addEventListener('change', () => {
      const line = view.state.doc.lineAt(view.posAtDOM(label))
      const at = line.from + line.text.indexOf('[')
      const to = line.from + line.text.indexOf(']') + 1
      view.dispatch({ changes: { from: at, to, insert: input.checked ? '[x]' : '[ ]' }, userEvent: 'input' })
    })
    return label
  }
  /** Keeps the editor from taking the tap, which would open a phone's keyboard. */
  ignoreEvent() {
    return true
  }
}

class Badge extends WidgetType {
  constructor(readonly text: string) {
    super()
  }
  eq(other: Badge) {
    return other.text === this.text
  }
  toDOM() {
    const badge = document.createElement('span')
    badge.className = 'note-badge'
    badge.textContent = this.text
    return badge
  }
}

class PromoteButton extends WidgetType {
  constructor(readonly onPromote: () => void) {
    super()
  }
  eq() {
    return true
  }
  toDOM(view: EditorView) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'note-promote'
    button.textContent = '→ Promote'
    button.addEventListener('mousedown', (event) => event.preventDefault())
    button.addEventListener('click', () => {
      view.dispatch({ selection: { anchor: view.state.doc.lineAt(view.posAtDOM(button)).to } })
      view.focus() // where the keyboard returns to once a place is chosen
      this.onPromote()
    })
    return button
  }
  ignoreEvent() {
    return true
  }
}

const doneText = Decoration.mark({ class: 'note-done' })

function decorate(state: EditorState, onPromote: () => void): DecorationSet {
  const canHover = matchMedia('(hover: hover)').matches
  const ranges: Range<Decoration>[] = []
  for (let number = 1; number <= state.doc.lines; number++) {
    const line = state.doc.line(number)
    const { kind, indent, start, done, text } = parseLine(line.text)
    const body = line.from + start
    if (kind !== 'TEXT') {
      const widget = kind === 'TASK' ? new Box(done, text) : new Bullet()
      ranges.push(Decoration.replace({ widget }).range(line.from + indent.length, body))
    }
    if (done && body < line.to) ranges.push(doneText.range(body, line.to))
    const badge = state.field(badges).get(linkOn(state, line) ?? '')
    if (badge) ranges.push(Decoration.widget({ widget: new Badge(badge), side: 1 }).range(line.to))
    else if (text && canHover) ranges.push(Decoration.widget({ widget: new PromoteButton(onPromote), side: 1 }).range(line.to))
  }
  return Decoration.set(ranges)
}

// --- Commands ---

const currentLine = ({ state }: EditorView) => state.doc.lineAt(state.selection.main.head)

/** Enter in a list starts the next item, or ends the list from an empty one. */
function continueList(view: EditorView): boolean {
  const { from } = view.state.selection.main
  const line = view.state.doc.lineAt(from)
  const { kind, start } = parseLine(line.text)
  if (kind === 'TEXT' || from < line.from + start) return false
  const next = nextStart(line.text)
  view.dispatch(
    next === null
      ? { changes: { from: line.from, to: line.to }, userEvent: 'input' }
      : { ...view.state.replaceSelection(`\n${next}`), scrollIntoView: true, userEvent: 'input' },
  )
  return true
}

/** Makes the current line an item of a kind, or plain text again. */
export function toggleLine(view: EditorView, kind: 'BULLET' | 'TASK') {
  const line = currentLine(view)
  const before = parseLine(line.text)
  view.dispatch({
    changes: { from: line.from + before.indent.length, to: line.from + before.start, insert: markFor(before, kind) },
    userEvent: 'input',
  })
  view.focus()
}

export interface CurrentLine {
  /** The line without its bullet or checkbox. */
  text: string
  /** The card it was promoted to, which may be gone. */
  cardId: string | null
}

export function readLine(view: EditorView): CurrentLine {
  const line = currentLine(view)
  return { text: parseLine(line.text).text, cardId: linkOn(view.state, line) }
}

/** Records that the line at a position was promoted to a card. */
export const linkLine = (view: EditorView, position: number, cardId: string) =>
  view.dispatch({ effects: addLinks.of([linkFor(view.state.doc.lineAt(position), cardId)]) })

/** Goes back to typing at a position. Focus alone would leave the cursor at the start of the note. */
export function returnTo(view: EditorView, position: number) {
  view.focus()
  // Set in the page itself: the editor still believes it is there, so it would not move it.
  const { node, offset } = view.domAtPos(position)
  document.getSelection()?.collapse(node, offset)
}

export const showBadges = (view: EditorView, next: Map<string, string>) => view.dispatch({ effects: setBadges.of(next) })

// --- The editor ---

interface Options {
  content: string
  promotions: Promotions
  badges: Map<string, string>
  onEdit: () => void
  onLine: (line: CurrentLine) => void
  onPromote: () => void
}

function createState({ content, promotions, badges: firstBadges, onEdit, onLine, onPromote }: Options) {
  const look = StateField.define<DecorationSet>({
    create: (state) => decorate(state, onPromote),
    update: (value, { state, docChanged, effects }) =>
      docChanged || effects.length > 0 ? decorate(state, onPromote) : value,
    provide: (field) => [
      EditorView.decorations.from(field),
      EditorView.atomicRanges.of((view) => view.state.field(field).update({ filter: (from, to, { spec }) => from < to && !!spec.widget })),
    ],
  })
  // Files go to the app, which attaches them to the note. Left alone, the editor would read them as text.
  const takeFiles = (data: DataTransfer | null) => !!data && data.files.length > 0 && !data.getData('text/plain')
  const extensions: Extension[] = [
    links,
    badges.init(() => firstBadges),
    look,
    history(),
    restoreLinks,
    keymap.of([
      { key: 'Mod-Enter', run: () => (onPromote(), true) },
      { key: 'Enter', run: continueList },
      ...historyKeymap,
      ...defaultKeymap,
    ]),
    EditorView.lineWrapping,
    EditorView.contentAttributes.of({ 'aria-label': 'Note', spellcheck: 'true', autocapitalize: 'sentences' }),
    placeholder('Type or paste anything. Start a line with “- ” for a bullet or “[] ” for a checkbox.'),
    // Keeps the line being typed clear of the bars at the top and bottom.
    EditorView.scrollMargins.of(() => ({ top: 72, bottom: 128 })),
    EditorView.domEventHandlers({
      paste: (event) => takeFiles(event.clipboardData),
      drop: (event) => (event.dataTransfer?.files.length ?? 0) > 0,
    }),
    EditorView.updateListener.of(({ view, docChanged, selectionSet, transactions }) => {
      if (docChanged) onEdit()
      if (docChanged || selectionSet || transactions.some(({ effects }) => effects.length > 0)) onLine(readLine(view))
    }),
  ]
  const state = EditorState.create({ doc: content, extensions })
  return state.update({ effects: addLinks.of(readLinks(state, promotions)) }).state
}

export function createEditor(parent: HTMLElement, options: Options) {
  const view = new EditorView({ parent, state: createState(options) })
  return {
    view,
    /** Shows a version saved somewhere else, such as another window. */
    replace: (stored: Pick<Options, 'content' | 'promotions' | 'badges'>) => view.setState(createState({ ...options, ...stored })),
  }
}
