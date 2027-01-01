import { SAVE_ERROR } from '../attachments/capture'
import { showToast } from '../components/Toast'
import { PlanError, type Change } from '../trips/planStore'

let queue: Promise<unknown> = Promise.resolve()

/**
 * Makes a change, after any still under way, and resolves to whether it worked. Explains a failure.
 * `message` announces it with Undo; without one, or if it returns `null`, nothing is shown.
 */
export function perform<T extends Change>(action: () => Promise<T>, message?: (change: T) => string | null): Promise<boolean> {
  const result = queue.then(async () => {
    try {
      const change = await action()
      const text = message?.(change)
      if (text) showToast(text, change.undo)
      return true
    } catch (error) {
      if (!(error instanceof PlanError)) console.error('Could not change the plan', error)
      showToast(error instanceof PlanError ? error.message : SAVE_ERROR)
      return false
    }
  })
  queue = result
  return result
}

/** ` 3 items moved to the Backlog.`, or nothing. */
export const backlogNote = ({ backlogged }: Change) =>
  backlogged > 0 ? ` ${backlogged} ${backlogged === 1 ? 'item' : 'items'} moved to the Backlog.` : ''
