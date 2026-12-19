type Rating = 1 | 2 | 3 | 4 | 5

export function StarRating({ value, onChange }: { value?: Rating; onChange: (v: Rating | undefined) => void }) {
  return (
    <div className="stars" role="radiogroup" aria-label="Rating">
      {([1, 2, 3, 4, 5] as const).map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          className={value && n <= value ? 'on' : ''}
          // Tapping the current rating again clears it.
          onClick={() => onChange(value === n ? undefined : n)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" />
          </svg>
        </button>
      ))}
    </div>
  )
}

export function StarsReadOnly({ value }: { value?: number }) {
  if (!value) return null
  return (
    <span className="stars-ro" aria-label={`${value} out of 5`}>
      {'★'.repeat(value)}
      <span className="muted">{'★'.repeat(5 - value)}</span>
    </span>
  )
}
