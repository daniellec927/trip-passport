import { useEffect, useState } from 'react'
import { db } from '../db/schema'
import { photoPalette } from '../ml/stampPalette'

type RGB = [number, number, number]

const hexToRgb = (hex: string): RGB => {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}
const lum = ([r, g, b]: RGB) => 0.2126 * r + 0.7152 * g + 0.0722 * b

/**
 * Turns a photo into a flat screen-print poster: a few bands of flat color by brightness.
 *  1. shrink to `small` px wide (drops detail, like a print block)
 *  2. stretch the contrast, then split brightness into one band per palette color
 *  3. smooth the band map (majority of neighbours) so shapes get clean edges
 *  4. scale up 6x with a blur and snap every pixel back to the palette: crisp, rounded shapes
 */
export async function posterize(photo: Blob, palette: string[], small = 120): Promise<Blob> {
  const bmp = await createImageBitmap(photo)
  const w = small
  const h = Math.max(1, Math.round((bmp.height / bmp.width) * small))
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.filter = 'blur(0.8px)' // soften photo noise so bands become shapes, not speckles
  ctx.drawImage(bmp, 0, 0, w, h)
  ctx.filter = 'none'
  bmp.close()
  const src = ctx.getImageData(0, 0, w, h)

  // Colors: from your k-means if it returns some, else the given palette. Dark → light.
  const picked = photoPalette(src.data, w, h, palette.length) ?? palette
  const cols = picked.map(hexToRgb).sort((a, b) => lum(a) - lum(b))
  const n = cols.length

  // Brightness, contrast-stretched between the 4th and 96th percentile.
  const L = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) L[i] = lum([src.data[i * 4], src.data[i * 4 + 1], src.data[i * 4 + 2]])
  const sorted = Float32Array.from(L).sort()
  const lo = sorted[Math.floor(sorted.length * 0.04)]
  const hi = sorted[Math.floor(sorted.length * 0.96)]
  let band = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const t = Math.min(1, Math.max(0, (L[i] - lo) / Math.max(1, hi - lo)))
    band[i] = Math.min(n - 1, Math.floor(t * n))
  }

  // Majority filter (3x3), twice: removes specks and rounds the shapes.
  const R = 1
  for (let pass = 0; pass < 2; pass++) {
    const out = new Uint8Array(w * h)
    const count = new Uint16Array(n)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        count.fill(0)
        for (let dy = -R; dy <= R; dy++)
          for (let dx = -R; dx <= R; dx++) {
            const xx = Math.min(w - 1, Math.max(0, x + dx))
            const yy = Math.min(h - 1, Math.max(0, y + dy))
            count[band[yy * w + xx]]++
          }
        let best = band[y * w + x]
        for (let k = 0; k < n; k++) if (count[k] > count[best]) best = k
        out[y * w + x] = best
      }
    band = out
  }

  for (let i = 0; i < w * h; i++) {
    const [r, g, b] = cols[band[i]]
    src.data[i * 4] = r
    src.data[i * 4 + 1] = g
    src.data[i * 4 + 2] = b
    src.data[i * 4 + 3] = 255
  }
  ctx.putImageData(src, 0, 0)

  // Scale up smoothly, then snap back to the palette for crisp rounded edges.
  const S = 6
  const big = document.createElement('canvas')
  big.width = w * S
  big.height = h * S
  const bctx = big.getContext('2d', { willReadFrequently: true })!
  bctx.imageSmoothingEnabled = true
  bctx.imageSmoothingQuality = 'high'
  bctx.filter = `blur(${S * 0.45}px)` // melt the pixel steps; snapping below makes the edges crisp again
  bctx.drawImage(c, 0, 0, big.width, big.height)
  bctx.filter = 'none'
  const px = bctx.getImageData(0, 0, big.width, big.height)
  const d = px.data
  for (let i = 0; i < d.length; i += 4) {
    let best = 0
    let bestD = Infinity
    for (let k = 0; k < n; k++) {
      const dr = d[i] - cols[k][0]
      const dg = d[i + 1] - cols[k][1]
      const db_ = d[i + 2] - cols[k][2]
      const dist = dr * dr + dg * dg + db_ * db_
      if (dist < bestD) {
        bestD = dist
        best = k
      }
    }
    d[i] = cols[best][0]
    d[i + 1] = cols[best][1]
    d[i + 2] = cols[best][2]
  }
  bctx.putImageData(px, 0, 0)
  const blob = await new Promise<Blob>((res, rej) => big.toBlob((b) => (b ? res(b) : rej(new Error('poster failed'))), 'image/png'))
  c.width = c.height = big.width = big.height = 0
  return blob
}

// Posters are made on the phone when shown and kept for the session (a few ms each).
const cache = new Map<string, Promise<string | undefined>>()

/** Object URL of the poster version of a stored photo. */
export function usePosterUrl(photoId: string | undefined, palette: string[], size: 'thumb' | 'full', small = 120) {
  const key = photoId ? `${photoId}|${size}|${small}|${palette.join(',')}` : ''
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    let live = true
    if (!key || !photoId) {
      setUrl(undefined)
      return
    }
    if (!cache.has(key)) {
      cache.set(
        key,
        db.photos.get(photoId).then(async (p) => {
          if (!p) return undefined
          return URL.createObjectURL(await posterize(size === 'thumb' ? p.thumb : p.blob, palette, small))
        }).catch(() => undefined),
      )
    }
    cache.get(key)!.then((u) => live && setUrl(u))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  // A deleted (archived) photo has no poster.
  return url
}

const mix = (a: string, b: string, t: number) => {
  const A = hexToRgb(a)
  const B = hexToRgb(b)
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
const PAPER = '#f6f0e4'
const INK = '#1f2f4f'

/** Trip stamp: deep shadow, the country color, its accent, paper highlights. */
export const tripPosterPalette = (page: string, corner: string) => [mix(page, INK, 0.55), page, corner, PAPER]

/** Food sticker: all tints of the one country color, so each page reads as a set. */
export const stickerPosterPalette = (color: string) => [mix(color, '#000000', 0.45), color, mix(color, PAPER, 0.55), PAPER]
