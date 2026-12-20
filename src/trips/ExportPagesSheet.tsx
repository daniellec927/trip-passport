import { useState, type RefObject } from 'react'
import type { Trip } from '../db/schema'
import { Sheet } from '../components/ui/Sheet'
import { Button } from '../components/ui/Button'
import { capturePage, pagesToPdf, shareFiles, type PageShot } from '../lib/exportPages'

type Choice = 'page' | 'pdf' | 'images'

const CHOICES: { c: Choice; title: string; hint: string }[] = [
  { c: 'page', title: 'This page as an image', hint: 'One picture of the day you are looking at.' },
  { c: 'pdf', title: 'Whole trip as a PDF', hint: 'One page per day, in order. Good for printing.' },
  { c: 'images', title: 'Whole trip as images', hint: 'One picture per day, ready for Photos.' },
]

/** Wait until the scrapbook shows this day and everything on it has its spot. */
async function waitForDay(pageRef: RefObject<HTMLElement | null>, day: string) {
  for (let i = 0; i < 100; i++) {
    const el = pageRef.current
    if (el?.dataset.day === day && el.querySelector('.free-page[data-ready="true"]')) return el
    await new Promise((r) => setTimeout(r, 60))
  }
  throw new Error('The page took too long to show.')
}

/**
 * Saves the arranged day pages as pictures or a PDF. Different from Archive:
 * this is a keepsake to look at or print, not a backup.
 */
export function ExportPagesSheet({ trip, days, day, dayLabel, goTo, pageRef, onClose }: {
  trip: Trip
  days: string[]
  day: string
  dayLabel: (d: string) => string
  goTo: (d: string) => void
  pageRef: RefObject<HTMLElement | null>
  onClose: () => void
}) {
  const [choice, setChoice] = useState<Choice>('pdf')
  const [progress, setProgress] = useState<string>()
  const [files, setFiles] = useState<File[]>()
  const [error, setError] = useState('')
  const slug = trip.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'trip'

  const run = async () => {
    setError('')
    setFiles(undefined)
    try {
      const targets = choice === 'page' ? [day] : days
      const shots: PageShot[] = []
      for (const [i, d] of targets.entries()) {
        setProgress(targets.length > 1 ? `Drawing page ${i + 1} of ${targets.length}…` : 'Drawing the page…')
        goTo(d)
        const el = await waitForDay(pageRef, d)
        shots.push(await capturePage(el, choice === 'pdf' ? 'jpeg' : 'png'))
      }
      goTo(day)
      if (choice === 'pdf') {
        setProgress('Making the PDF…')
        setFiles([new File([await pagesToPdf(shots)], `${slug}.pdf`, { type: 'application/pdf' })])
      } else {
        setFiles(shots.map((s, i) => new File([s.blob], `${slug}-${dayLabel(targets[i])}.png`, { type: 'image/png' })))
      }
      setProgress(undefined)
    } catch (e) {
      setProgress(undefined)
      goTo(day)
      setError(e instanceof Error ? e.message : 'Something went wrong while drawing the pages.')
    }
  }

  // Sharing needs a fresh tap on iPhone, so saving is its own button once the files are ready.
  const save = async () => {
    if (files && (await shareFiles(files))) onClose()
  }

  const size = files ? files.reduce((n, f) => n + f.size, 0) : 0
  return (
    <Sheet
      title="Export pages"
      onClose={onClose}
      footer={
        files ? (
          <Button className="wide" onClick={save}>
            {files.length > 1 ? `Save ${files.length} images` : choice === 'pdf' ? 'Save PDF' : 'Save image'}
          </Button>
        ) : (
          <Button className="wide" onClick={run} disabled={!!progress}>
            {progress ?? 'Make it'}
          </Button>
        )
      }
    >
      <div className="form">
        <div className="export-choices" role="radiogroup" aria-label="What to export">
          {CHOICES.map(({ c, title, hint }) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={choice === c}
              className="export-choice"
              disabled={!!progress}
              onClick={() => {
                setChoice(c)
                setFiles(undefined)
              }}
            >
              <strong>{title}</strong>
              <span>{hint}</span>
            </button>
          ))}
        </div>
        <p className="muted small">Pages are saved the way you arranged them. Everything happens on your phone.</p>
        {files && (
          <p className="ok-note" role="status">
            Ready: {files.length > 1 ? `${files.length} images` : files[0].name}, {(size / 1024 / 1024).toFixed(1)} MB.
          </p>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </Sheet>
  )
}
