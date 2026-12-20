import { useState } from 'react'

/** The + button. Tapping it shows two big choices right above the thumb. */
export function AddMenu({ onStamp, onEntry, extras }: {
  onStamp: () => void
  onEntry: () => void
  /** Smaller choices shown under the two big ones, like page stickers. */
  extras?: { label: string; onClick: () => void }[]
}) {
  const [open, setOpen] = useState(false)
  const pick = (fn: () => void) => () => {
    setOpen(false)
    fn()
  }
  return (
    <>
      {open && <div className="addmenu-backdrop" onClick={() => setOpen(false)} />}
      {open && (
        <div className="addmenu" role="menu">
          <button type="button" role="menuitem" className="addmenu-item" onClick={pick(onEntry)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <rect x="4" y="4" width="16" height="16" rx="1.5" />
              <path d="M4 15l4.5-4.5 4 4 2-2L20 18" strokeLinejoin="round" />
            </svg>
            Entry
          </button>
          <button type="button" role="menuitem" className="addmenu-item stamp-choice" onClick={pick(onStamp)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M5 4h14v16H5z" strokeDasharray="2 2" />
              <path d="M9 10c0-1.7 1.3-3 3-3s3 1.3 3 3M8 13h8" strokeLinecap="round" />
            </svg>
            Food stamp
          </button>
          {!!extras?.length && (
            <div className="addmenu-extras" role="group" aria-label="Stickers">
              <span className="addmenu-extras-label">Stickers</span>
              {extras.map((x) => (
                <button key={x.label} type="button" role="menuitem" className="addmenu-extra" onClick={pick(x.onClick)}>
                  {x.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <button
        type="button"
        className={`fab ${open ? 'open' : ''}`}
        aria-label={open ? 'Close add menu' : 'Add'}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
          <path d="M12 5v14M5 12h14" strokeLinecap="round" />
        </svg>
      </button>
    </>
  )
}
