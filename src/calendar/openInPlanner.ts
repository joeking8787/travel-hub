import { chooseDay } from '../planner/view'
import { navigate } from '../routing'
import type { Day } from '../trips/model'

/** Goes to the day in Planner, or to Planner as it was left if there is no day. */
export function openInPlanner(day?: Day) {
  if (day) chooseDay(day.id)
  navigate('planner')
}
