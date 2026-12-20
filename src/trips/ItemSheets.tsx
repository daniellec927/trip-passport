import type { FoodStamp, LogEntry, Trip, TripCity } from '../db/schema'
import { StampForm } from './StampForm'
import { EntryForm } from './EntryForm'

export type ItemSheet =
  | { kind: 'none' }
  | { kind: 'addStamp'; city?: TripCity }
  | { kind: 'addEntry'; city?: TripCity }
  | { kind: 'editStamp'; stamp: FoodStamp }
  | { kind: 'editEntry'; entry: LogEntry }

/** Shows the add/edit sheet for a stamp or entry. Used by the trip page and the Scrapbook. */
export function ItemSheets({ trip, sheet, onClose }: { trip: Trip; sheet: ItemSheet; onClose: () => void }) {
  switch (sheet.kind) {
    case 'addStamp':
      return <StampForm trip={trip} initialCity={sheet.city} onClose={onClose} />
    case 'editStamp':
      return <StampForm trip={trip} stamp={sheet.stamp} onClose={onClose} />
    case 'addEntry':
      return <EntryForm trip={trip} initialCity={sheet.city} onClose={onClose} />
    case 'editEntry':
      return <EntryForm trip={trip} entry={sheet.entry} onClose={onClose} />
    default:
      return null
  }
}
