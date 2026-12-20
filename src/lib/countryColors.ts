import { useLiveQuery } from 'dexie-react-hooks'
import { db, type FoodStamp, type StickerShape } from '../db/schema'

/** Vintage palette for country pages. `corner` is the accent used on page corners and tabs. */
export const PALETTE = [
  { key: 'pine', name: 'Pine', page: '#2F5D50', corner: '#E9A23B' },
  { key: 'brick', name: 'Brick', page: '#B5462F', corner: '#F2C94C' },
  { key: 'navy', name: 'Navy', page: '#1F2F4F', corner: '#E9A23B' },
  { key: 'teal', name: 'Harbor', page: '#1F4E66', corner: '#F2C94C' },
  { key: 'plum', name: 'Plum', page: '#6B3A5B', corner: '#E9C46A' },
  { key: 'olive', name: 'Olive', page: '#5E6B2F', corner: '#F6F0E4' },
  { key: 'rose', name: 'Rose', page: '#A8505A', corner: '#F2C94C' },
  { key: 'ochre', name: 'Ochre', page: '#A86A1F', corner: '#1F2F4F' },
] as const

export type PaletteKey = (typeof PALETTE)[number]['key']
export type PaletteColor = (typeof PALETTE)[number]

const KEY_PREFIX = 'countryColor:'

export const colorByKey = (key: string | undefined): PaletteColor | undefined => PALETTE.find((p) => p.key === key)

/** Map of country → palette color, live. */
export function useCountryColors(): Map<string, PaletteColor> | undefined {
  return useLiveQuery(async () => {
    const rows = await db.settings.where('key').startsWith(KEY_PREFIX).toArray()
    const m = new Map<string, PaletteColor>()
    for (const r of rows) {
      const c = colorByKey(r.value as string)
      if (c) m.set(r.key.slice(KEY_PREFIX.length), c)
    }
    return m
  })
}

export async function setCountryColor(country: string, key: PaletteKey) {
  await db.settings.put({ key: KEY_PREFIX + country, value: key })
}

/** Gives every listed country without a color the first unused palette color (cycling if all are used). */
export async function ensureCountryColors(countries: string[]) {
  const rows = await db.settings.where('key').startsWith(KEY_PREFIX).toArray()
  const have = new Map(rows.map((r) => [r.key.slice(KEY_PREFIX.length), r.value as string]))
  const used = new Set(have.values())
  for (const country of new Set(countries.filter(Boolean))) {
    if (have.has(country)) continue
    const free = PALETTE.find((p) => !used.has(p.key)) ?? PALETTE[used.size % PALETTE.length]
    used.add(free.key)
    have.set(country, free.key)
    await setCountryColor(country, free.key)
  }
}

/** Used before a color is saved, so nothing ever renders without one. */
export function fallbackColor(country: string): PaletteColor {
  let h = 0
  for (const ch of country) h = (h * 31 + ch.charCodeAt(0)) | 0
  return PALETTE[Math.abs(h) % PALETTE.length]
}

export const SHAPES: StickerShape[] = ['oval', 'circle', 'tag', 'arch']

export const randomShape = (): StickerShape => SHAPES[Math.floor(Math.random() * SHAPES.length)]

/** Older stamps have no saved shape: derive a stable one from the id. */
export function shapeOf(stamp: FoodStamp): StickerShape {
  if (stamp.stickerShape) return stamp.stickerShape
  let h = 0
  for (const ch of stamp.id) h = (h * 31 + ch.charCodeAt(0)) | 0
  return SHAPES[Math.abs(h) % SHAPES.length]
}

/** Small stable tilt in degrees from an id. */
export function tiltFor(id: string, spread = 3): number {
  let h = 7
  for (const ch of id) h = (h * 33 + ch.charCodeAt(0)) | 0
  return ((Math.abs(h) % (spread * 2 + 1)) - spread) * 1.2
}
