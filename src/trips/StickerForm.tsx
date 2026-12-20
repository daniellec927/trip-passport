import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type PageSticker, type Trip } from '../db/schema'
import { Sheet } from '../components/ui/Sheet'
import { Button } from '../components/ui/Button'
import { ConfirmButton } from '../components/ConfirmButton'
import { newId } from '../lib/ids'
import { placementId, randomPlacement } from '../lib/layout'
import { PhotoPicker } from '../components/PhotoPicker'
import { savePhoto } from '../lib/photos'
import { TAPES } from '../components/PageStickers'
import { KeyboardStickerBox } from '../components/KeyboardStickerBox'

export type StickerKind = PageSticker['kind']
type Body = PageSticker extends infer T ? (T extends PageSticker ? Omit<T, 'id' | 'tripId' | 'date' | 'createdAt' | 'updatedAt'> : never) : never

const TITLES: Record<StickerKind, string> = { ticket: 'Ticket', cityStamp: 'City stamp', note: 'Note', food: 'Food sticker', photo: 'Photo sticker' }
type Mode = 'train' | 'flight' | 'bus' | 'admission'
const MODES: { m: Mode; label: string }[] = [
  { m: 'train', label: 'Train' },
  { m: 'bus', label: 'Bus' },
  { m: 'flight', label: 'Flight' },
  { m: 'admission', label: 'Admission' },
]

/** Add or edit one sticker on a day page. A new sticker lands in a random spot with a small tilt. */
export function StickerForm({ trip, date, kind, sticker, onClose }: {
  trip: Trip
  date: string
  kind: StickerKind
  sticker?: PageSticker
  onClose: () => void
}) {
  const s = sticker as Partial<Record<string, string>> | undefined
  const [mode, setMode] = useState<Mode>(sticker?.kind === 'ticket' ? sticker.mode : 'train')
  const [from, setFrom] = useState(s?.from ?? '')
  const [to, setTo] = useState(s?.to ?? trip.cities?.[0]?.city ?? '')
  const [ticketDate, setTicketDate] = useState(s?.ticketDate ?? date)
  const [time, setTime] = useState(s?.time ?? '')
  const [seat, setSeat] = useState(s?.seat ?? '')
  const [cityIdx, setCityIdx] = useState(() => Math.max(0, (trip.cities ?? []).findIndex((c) => c.city === s?.city)))
  const [text, setText] = useState(s?.text ?? '')
  const [stampId, setStampId] = useState(s?.stampId ?? '')
  const [file, setFile] = useState<File>()
  // 'auto', 'none', or one of the TAPES colors
  const [tape, setTape] = useState<string>(sticker?.kind === 'photo' ? (!sticker.tape ? 'none' : sticker.tapeColor ?? 'auto') : 'auto')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const stamps = useLiveQuery(() => (kind === 'food' ? db.foodStamps.where('tripId').equals(trip.id).sortBy('date') : []), [trip.id, kind])

  const save = async () => {
    let body: Body
    if (kind === 'ticket') {
      if (mode === 'admission' ? !to.trim() : !from.trim() || !to.trim())
        return setError(mode === 'admission' ? 'Add the place.' : 'Add where the ticket is from and to.')
      body = { kind, mode, from: mode === 'admission' ? '' : from.trim(), to: to.trim(), ticketDate: ticketDate || undefined, time: time || undefined, seat: seat.trim() || undefined }
    } else if (kind === 'cityStamp') {
      const c = trip.cities?.[cityIdx]
      if (!c) return setError('This trip has no cities yet.')
      body = { kind, city: c.city, country: c.country }
    } else if (kind === 'note') {
      if (!text.trim()) return setError('Write something on the note.')
      body = { kind, text: text.trim() }
    } else if (kind === 'food') {
      if (!stampId) return setError('Pick one of your food stamps.')
      body = { kind, stampId }
    } else {
      const old = sticker?.kind === 'photo' ? sticker.photoId : undefined
      if (!file && !old) return setError('Pick a photo or a saved sticker.')
      if (saving) return
      setSaving(true)
      const photoId = file ? await savePhoto(file, { keepAlpha: true }) : old!
      if (file && old) await db.photos.delete(old)
      body = { kind, photoId, tape: tape !== 'none', tapeColor: tape === 'auto' || tape === 'none' ? undefined : tape }
    }
    const now = Date.now()
    if (sticker) {
      await db.stickers.put({ ...sticker, ...body, updatedAt: now } as PageSticker)
    } else {
      const id = newId()
      const existing = await db.placements.where('[tripId+date]').equals([trip.id, date]).toArray()
      await db.transaction('rw', [db.stickers, db.placements], async () => {
        await db.stickers.add({ ...body, id, tripId: trip.id, date, createdAt: now, updatedAt: now } as PageSticker)
        await db.placements.put(randomPlacement(trip.id, date, `sticker:${id}`, existing))
      })
    }
    onClose()
  }

  const remove = async () => {
    if (!sticker) return
    await db.transaction('rw', [db.stickers, db.placements, db.photos], async () => {
      if (sticker.kind === 'photo') await db.photos.delete(sticker.photoId)
      await db.stickers.delete(sticker.id)
      await db.placements.delete(placementId(sticker.tripId, sticker.date, `sticker:${sticker.id}`))
    })
    onClose()
  }

  return (
    <Sheet
      title={sticker ? `Edit ${TITLES[kind].toLowerCase()}` : `New ${TITLES[kind].toLowerCase()}`}
      onClose={onClose}
      footer={<Button className="wide" onClick={save} disabled={saving}>{saving ? 'Saving…' : sticker ? 'Save' : 'Add to page'}</Button>}
    >
      <form className="form" onSubmit={(e) => { e.preventDefault(); save() }}>
        {kind === 'ticket' && (
          <>
            <div className="field" role="group" aria-label="Ticket type">
              <span>Type</span>
              <div className="chips">
                {MODES.map(({ m, label }) => (
                  <button
                    key={m}
                    type="button"
                    className="chip big"
                    aria-pressed={mode === m}
                    onClick={() => {
                      // The trip's city is a good "to", but not a good place name for an admission ticket.
                      if (m === 'admission' && to === (trip.cities?.[0]?.city ?? '')) setTo('')
                      setMode(m)
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {mode === 'admission' ? (
              <label className="field"><span>Place</span><input value={to} onChange={(e) => setTo(e.target.value)} placeholder="Gyeongbokgung Palace" /></label>
            ) : (
              <div className="row-2">
                <label className="field"><span>From</span><input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="Seoul" /></label>
                <label className="field"><span>To</span><input value={to} onChange={(e) => setTo(e.target.value)} placeholder="Busan" /></label>
              </div>
            )}
            <div className="row-2">
              <label className="field"><span>Date</span><input type="date" value={ticketDate} onChange={(e) => setTicketDate(e.target.value)} /></label>
              <label className="field"><span>Time</span><input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
            </div>
            <label className="field">
              <span>{mode === 'admission' ? 'Details' : 'Seat'}</span>
              <input value={seat} onChange={(e) => setSeat(e.target.value)} placeholder={mode === 'admission' ? 'Adult · ₩3,000' : mode === 'flight' ? '32A' : mode === 'bus' ? '14' : 'Car 4 · 12A'} />
            </label>
          </>
        )}

        {kind === 'cityStamp' && (
          <div className="field" role="group" aria-label="City">
            <span>City</span>
            <div className="chips">
              {(trip.cities ?? []).map((c, i) => (
                <button key={`${c.city}|${c.country}`} type="button" className="chip big" aria-pressed={cityIdx === i} onClick={() => setCityIdx(i)}>
                  {c.city}
                </button>
              ))}
            </div>
          </div>
        )}

        {kind === 'note' && (
          <label className="field">
            <span>Note</span>
            <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Got lost in the alleys and loved it" />
          </label>
        )}

        {kind === 'food' && (
          <div className="field" role="group" aria-label="Food stamp">
            <span>Which food stamp?</span>
            {stamps?.length ? (
              <div className="chips">
                {stamps.map((st) => (
                  <button key={st.id} type="button" className="chip big" aria-pressed={stampId === st.id} onClick={() => setStampId(st.id)}>
                    {st.dish}
                  </button>
                ))}
              </div>
            ) : (
              <p className="muted small">This trip has no food stamps yet. Add one with + first.</p>
            )}
          </div>
        )}

        {kind === 'photo' && (
          <>
            <PhotoPicker
              file={file}
              existingId={sticker?.kind === 'photo' ? sticker.photoId : undefined}
              onPick={setFile}
              onClear={() => setFile(undefined)}
            />
            <p className="muted small">A scanned ticket, a map, or a sticker you saved on your iPhone. It keeps its own shape and see-through edges.</p>
            <KeyboardStickerBox onSticker={setFile} />
            <div className="field" role="group" aria-label="Tape">
              <span>Tape</span>
              <div className="tape-swatches">
                <button type="button" className="tape-swatch auto" aria-pressed={tape === 'auto'} onClick={() => setTape('auto')}>Auto</button>
                {TAPES.map((t) => (
                  <button key={t.c} type="button" className="tape-swatch" aria-pressed={tape === t.c} aria-label={t.name} onClick={() => setTape(t.c)}>
                    <span style={{ background: t.c }} />
                  </button>
                ))}
                <button type="button" className="tape-swatch none" aria-pressed={tape === 'none'} onClick={() => setTape('none')}>No tape</button>
              </div>
            </div>
          </>
        )}

        {error && <p className="error" role="alert">{error}</p>}

        {sticker && (
          <div className="danger-zone">
            <ConfirmButton label="Remove sticker" confirmLabel="Tap again to remove" onConfirm={remove} />
          </div>
        )}
      </form>
    </Sheet>
  )
}
