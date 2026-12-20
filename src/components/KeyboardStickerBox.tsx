import { useRef, useState } from 'react'

/**
 * A box you can drop an iPhone keyboard sticker into (the sticker tab next to the emoji),
 * or paste a copied sticker or image. Safari puts the sticker in as an image; we pick it up
 * and hand it on as a file, so it is saved like a photo with its see-through edges.
 */
export function KeyboardStickerBox({ onSticker }: { onSticker: (f: File) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<'idle' | 'got' | 'failed'>('idle')

  const take = async (blob: Blob | null | undefined) => {
    if (!blob || !blob.type.startsWith('image/')) {
      setStatus('failed')
      return
    }
    const ext = blob.type.split('/')[1] || 'png'
    onSticker(new File([blob], `sticker.${ext}`, { type: blob.type }))
    setStatus('got')
  }

  const fromImages = async () => {
    const box = ref.current
    if (!box) return
    const img = box.querySelector('img')
    if (!img) return
    // A sticker may come as <picture> with several formats; use the one Safari picked.
    const src = img.currentSrc || img.src
    box.innerHTML = ''
    try {
      await take(await (await fetch(src)).blob())
    } catch {
      setStatus('failed')
    }
  }

  return (
    <div className="field">
      <span id="kbd-sticker-label">Or a sticker from your keyboard</span>
      <div
        ref={ref}
        className="kbd-sticker-box"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-labelledby="kbd-sticker-label"
        aria-describedby="kbd-sticker-hint"
        onPaste={(e) => {
          const file = [...e.clipboardData.files].find((f) => f.type.startsWith('image/'))
          if (file) {
            e.preventDefault()
            take(file)
          }
        }}
        onInput={() => {
          fromImages()
          // Typed letters aren't stickers: keep the box empty.
          const box = ref.current
          if (box && !box.querySelector('img') && box.textContent) box.textContent = ''
        }}
      />
      <p id="kbd-sticker-hint" className="muted small" aria-live="polite">
        {status === 'got'
          ? 'Got your sticker.'
          : status === 'failed'
            ? "That didn't come through as a picture. Try the sticker again, or save it to Photos and pick it from Library."
            : 'Tap here, switch to the emoji keyboard, and tap a sticker.'}
      </p>
    </div>
  )
}
