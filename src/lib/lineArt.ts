import { useEffect, useState } from 'react'
import { db } from '../db/schema'

/**
 * Reads a photo and keeps only a few simple shapes, drawn later as an SVG
 * in a 150 × 90 box (the trip stamp's picture window):
 *  - ridge:  the skyline (where the sky ends), simplified to a few straight lines
 *  - ground: a gentle wave for the darkest, lowest part of the photo
 *  - sun:    a circle on the brightest, most colorful spot above the skyline
 */
export type LineArt = { ridge: string; ground: string; sun?: { x: number; y: number; r: number } }

const W = 150
const H = 90
const GW = 75 // analysis grid: half the SVG size
const GH = 45

type P = [number, number]

/** Douglas–Peucker: keeps only the corners that matter. */
function simplify(pts: P[], eps: number): P[] {
  if (pts.length < 3) return pts
  const [a, b] = [pts[0], pts[pts.length - 1]]
  let far = 0
  let idx = 0
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i]
    const d = Math.abs((b[1] - a[1]) * x - (b[0] - a[0]) * y + b[0] * a[1] - b[1] * a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1])
    if (d > far) {
      far = d
      idx = i
    }
  }
  if (far <= eps) return [a, b]
  return [...simplify(pts.slice(0, idx + 1), eps).slice(0, -1), ...simplify(pts.slice(idx), eps)]
}

const median = (xs: number[]) => [...xs].sort((p, q) => p - q)[xs.length >> 1]
const smooth = (ys: number[], r: number) => ys.map((_, i) => median(ys.slice(Math.max(0, i - r), i + r + 1)))
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export async function lineArt(photo: Blob): Promise<LineArt> {
  const bmp = await createImageBitmap(photo)
  const c = document.createElement('canvas')
  c.width = GW
  c.height = GH
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  // Cover-crop to the stamp's shape.
  const s = Math.max(GW / bmp.width, GH / bmp.height)
  ctx.filter = 'blur(0.6px)'
  ctx.drawImage(bmp, (GW - bmp.width * s) / 2, (GH - bmp.height * s) / 2, bmp.width * s, bmp.height * s)
  bmp.close()
  const d = ctx.getImageData(0, 0, GW, GH).data
  c.width = c.height = 0
  const px = (x: number, y: number) => {
    const i = (y * GW + x) * 4
    return [d[i], d[i + 1], d[i + 2]]
  }
  const lum = (x: number, y: number) => {
    const [r, g, b] = px(x, y)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

  // 1. Skyline: for each column, the first row that clearly differs from the sky at the top.
  const sky: number[] = []
  for (let x = 0; x < GW; x++) {
    const ref = px(x, 1)
    let y = 3
    while (y < GH - 2 && !(dist(px(x, y), ref) > 55 && dist(px(x, y + 1), ref) > 55)) y++
    sky.push(y)
  }
  const skyS = smooth(sky, 2)
  // Stretch the skyline so even a flat photo gives a clear ridge (between y 28 and 62).
  const lo = Math.min(...skyS)
  const hi = Math.max(...skyS)
  const span = Math.max(4, hi - lo)
  let ridgePts = simplify(
    skyS.map((y, x) => [(x / (GW - 1)) * W, 28 + ((y - lo) / span) * 34] as P),
    3,
  )
  // Keep it calm: drop the least important corner (smallest triangle) until 7 are left.
  const area = (a: P, b: P, c: P) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]))
  while (ridgePts.length > 7) {
    let k = 1
    for (let i = 2; i < ridgePts.length - 1; i++)
      if (area(ridgePts[i - 1], ridgePts[i], ridgePts[i + 1]) < area(ridgePts[k - 1], ridgePts[k], ridgePts[k + 1])) k = i
    ridgePts = ridgePts.filter((_, i) => i !== k)
  }
  const ridge = `M${ridgePts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')} V${H} H0 Z`

  // 2. Ground: where the darkest third starts below the skyline, smoothed into one soft wave.
  const lums: number[] = []
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) lums.push(lum(x, y))
  const dark = median(lums.filter((v) => v < median(lums)))
  const groundY: number[] = []
  for (let x = 0; x < GW; x++) {
    let y = Math.max(skyS[x], Math.floor(GH * 0.55))
    while (y < GH - 1 && lum(x, y) > dark) y++
    groundY.push(y * 2)
  }
  const g = smooth(groundY, 12)
  const at = (f: number) => clamp(g[Math.round(f * (GW - 1))], 64, 80)
  const [g0, g1, g2, g3] = [at(0), at(0.33), at(0.66), at(1)]
  const ground = `M0 ${g0.toFixed(1)} C40 ${(g1 - 6).toFixed(1)} 60 ${(g1 + 4).toFixed(1)} 75 ${((g1 + g2) / 2).toFixed(1)} S120 ${(g2 + 5).toFixed(1)} 150 ${g3.toFixed(1)} V${H} H0 Z`

  // 3. Sun: the brightest + most colorful spot above the skyline, if one stands out.
  let best = -1
  const score: [number, number, number][] = []
  for (let x = 0; x < GW; x++)
    for (let y = 0; y < Math.min(skyS[x], GH * 0.6); y++) {
      const [r, gg, b] = px(x, y)
      const sat = Math.max(r, gg, b) - Math.min(r, gg, b)
      const sc = lum(x, y) * 0.6 + sat * 0.8
      score.push([sc, x, y])
      best = Math.max(best, sc)
    }
  let sun: LineArt['sun']
  if (score.length > 20) {
    const avg = score.reduce((a, s2) => a + s2[0], 0) / score.length
    const top = score.filter((s2) => s2[0] > best - 18)
    if (best - avg > 35 && top.length < score.length * 0.25) {
      const cx = top.reduce((a, t) => a + t[1], 0) / top.length
      const cy = top.reduce((a, t) => a + t[2], 0) / top.length
      sun = { x: clamp(cx * 2, 18, W - 18), y: clamp(cy * 2, 14, 40), r: clamp(Math.sqrt(top.length / Math.PI) * 2, 9, 16) }
    }
  }
  return { ridge, ground, sun }
}

const cache = new Map<string, Promise<LineArt | undefined>>()

/** Line art for a stored photo (made on the phone once per session, a few ms). */
export function useLineArt(photoId: string | undefined) {
  const [art, setArt] = useState<LineArt>()
  useEffect(() => {
    let live = true
    setArt(undefined)
    if (!photoId) return
    if (!cache.has(photoId))
      cache.set(
        photoId,
        db.photos
          .get(photoId)
          .then((p) => (p ? lineArt(p.thumb) : undefined))
          .catch(() => undefined),
      )
    cache.get(photoId)!.then((a) => live && setArt(a))
    return () => {
      live = false
    }
  }, [photoId])
  return art
}
