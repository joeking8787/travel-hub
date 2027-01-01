import type { Card } from '../trips/model'

export const STATUS: Record<Card['bookingStatus'], { label: string; style: string }> = {
  NONE: { label: 'None', style: 'border-line-strong bg-surface text-muted' },
  NOT_BOOKED: { label: 'Not Booked', style: 'border-alert-line bg-alert-soft text-alert' },
  BOOKED: { label: 'Booked', style: 'border-booked-line bg-booked-soft text-booked' },
  BUY_AT_VENUE: { label: 'Buy at Venue', style: 'border-venue-line bg-venue-soft text-venue' },
  PRE_ORDERED: { label: 'Pre-Ordered', style: 'border-booked-line bg-booked-soft text-booked' },
}

export const CATEGORY: Record<Card['category'], { label: string; stripe: string; dot: string }> = {
  TRANSIT: { label: 'Transit', stripe: 'border-l-transit', dot: 'bg-transit' },
  ACTIVITY: { label: 'Activity', stripe: 'border-l-activity', dot: 'bg-activity' },
  FOOD: { label: 'Food', stripe: 'border-l-food', dot: 'bg-food' },
  SHOPPING: { label: 'Shopping', stripe: 'border-l-shopping', dot: 'bg-shopping' },
  LODGING_LOGISTIC: { label: 'Lodging & logistics', stripe: 'border-l-todo', dot: 'bg-todo' },
  TODO: { label: 'To-do', stripe: 'border-l-todo', dot: 'bg-todo' },
}
