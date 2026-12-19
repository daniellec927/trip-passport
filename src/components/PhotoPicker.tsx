import { useRef } from 'react'
import { useBlobUrl, usePhotoUrl } from '../lib/photos'

/** Two big buttons: camera (opens straight to the camera) and photo library. */
export function PhotoPicker({
  file,
  existingId,
  onPick,
  onClear,
}: {
  file?: Blob
  existingId?: string
  onPick: (f: File) => void
  onClear: () => void
}) {
  const cameraRef = useRef<HTMLInputElement>(null)
  const libraryRef = useRef<HTMLInputElement>(null)
  const pickedUrl = useBlobUrl(file)
  const existingUrl = usePhotoUrl(file ? undefined : existingId, 'full')
  const preview = pickedUrl ?? existingUrl

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) onPick(f)
    e.target.value = ''
  }

  return (
    <div className="photo-picker">
      {preview ? (
        <div className="photo-preview">
          <img src={preview} alt="Chosen food photo" />
          <button type="button" className="chip" onClick={onClear}>
            Remove photo
          </button>
        </div>
      ) : (
        <div className="photo-buttons">
          <button type="button" className="photo-btn" onClick={() => cameraRef.current?.click()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M4 8h3l2-3h6l2 3h3v11H4z" strokeLinejoin="round" />
              <circle cx="12" cy="13" r="3.5" />
            </svg>
            Camera
          </button>
          <button type="button" className="photo-btn" onClick={() => libraryRef.current?.click()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <rect x="4" y="5" width="16" height="14" rx="2" />
              <path d="M4 16l5-5 4 4 2-2 5 5" strokeLinejoin="round" />
            </svg>
            Library
          </button>
        </div>
      )}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={onChange} />
      <input ref={libraryRef} type="file" accept="image/*" hidden onChange={onChange} />
    </div>
  )
}
