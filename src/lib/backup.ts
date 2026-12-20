import type { Table } from 'dexie'
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import { db, type FoodStamp, type LogEntry, type PageSticker, type Photo, type Placement, type Trip } from '../db/schema'
import { todayLocal } from './dates'

/**
 * Backup zip layout:
 *   manifest.json            { app, version, exportedAt, trips, entries, foodStamps, stickers, placements, photos (meta only) }
 *   photos/<id>.jpg          full photo
 *   photos/<id>.thumb.jpg    thumbnail
 */
const APP_ID = 'trip-passport'
const FORMAT_VERSION = 1

type PhotoMeta = Omit<Photo, 'blob' | 'thumb'>

interface Manifest {
  app: typeof APP_ID
  version: number
  exportedAt: string
  scope: 'all' | 'trip'
  trips: Trip[]
  entries: LogEntry[]
  foodStamps: FoodStamp[]
  photos: PhotoMeta[]
  /** country → palette key (added later, so optional) */
  countryColors?: Record<string, string>
  /** Day page stickers and where everything sits (added later, so optional) */
  stickers?: PageSticker[]
  placements?: Placement[]
}

type PageLayout = { stickers: PageSticker[]; placements: Placement[] }

/** Photo files are named .jpg, but see-through stickers are PNG inside: tell them apart by their first bytes. */
const imageType = (b: Uint8Array) => (b[0] === 0x89 && b[1] === 0x50 ? 'image/png' : 'image/jpeg')

function photoIdsFor(trips: Trip[], entries: LogEntry[], stamps: FoodStamp[], stickers: PageSticker[] = []): string[] {
  const ids = [
    ...trips.map((t) => t.coverPhotoId),
    ...entries.flatMap((e) => e.photoIds),
    ...stamps.map((s) => s.photoId),
    ...stickers.map((s) => (s.kind === 'photo' ? s.photoId : undefined)),
  ].filter((x): x is string => !!x)
  return [...new Set(ids)]
}

async function countryColorsFor(trips: Trip[], stamps: FoodStamp[]) {
  const countries = new Set([...trips.flatMap((t) => (t.cities ?? []).map((c) => c.country)), ...stamps.map((s) => s.country)])
  const rows = await db.settings.where('key').startsWith('countryColor:').toArray()
  const out: Record<string, string> = {}
  for (const r of rows) {
    const c = r.key.slice('countryColor:'.length)
    if (countries.has(c)) out[c] = r.value as string
  }
  return out
}

async function buildZip(scope: Manifest['scope'], trips: Trip[], entries: LogEntry[], foodStamps: FoodStamp[], layout: PageLayout) {
  const photos = (await db.photos.bulkGet(photoIdsFor(trips, entries, foodStamps, layout.stickers))).filter((p): p is Photo => !!p)
  const manifest: Manifest = {
    app: APP_ID,
    version: FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    scope,
    trips,
    entries,
    foodStamps,
    photos: photos.map(({ blob: _b, thumb: _t, ...meta }) => meta),
    countryColors: await countryColorsFor(trips, foodStamps),
    ...layout,
  }
  const files: Zippable = { 'manifest.json': strToU8(JSON.stringify(manifest, null, 1)) }
  for (const p of photos) {
    // JPEGs are already compressed, so store them as-is (level 0) to keep it fast.
    files[`photos/${p.id}.jpg`] = [new Uint8Array(await p.blob.arrayBuffer()), { level: 0 }]
    files[`photos/${p.id}.thumb.jpg`] = [new Uint8Array(await p.thumb.arrayBuffer()), { level: 0 }]
  }
  const bytes = zipSync(files, { level: 6 })
  return { blob: new Blob([bytes as BlobPart], { type: 'application/zip' }), photoCount: photos.length }
}

export async function exportAll() {
  const [trips, entries, foodStamps, stickers, placements] = await Promise.all([
    db.trips.toArray(),
    db.entries.toArray(),
    db.foodStamps.toArray(),
    db.stickers.toArray(),
    db.placements.toArray(),
  ])
  const { blob, photoCount } = await buildZip('all', trips, entries, foodStamps, { stickers, placements })
  return { blob, filename: `trip-passport-backup-${todayLocal()}.zip`, photoCount }
}

export async function exportTrip(tripId: string) {
  const trip = await db.trips.get(tripId)
  if (!trip) throw new Error('Trip not found')
  const [entries, foodStamps, stickers, placements] = await Promise.all([
    db.entries.where('tripId').equals(tripId).toArray(),
    db.foodStamps.where('tripId').equals(tripId).toArray(),
    db.stickers.where('tripId').equals(tripId).toArray(),
    db.placements.where('tripId').equals(tripId).toArray(),
  ])
  const { blob, photoCount } = await buildZip('trip', [trip], entries, foodStamps, { stickers, placements })
  const slug = trip.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'trip'
  return { blob, filename: `trip-passport-${slug}-${trip.startDate}.zip`, photoCount }
}

export interface ImportResult {
  added: { trips: number; entries: number; foodStamps: number; stickers: number; photos: number }
  skipped: number
}

/** Merge a backup into what's saved. Anything whose id already exists is left alone. */
export async function importBackup(file: Blob): Promise<ImportResult> {
  let unzipped: Record<string, Uint8Array>
  try {
    unzipped = unzipSync(new Uint8Array(await file.arrayBuffer()))
  } catch {
    throw new Error("That file isn't a zip file.")
  }
  const raw = unzipped['manifest.json']
  if (!raw) throw new Error("That zip isn't a Trip Passport backup.")
  const m = JSON.parse(strFromU8(raw)) as Manifest
  if (m.app !== APP_ID) throw new Error("That zip isn't a Trip Passport backup.")
  if (m.version > FORMAT_VERSION) throw new Error('This backup is from a newer version of the app. Update the app first.')

  const result: ImportResult = { added: { trips: 0, entries: 0, foodStamps: 0, stickers: 0, photos: 0 }, skipped: 0 }

  const photos: Photo[] = []
  for (const meta of m.photos ?? []) {
    const full = unzipped[`photos/${meta.id}.jpg`]
    const thumb = unzipped[`photos/${meta.id}.thumb.jpg`]
    if (!full) continue
    photos.push({
      ...meta,
      blob: new Blob([full as BlobPart], { type: imageType(full) }),
      thumb: new Blob([(thumb ?? full) as BlobPart], { type: imageType(thumb ?? full) }),
    })
  }

  await db.transaction('rw', [db.trips, db.entries, db.foodStamps, db.photos, db.settings, db.stickers, db.placements], async () => {
    // Country colors: keep any you've already chosen on this phone.
    for (const [country, key] of Object.entries(m.countryColors ?? {})) {
      const k = 'countryColor:' + country
      if (!(await db.settings.get(k))) await db.settings.put({ key: k, value: key })
    }
    const merge = async <T extends { id: string }>(table: Table<T, string>, items: T[] = []) => {
      const existing = await table.bulkGet(items.map((i) => i.id))
      const fresh = items.filter((_, i) => !existing[i])
      if (fresh.length) await table.bulkAdd(fresh)
      result.skipped += items.length - fresh.length
      return fresh.length
    }
    result.added.trips = await merge(db.trips as Table<Trip, string>, (m.trips ?? []).map((t) => ({ ...t, cities: t.cities ?? [] })))
    result.added.entries = await merge(db.entries as Table<LogEntry, string>, m.entries)
    result.added.foodStamps = await merge(db.foodStamps as Table<FoodStamp, string>, m.foodStamps)
    result.added.stickers = await merge(db.stickers as Table<PageSticker, string>, m.stickers)
    // Positions you already have on this phone are kept; they don't count as skipped items.
    const before = result.skipped
    await merge(db.placements as Table<Placement, string>, m.placements)
    result.skipped = before
    // Photos are matched by id, so a trip whose photos were removed gets them back.
    const restored = await merge(db.photos as Table<Photo, string>, photos)
    result.added.photos = restored
  })

  // A trip that had its photos removed is whole again once they're back.
  if (result.added.photos) {
    const trips = await db.trips.filter((t) => !!t.photosRemovedAt).toArray()
    for (const t of trips) {
      const [entries, stamps, stickers] = await Promise.all([
        db.entries.where('tripId').equals(t.id).toArray(),
        db.foodStamps.where('tripId').equals(t.id).toArray(),
        db.stickers.where('tripId').equals(t.id).toArray(),
      ])
      const ids = photoIdsFor([t], entries, stamps, stickers)
      const have = await db.photos.bulkGet(ids)
      if (have.every(Boolean)) await db.trips.update(t.id, { photosRemovedAt: undefined })
    }
  }
  return result
}

/** Photo count and bytes for a trip. */
export async function tripPhotoStats(tripId: string) {
  const trip = await db.trips.get(tripId)
  if (!trip) return { count: 0, bytes: 0 }
  const [entries, stamps, stickers] = await Promise.all([
    db.entries.where('tripId').equals(tripId).toArray(),
    db.foodStamps.where('tripId').equals(tripId).toArray(),
    db.stickers.where('tripId').equals(tripId).toArray(),
  ])
  const photos = (await db.photos.bulkGet(photoIdsFor([trip], entries, stamps, stickers))).filter((p): p is Photo => !!p)
  return { count: photos.length, bytes: photos.reduce((n, p) => n + p.blob.size + p.thumb.size, 0) }
}

/**
 * Removes a trip's photos from the phone but keeps all its text.
 * The photo ids stay on the stamps, so importing the archive zip brings them back.
 */
export async function removeTripPhotos(tripId: string) {
  await db.transaction('rw', [db.trips, db.entries, db.foodStamps, db.photos, db.stickers], async () => {
    const trip = await db.trips.get(tripId)
    if (!trip) return
    const [entries, stamps, stickers] = await Promise.all([
      db.entries.where('tripId').equals(tripId).toArray(),
      db.foodStamps.where('tripId').equals(tripId).toArray(),
      db.stickers.where('tripId').equals(tripId).toArray(),
    ])
    await db.photos.bulkDelete(photoIdsFor([trip], entries, stamps, stickers))
    await db.trips.update(tripId, { photosRemovedAt: Date.now() })
  })
}

/**
 * Hand a file to the user. On iPhone this opens the share sheet ("Save to Files").
 * Returns false if they cancelled.
 */
export async function saveFile(blob: Blob, filename: string): Promise<boolean> {
  const file = new File([blob], filename, { type: blob.type })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return true
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false
      // Share failed for another reason: fall through to a download.
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`
  return `${(n / 1024 ** 3).toFixed(2)} GB`
}
