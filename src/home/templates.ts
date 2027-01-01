import { Building2, Car, TreePalm, type LucideIcon } from 'lucide-react'

export interface TripTemplate {
  id: string
  label: string
  icon: LucideIcon
  /** The colors of its tile. */
  tint: string
  title: string
  days: number
  backlog: readonly string[]
}

/** Ways to start a trip. This is public, so it may hold only to-dos that suit anyone. */
export const TEMPLATES: readonly TripTemplate[] = [
  {
    id: 'city-break', label: '5-day city break', icon: Building2,
    tint: 'border-transit-line bg-transit-soft text-transit-ink', title: 'City break', days: 5,
    backlog: ['Book a place to stay', 'Plan getting in from the airport', 'Shortlist places to eat'],
  },
  {
    id: 'road-trip', label: 'Road trip route', icon: Car,
    tint: 'border-activity-line bg-activity-soft text-activity-ink', title: 'Road trip', days: 7,
    backlog: ['Sketch the route and stops', 'Book the car', 'Book stays along the way'],
  },
  {
    id: 'weekend', label: 'Weekend getaway', icon: TreePalm,
    tint: 'border-food-line bg-food-soft text-food-ink', title: 'Weekend away', days: 2,
    backlog: ['Book a place to stay', 'Pick one thing to do each day'],
  },
]

export const findTemplate = (id: string | null) => TEMPLATES.find((template) => template.id === id)
