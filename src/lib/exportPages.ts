/**
 * Turns scrapbook day pages into pictures and a PDF, on the phone (no upload).
 * The libraries load only when you export, so the app stays quick to open.
 */

const PAPER = {
  backgroundColor: '#f3ead8',
  backgroundImage: 'linear-gradient(#e4d8c1 1px, transparent 1px), linear-gradient(90deg, #e4d8c1 1px, transparent 1px)',
  backgroundSize: '18px 18px',
  padding: '18px 16px 24px',
  margin: '0',
}

/** Buttons and other app controls that don't belong in the saved picture. */
const SKIP = ['arrange-bar', 'day-turn', 'arrange-tools', 'free-grip']

/** Waits until every picture on the page has loaded (photos, posters, stamps). */
export async function settle(el: HTMLElement) {
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    const imgs = [...el.querySelectorAll('img')]
    if (imgs.every((img) => img.complete && img.naturalWidth > 0)) break
    await new Promise((r) => setTimeout(r, 100))
  }
  await document.fonts.ready
}

export type PageShot = { blob: Blob; width: number; height: number }

/** One day page as a picture, at 2x for sharp text. */
export async function capturePage(el: HTMLElement, type: 'png' | 'jpeg'): Promise<PageShot> {
  const { domToPng, domToJpeg } = await import('modern-screenshot')
  await settle(el)
  const scale = 2
  // Stop just below the lowest item, so there's no empty paper at the bottom.
  const top = el.getBoundingClientRect().top
  const lowest = Math.max(0, ...[...el.querySelectorAll('.free-item, .day-page-head')].map((n) => n.getBoundingClientRect().bottom - top))
  const width = el.offsetWidth + 32
  const height = Math.ceil(lowest) + 24 + 42
  const opts = {
    scale,
    style: { ...PAPER, boxSizing: 'border-box', width: `${width}px`, height: `${height}px`, overflow: 'hidden' },
    width,
    height,
    filter: (node: Node) => !(node instanceof Element && SKIP.some((c) => node.classList.contains(c))),
  }
  const url = type === 'png' ? await domToPng(el, opts) : await domToJpeg(el, { ...opts, quality: 0.9 })
  const blob = await (await fetch(url)).blob()
  return { blob, width: opts.width * scale, height: opts.height * scale }
}

/** A PDF with one page per day, each page sized to fit its day exactly. */
export async function pagesToPdf(shots: PageShot[]): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  // Page width 148 mm (A5 wide); height follows each page's shape.
  const W = 148
  let pdf: InstanceType<typeof jsPDF> | undefined
  for (const s of shots) {
    const H = (W * s.height) / s.width
    const data = new Uint8Array(await s.blob.arrayBuffer())
    if (!pdf) pdf = new jsPDF({ unit: 'mm', format: [W, H], orientation: H >= W ? 'portrait' : 'landscape' })
    else pdf.addPage([W, H], H >= W ? 'portrait' : 'landscape')
    pdf.addImage(data, 'JPEG', 0, 0, W, H, undefined, 'FAST')
  }
  return pdf!.output('blob')
}

export type ShareResult = { kind: 'shared' } | { kind: 'cancelled' } | { kind: 'unavailable'; reason: string }

/**
 * Hands files to the share sheet (Save Image / Save to Files). If the phone can't share
 * them, says why, so the sheet can show the pages to save by hand instead.
 */
export async function shareFiles(files: File[]): Promise<ShareResult> {
  if (!navigator.share || !navigator.canShare) return { kind: 'unavailable', reason: 'no-share' }
  if (!navigator.canShare({ files })) return { kind: 'unavailable', reason: 'cant-share-files' }
  try {
    await navigator.share({ files })
    return { kind: 'shared' }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return { kind: 'cancelled' }
    return { kind: 'unavailable', reason: e instanceof Error ? e.name : 'error' }
  }
}

/** Desktop browsers: a normal download. (On an iPhone home-screen app this does nothing.) */
export function downloadFile(f: File) {
  const url = URL.createObjectURL(f)
  const a = document.createElement('a')
  a.href = url
  a.download = f.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
