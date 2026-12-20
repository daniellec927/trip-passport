import { PALETTE, type PaletteKey } from '../lib/countryColors'

/** Vintage color swatches. "Auto" (value undefined) means: pick an unused one for me. */
export function SwatchPicker({
  label,
  value,
  used,
  allowAuto,
  onChange,
}: {
  label: string
  value?: PaletteKey
  used?: Set<string>
  allowAuto?: boolean
  onChange: (k: PaletteKey | undefined) => void
}) {
  return (
    <div className="swatches" role="radiogroup" aria-label={label}>
      {allowAuto && (
        <button type="button" role="radio" aria-checked={value === undefined} className="swatch auto" onClick={() => onChange(undefined)}>
          <span className="swatch-dot" aria-hidden="true">A</span>
          <span className="swatch-name">Auto</span>
        </button>
      )}
      {PALETTE.map((p) => (
        <button
          key={p.key}
          type="button"
          role="radio"
          aria-checked={value === p.key}
          className="swatch"
          onClick={() => onChange(p.key)}
        >
          <span className="swatch-dot" style={{ background: p.page, borderColor: p.corner }} aria-hidden="true" />
          <span className="swatch-name">
            {p.name}
            {used?.has(p.key) && value !== p.key ? <span className="sr-only"> (in use)</span> : null}
          </span>
          {used?.has(p.key) && value !== p.key && <span className="swatch-used" aria-hidden="true" />}
        </button>
      ))}
    </div>
  )
}
