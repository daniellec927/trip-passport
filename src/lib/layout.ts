import { db, type Placement } from '../db/schema'

/** Rough height of each kind of item, in page widths, used to lay pages out without overlaps. */
export const ITEM_HEIGHT: Record<string, number> = { photo: 0.66, text: 0.32, stamp: 0.36, ticket: 0.34, cityStamp: 0.42, note: 0.3, food: 0.36, song: 0.24, photoSticker: 0.5 }

export const placementId = (tripId: string, date: string, itemKey: string) => `${tripId}|${date}|${itemKey}`

type Laid = { itemKey: string; h: number }

const jitter = (rand: () => number, n: number) => (rand() * 2 - 1) * n

/**
 * Lays items out in two loose columns (each goes into the shorter column), with a little
 * wobble and tilt so it reads like a collage. startY lets new items go below the existing ones.
 */
export function collageLayout(tripId: string, date: string, items: Laid[], rand = Math.random, startY = 0.08, z0 = 1): Placement[] {
  const colY = [startY, startY + 0.12]
  return items.map((it, i) => {
    const c = colY[0] <= colY[1] ? 0 : 1
    const y = colY[c] + it.h / 2
    colY[c] += it.h + 0.06
    return {
      id: placementId(tripId, date, it.itemKey),
      tripId,
      date,
      itemKey: it.itemKey,
      x: (c === 0 ? 0.3 : 0.7) + jitter(rand, 0.05),
      y: y + jitter(rand, 0.03),
      rot: jitter(rand, 7),
      scale: 1,
      z: z0 + i,
    }
  })
}

/**
 * A random spot with a small tilt, on top of everything. Of a dozen random tries it takes
 * the one farthest from what's already there, so a new sticker rarely hides another.
 */
export function randomPlacement(tripId: string, date: string, itemKey: string, existing: Placement[]): Placement {
  const bottom = Math.max(0.4, ...existing.map((p) => p.y))
  const z = Math.max(0, ...existing.map((p) => p.z)) + 1
  let best = { x: 0.5, y: 0.3, d: -1 }
  for (let i = 0; i < 12; i++) {
    const x = 0.25 + Math.random() * 0.5
    const y = 0.2 + Math.random() * (bottom + 0.25)
    // Vertical gaps count a bit less, since items are wider than they are tall.
    const d = Math.min(9, ...existing.map((p) => Math.hypot(p.x - x, (p.y - y) * 1.3)))
    if (d > best.d) best = { x, y, d }
  }
  return {
    id: placementId(tripId, date, itemKey),
    tripId,
    date,
    itemKey,
    x: best.x,
    y: best.y,
    rot: jitter(Math.random, 9),
    scale: 1,
    z,
  }
}

export const savePlacements = (ps: Placement[]) => db.placements.bulkPut(ps)

/** Small seeded random numbers, so a page's first layout is the same every time. */
export function seeded(seed: string) {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h >>>= 0) % 10000) / 10000
  }
}
