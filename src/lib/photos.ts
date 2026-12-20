import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import { newId } from './ids'
import { resizeImage } from './images'

export const PHOTO_MAX_WIDTH = 1600
const THUMB_MAX_WIDTH = 400

/** Image types that can be see-through, like stickers saved from iPhone Photos. */
const mayHaveAlpha = (f: Blob) => /image\/(png|webp|gif|heic|heif)/.test(f.type)

/**
 * Shrinks the picked file and stores a full copy plus a thumbnail. Returns the photo id.
 * keepAlpha keeps see-through backgrounds (saved as PNG, a bit smaller so it stays light).
 */
export async function savePhoto(file: Blob, opts: { keepAlpha?: boolean } = {}): Promise<string> {
  const png = !!opts.keepAlpha && mayHaveAlpha(file)
  const type = png ? 'image/png' : 'image/jpeg'
  const full = await resizeImage(file, png ? 1000 : PHOTO_MAX_WIDTH, 0.82, type)
  const thumb = await resizeImage(full.blob, THUMB_MAX_WIDTH, 0.75, type)
  const id = newId()
  await db.photos.add({
    id,
    blob: full.blob,
    thumb: thumb.blob,
    width: full.width,
    height: full.height,
    createdAt: Date.now(),
  })
  return id
}

/** Object URL for a stored photo. Live: it clears if the photo is deleted and returns if re-imported. */
export function usePhotoUrl(id: string | undefined, size: 'thumb' | 'full' = 'thumb'): string | undefined {
  const blob = useLiveQuery(async () => {
    if (!id) return undefined
    const p = await db.photos.get(id)
    return p ? (size === 'thumb' ? p.thumb : p.blob) : undefined
  }, [id, size])
  return useBlobUrl(blob)
}

export function useBlobUrl(blob: Blob | undefined): string | undefined {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) {
      setUrl(undefined)
      return
    }
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}
