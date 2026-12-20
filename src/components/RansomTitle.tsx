/** Cut-out letters, each in a different paper and typeface, like a ransom note. */
const STYLES = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6']

export function RansomTitle({ text }: { text: string }) {
  let i = 0
  return (
    <h1 className="ransom" aria-label={text}>
      {[...text].map((ch, idx) =>
        ch === ' ' ? (
          <span key={idx} className="ransom-gap" aria-hidden="true" />
        ) : (
          <span key={idx} className={`ransom-l ${STYLES[i++ % STYLES.length]}`} aria-hidden="true">
            {ch}
          </span>
        ),
      )}
    </h1>
  )
}
