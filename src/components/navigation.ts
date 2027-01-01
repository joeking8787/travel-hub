import { CalendarDays, LayoutList, NotebookPen, type LucideIcon } from 'lucide-react'
import type { Route } from '../routing'

interface NavItem {
  route: Route
  label: string
  icon: LucideIcon
}

export const NAV_ITEMS: NavItem[] = [
  { route: 'research', label: 'Research', icon: NotebookPen },
  { route: 'planner', label: 'Planner', icon: LayoutList },
  { route: 'calendar', label: 'Calendar', icon: CalendarDays },
]
