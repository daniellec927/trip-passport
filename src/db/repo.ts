import { db, type FoodStamp, type LogEntry, type Trip } from './schema'
import { newId } from '../lib/ids'

type NewTrip = Omit<Trip, 'id' | 'createdAt' | 'updatedAt' | 'archived'> & { archived?: boolean }
type NewEntry = Omit<LogEntry, 'id' | 'createdAt' | 'updatedAt'>
type NewStamp = Omit<FoodStamp, 'id' | 'createdAt' | 'updatedAt'>

const stamp = () => {
  const now = Date.now()
  return { createdAt: now, updatedAt: now }
}

export async function addTrip(input: NewTrip): Promise<string> {
  const id = newId()
  await db.trips.add({ archived: false, ...input, id, ...stamp() })
  return id
}

export async function updateTrip(id: string, changes: Partial<Omit<Trip, 'id' | 'createdAt'>>) {
  await db.trips.update(id, { ...changes, updatedAt: Date.now() })
}

/** Deletes a trip with its entries, food stamps and their photos. */
export async function deleteTrip(id: string) {
  await db.transaction('rw', [db.trips, db.entries, db.foodStamps, db.photos, db.stickers, db.placements], async () => {
    const trip = await db.trips.get(id)
    const entries = await db.entries.where('tripId').equals(id).toArray()
    const stamps = await db.foodStamps.where('tripId').equals(id).toArray()
    const stickers = await db.stickers.where('tripId').equals(id).toArray()
    const photoIds = [
      trip?.coverPhotoId,
      ...entries.flatMap((e) => e.photoIds),
      ...stamps.map((s) => s.photoId),
      ...stickers.map((s) => (s.kind === 'photo' ? s.photoId : undefined)),
    ].filter((p): p is string => !!p)
    await db.photos.bulkDelete(photoIds)
    await db.entries.where('tripId').equals(id).delete()
    await db.foodStamps.where('tripId').equals(id).delete()
    await db.stickers.where('tripId').equals(id).delete()
    await db.placements.where('tripId').equals(id).delete()
    await db.trips.delete(id)
  })
}

export async function addEntry(input: NewEntry): Promise<string> {
  const id = newId()
  await db.entries.add({ ...input, id, ...stamp() })
  return id
}

export async function updateEntry(id: string, changes: Partial<Omit<LogEntry, 'id' | 'createdAt'>>) {
  await db.entries.update(id, { ...changes, updatedAt: Date.now() })
}

export async function deleteEntry(id: string) {
  await db.transaction('rw', [db.entries, db.photos], async () => {
    const entry = await db.entries.get(id)
    if (entry) await db.photos.bulkDelete(entry.photoIds)
    await db.entries.delete(id)
  })
}

export async function addFoodStamp(input: NewStamp): Promise<string> {
  const id = newId()
  await db.foodStamps.add({ ...input, id, ...stamp() })
  return id
}

export async function updateFoodStamp(id: string, changes: Partial<Omit<FoodStamp, 'id' | 'createdAt'>>) {
  await db.foodStamps.update(id, { ...changes, updatedAt: Date.now() })
}

export async function deleteFoodStamp(id: string) {
  await db.transaction('rw', [db.foodStamps, db.photos], async () => {
    const s = await db.foodStamps.get(id)
    if (s?.photoId) await db.photos.delete(s.photoId)
    await db.foodStamps.delete(id)
  })
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key)
  return row ? (row.value as T) : fallback
}

export async function setSetting(key: string, value: unknown) {
  await db.settings.put({ key, value })
}
