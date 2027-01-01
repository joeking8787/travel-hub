import { db } from '../db'
import { addDays, formatRange } from './dates'
import type { Attachment, Card, Day, TripContents } from './model'
import { addTrip } from './tripStore'

// Everything here is invented. Fixed ids mean the demo is only ever added once.
const TRIP_ID = 'demo-trip'

function sampleImage(title: string, lines: string[], color: string): Blob {
  const rows = lines
    .map((line, i) => `<text x="40" y="${170 + i * 56}" font-size="28" fill="#334155">${line}</text>`)
    .join('')
  return new Blob(
    [
      `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" font-family="sans-serif">` +
        `<rect width="640" height="420" fill="#fff"/><rect width="640" height="96" fill="${color}"/>` +
        `<text x="40" y="62" font-size="36" font-weight="bold" fill="#fff">${title}</text>${rows}</svg>`,
    ],
    { type: 'image/svg+xml' },
  )
}

/** A Monday at least four weeks away, so bookings and deadlines are always upcoming. */
function demoStart(now: Date): string {
  const earliest = addDays(now.toISOString().slice(0, 10), 28)
  const weekday = new Date(`${earliest}T00:00:00Z`).getUTCDay()
  return addDays(earliest, (8 - weekday) % 7)
}

export function buildDemoTrip(now: Date): TripContents {
  const startDate = demoStart(now)
  const endDate = addDays(startDate, 4)
  const createdAt = now.getTime()
  const date = (index: number) => addDays(startDate, index)

  const day = (index: number, partId: string, routeLabel: string): Day => ({
    id: `demo-day-${index + 1}`,
    tripId: TRIP_ID,
    partId,
    date: date(index),
    endDate: null,
    routeLabel,
    order: index,
  })

  let cardCount = 0
  /** `dayNumber` 0 puts the card in the backlog. */
  const card = (dayNumber: number, title: string, details: Partial<Card> = {}): Card => ({
    id: `demo-card-${cardCount + 1}`,
    tripId: TRIP_ID,
    locationState: dayNumber ? 'SCHEDULED' : 'BACKLOG',
    dayId: dayNumber ? `demo-day-${dayNumber}` : null,
    sectionGroup: 'PLANS_BOOKINGS',
    timeSlot: 'ANYTIME',
    exactTime: null,
    category: 'ACTIVITY',
    title,
    subtitleOrNotes: '',
    bookingStatus: 'NONE',
    isCompleted: false,
    order: cardCount++,
    ...details,
  })

  const attachment = (
    number: number,
    fileName: string,
    caption: string,
    blob: Blob,
    target: Partial<Attachment>,
  ): Attachment => ({
    id: `demo-attachment-${number}`,
    tripId: TRIP_ID,
    fileName,
    mimeType: blob.type,
    blob,
    thumbnailBlob: null,
    caption,
    targetType: 'UNASSIGNED',
    dayId: null,
    cardId: null,
    stayId: null,
    researchNoteId: null,
    section: null,
    createdAt: createdAt + number,
    ...target,
  })

  const cards = [
    card(1, 'Flight ZZ 101 to Larkspur', {
      sectionGroup: 'TRANSIT', category: 'TRANSIT', timeSlot: 'MORNING', exactTime: '08:05', bookingStatus: 'BOOKED',
    }),
    card(1, 'Check in and drop bags', { category: 'LODGING_LOGISTIC', timeSlot: 'AFTERNOON', exactTime: '15:00' }),
    card(1, 'Dumplings at Lantern Lane', { category: 'FOOD', timeSlot: 'EVENING', subtitleOrNotes: 'Cash only' }),
    card(2, 'Harbour Market', { category: 'SHOPPING', timeSlot: 'MORNING' }),
    card(2, 'Clockwork Museum', { timeSlot: 'AFTERNOON', exactTime: '14:00', bookingStatus: 'BOOKED' }),
    card(2, 'Night noodle stalls', { category: 'FOOD', timeSlot: 'SUPPER_NIGHT' }),
    card(2, 'Print museum tickets', { sectionGroup: 'ACTION_NOTES', category: 'TODO' }),
    card(3, 'Scenic train to Mossgate', {
      sectionGroup: 'TRANSIT', category: 'TRANSIT', timeSlot: 'MORNING', exactTime: '10:30', bookingStatus: 'NOT_BOOKED',
    }),
    card(3, 'Cedar Hot Spring', { timeSlot: 'AFTERNOON', bookingStatus: 'BUY_AT_VENUE' }),
    card(3, 'Set dinner at the inn', { category: 'FOOD', timeSlot: 'EVENING', exactTime: '18:30', bookingStatus: 'PRE_ORDERED' }),
    card(4, 'Fern Valley walk', { timeSlot: 'MORNING', subtitleOrNotes: 'About 2 hours, bring water' }),
    card(4, 'Pottery workshop', { timeSlot: 'AFTERNOON', exactTime: '13:30', bookingStatus: 'NOT_BOOKED' }),
    card(5, 'Flight ZZ 102 home', {
      sectionGroup: 'TRANSIT', category: 'TRANSIT', timeSlot: 'EVENING', exactTime: '19:20', bookingStatus: 'BOOKED',
    }),
    card(0, 'Observatory night view', { subtitleOrNotes: 'Only on clear evenings' }),
    card(0, 'Salt bread bakery', { category: 'FOOD' }),
    card(0, 'Arrange luggage forwarding', { sectionGroup: 'ACTION_NOTES', category: 'TODO' }),
    card(0, 'Download offline maps', { sectionGroup: 'ACTION_NOTES', category: 'TODO', isCompleted: true }),
  ]
  const cardId = (title: string) => cards.find((c) => c.title === title)!.id

  return {
    trip: {
      id: TRIP_ID,
      title: 'Demo Trip',
      dateRangeLabel: formatRange(startDate, endDate),
      startDate,
      endDate,
      routeBreadcrumbs: ['Larkspur', 'Mossgate', 'Larkspur'],
      updatedAt: createdAt,
      lastBackup: null,
    },
    parts: [
      { id: 'demo-part-1', tripId: TRIP_ID, order: 0, title: 'PART 1: LARKSPUR', subtitle: '2 Nights', color: '#4338CA' },
      { id: 'demo-part-2', tripId: TRIP_ID, order: 1, title: 'PART 2: MOSSGATE', subtitle: '2 Nights', color: '#0D9488' },
    ],
    days: [
      day(0, 'demo-part-1', 'Home → Larkspur'),
      day(1, 'demo-part-1', 'Larkspur'),
      day(2, 'demo-part-2', 'Larkspur → Mossgate'),
      day(3, 'demo-part-2', 'Mossgate'),
      day(4, 'demo-part-2', 'Mossgate → Home'),
    ],
    stays: [
      {
        id: 'demo-stay-1', tripId: TRIP_ID, hotelName: 'Paper Crane Hotel', roomDetails: '1 twin room',
        checkInDate: date(0), checkOutDate: date(2), breakfastIncluded: true,
        freeCancellationDeadline: addDays(startDate, -7), notes: '',
      },
      {
        id: 'demo-stay-2', tripId: TRIP_ID, hotelName: 'Mossgate Inn', roomDetails: '1 tatami room',
        checkInDate: date(2), checkOutDate: date(4), breakfastIncluded: false,
        freeCancellationDeadline: null, notes: 'Front desk closes at 22:00',
      },
    ],
    cards,
    researchNotes: [
      {
        id: 'demo-note-1', tripId: TRIP_ID, title: 'Getting around', partId: 'demo-part-1', linkedDayId: 'demo-day-1',
        tags: ['Transit'], content: '- Buy a transit card at the airport\n- Last tram leaves at 23:40\n[] Check the train timetable\n- Arrange luggage forwarding',
        promotions: [{ line: 3, cardId: cardId('Arrange luggage forwarding') }],
        isPinned: true, updatedAt: createdAt, order: 0,
      },
      {
        id: 'demo-note-2', tripId: TRIP_ID, title: 'Mossgate ideas', partId: 'demo-part-2', linkedDayId: null,
        tags: ['Food', 'Walks'], content: '- Mountain vegetable lunch\n- Waterfall is best before noon',
        promotions: [],
        isPinned: false, updatedAt: createdAt, order: 1,
      },
    ],
    attachments: [
      attachment(1, 'tram-map.svg', 'Tram map', sampleImage('Larkspur Trams', ['Line A: Airport – Harbour', 'Line B: Harbour – Museum'], '#0284C7'), {
        targetType: 'DAY', dayId: 'demo-day-1',
      }),
      attachment(2, 'museum-ticket.svg', 'Museum ticket', sampleImage('Clockwork Museum', ['Admit two', 'Entry 14:00'], '#059669'), {
        targetType: 'CARD', cardId: cardId('Clockwork Museum'),
      }),
      attachment(3, 'train-times.svg', 'Train timetable', sampleImage('Scenic Train', ['10:30  Larkspur', '12:05  Mossgate'], '#7C3AED'), {
        targetType: 'RESEARCH', researchNoteId: 'demo-note-1',
      }),
    ],
  }
}

/** Adds the demo trip if it is not there yet, and returns its id. */
export function addDemoTrip(): Promise<string> {
  return db.transaction('rw', db.tables, async () => {
    if (!(await db.trips.get(TRIP_ID))) await addTrip(buildDemoTrip(new Date()))
    return TRIP_ID
  })
}
