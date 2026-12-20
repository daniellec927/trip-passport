/** Decode a picked photo. Falls back to <img> for formats createImageBitmap can't read. */
async function decode(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  try {
    // 'from-image' applies the EXIF rotation, so portrait photos stay upright.
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      return img
    } finally {
      URL.revokeObjectURL(url)
    }
  }
}

/** Resize to at most maxWidth px wide (never upscales), as JPEG (or PNG to keep transparency). */
export async function resizeImage(
  file: Blob,
  maxWidth: number,
  quality = 0.82,
  type: 'image/jpeg' | 'image/png' = 'image/jpeg',
): Promise<{ blob: Blob; width: number; height: number }> {
  const src = await decode(file)
  const srcW = 'naturalWidth' in src ? src.naturalWidth : src.width
  const srcH = 'naturalHeight' in src ? src.naturalHeight : src.height
  const scale = Math.min(1, maxWidth / srcW)
  const width = Math.round(srcW * scale)
  const height = Math.round(srcH * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(src, 0, 0, width, height)
  if ('close' in src) src.close()
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode image'))), type, quality),
  )
  // Free the canvas memory right away (iOS has a tight canvas budget).
  canvas.width = canvas.height = 0
  return { blob, width, height }
}
