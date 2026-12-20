import { useState } from 'react'
import type { SongStyle, ThemeSong, Trip } from '../db/schema'
import { updateTrip } from '../db/repo'
import { Sheet } from '../components/ui/Sheet'
import { Button } from '../components/ui/Button'
import { SongSticker } from '../components/SongSticker'
import { newId } from '../lib/ids'
import { MAX_SONGS, cleanLink, titleFromLink } from '../lib/songs'
import { fallbackColor, useCountryColors } from '../lib/countryColors'

type Draft = { id: string; title: string; artist: string; link: string; lyricLine: string; style: SongStyle }

const STYLES: { key: SongStyle; name: string; hint: string }[] = [
  { key: 'classic', name: 'Classic', hint: 'White pill with cover, title and artist' },
  { key: 'lyrics', name: 'Lyrics', hint: 'A handwritten lyric line' },
  { key: 'vinyl', name: 'Vinyl', hint: 'A little record' },
]

const toDraft = (s?: ThemeSong): Draft => ({
  id: s?.id ?? newId(),
  title: s?.title ?? '',
  artist: s?.artist ?? '',
  link: s?.link ?? '',
  lyricLine: s?.lyricLine ?? '',
  style: s?.style ?? 'classic',
})

const isEmpty = (d: Draft) => !d.title.trim() && !d.artist.trim() && !d.link.trim() && !d.lyricLine.trim()

/** Optional step after saving a trip: up to 3 theme songs, or "Skip for now". */
export function ThemeSongsSheet({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const existing = trip.themeSongs ?? []
  const [drafts, setDrafts] = useState<Draft[]>(existing.length ? existing.map(toDraft) : [toDraft()])
  const [error, setError] = useState('')
  const colors = useCountryColors()
  const country = trip.cities?.[0]?.country ?? ''
  const color = colors?.get(country) ?? fallbackColor(country)

  const set = (i: number, patch: Partial<Draft>) => setDrafts((ds) => ds.map((d, j) => (j === i ? { ...d, ...patch } : d)))

  const onLink = (i: number, value: string) => {
    const link = cleanLink(value)
    const d = drafts[i]
    // An Apple Music link names the song, so fill the title if it's empty.
    const guess = link && !d.title.trim() ? titleFromLink(link) : undefined
    set(i, { link: value, ...(guess ? { title: guess } : {}) })
  }

  const save = async () => {
    const songs: ThemeSong[] = []
    for (const [i, d] of drafts.entries()) {
      if (isEmpty(d)) continue
      const link = d.link.trim() ? cleanLink(d.link) : undefined
      if (d.link.trim() && !link) return setError(`Song ${i + 1}: that link doesn't look right. Paste the full https:// link.`)
      if (!d.title.trim() && !link) return setError(`Song ${i + 1}: add a song title or a link.`)
      songs.push({
        id: d.id,
        title: d.title.trim(),
        artist: d.artist.trim(),
        link,
        lyricLine: d.style === 'lyrics' ? d.lyricLine.trim() || undefined : undefined,
        style: d.style,
      })
    }
    await updateTrip(trip.id, { themeSongs: songs.slice(0, MAX_SONGS) })
    onClose()
  }

  return (
    <Sheet
      title="Theme songs"
      onClose={onClose}
      footer={
        <div className="btn-col tight-col">
          <Button className="wide" onClick={save}>Save songs</Button>
          <Button className="wide" variant="secondary" onClick={onClose}>Skip for now</Button>
        </div>
      }
    >
      <div className="form">
        <p className="muted tight">
          Optional. Up to {MAX_SONGS} songs for <strong>{trip.title}</strong>. Only the title, artist and link are saved, never the audio, so
          it all works offline. Tap a sticker on a day page to open the song.
        </p>

        {drafts.map((d, i) => {
          const link = cleanLink(d.link)
          return (
            <fieldset key={d.id} className="song-editor">
              <legend>Song {i + 1}</legend>
              <label className="field">
                <span>Song</span>
                <input value={d.title} onChange={(e) => set(i, { title: e.target.value })} placeholder="Song title" autoComplete="off" />
              </label>
              <label className="field">
                <span>Artist</span>
                <input value={d.artist} onChange={(e) => set(i, { artist: e.target.value })} placeholder="Artist" autoComplete="off" />
              </label>
              <label className="field">
                <span>Spotify or Apple Music link (optional)</span>
                <input
                  type="url"
                  inputMode="url"
                  value={d.link}
                  onChange={(e) => onLink(i, e.target.value)}
                  placeholder="https://open.spotify.com/track/…"
                  autoComplete="off"
                  autoCapitalize="off"
                />
              </label>

              <div className="field" role="radiogroup" aria-label={`Sticker style for song ${i + 1}`}>
                <span>Sticker style</span>
                <div className="style-picks">
                  {STYLES.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      role="radio"
                      aria-checked={d.style === s.key}
                      className="style-pick"
                      onClick={() => set(i, { style: s.key })}
                    >
                      <strong>{s.name}</strong>
                      <span className="muted">{s.hint}</span>
                    </button>
                  ))}
                </div>
              </div>

              {d.style === 'lyrics' && (
                <label className="field">
                  <span>Lyric line</span>
                  <input value={d.lyricLine} onChange={(e) => set(i, { lyricLine: e.target.value })} placeholder="A line you love from the song" />
                </label>
              )}

              {!isEmpty(d) && (
                <div className="song-preview" aria-label="Preview">
                  <SongSticker
                    preview
                    color={color.page}
                    accent={color.corner}
                    song={{ id: d.id, title: d.title.trim(), artist: d.artist.trim(), link, lyricLine: d.lyricLine, style: d.style }}
                  />
                </div>
              )}

              <button type="button" className="link-btn remove-song" onClick={() => setDrafts((ds) => (ds.length > 1 ? ds.filter((_, j) => j !== i) : [toDraft()]))}>
                Remove song
              </button>
            </fieldset>
          )
        })}

        {drafts.length < MAX_SONGS && (
          <button type="button" className="chip big" onClick={() => setDrafts((ds) => [...ds, toDraft()])}>
            + Add another song
          </button>
        )}

        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </Sheet>
  )
}
