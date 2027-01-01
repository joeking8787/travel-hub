import { CalendarDays, FileText, LayoutList, NotebookPen, type LucideIcon } from 'lucide-react'
import type { Route } from '../routing'

interface NavItem {
  route: Route
  label: string
  shortLabel: string
  icon: LucideIcon
}

export const NAV_ITEMS: NavItem[] = [
  { route: 'research', label: 'Research', shortLabel: 'Research', icon: NotebookPen },
  { route: 'planner', label: 'Day Planner', shortLabel: 'Plan', icon: LayoutList },
  { route: 'doc', label: 'Edit Doc', shortLabel: 'Doc', icon: FileText },
  { route: 'calendar', label: 'Calendar', shortLabel: 'Cal', icon: CalendarDays },
]
