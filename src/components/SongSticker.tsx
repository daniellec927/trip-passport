import type { ThemeSong } from '../db/schema'
import { serviceName, serviceOf } from '../lib/songs'

function Equalizer() {
  return (
    <span className="eq" aria-hidden="true">
      <span /><span /><span /><span />
    </span>
  )
}

/**
 * A trip theme song as a sticker: Classic (pill), Lyrics (handwritten line) or Vinyl (record).
 * With a link it's a real link that opens Spotify or Apple Music; without one it's just a sticker.
 */
export function SongSticker({ song, color, accent, tilt = 0, preview }: { song: ThemeSong; color: string; accent: string; tilt?: number; preview?: boolean }) {
  const title = song.title || `${serviceName(serviceOf(song.link))} song`
  const label = `Theme song: ${title}${song.artist ? ` by ${song.artist}` : ''}${song.link && !preview ? `, opens in ${serviceName(serviceOf(song.link))}` : ''}`
  const body =
    song.style === 'vinyl' ? (
      <>
        <span className="vinyl-disc" aria-hidden="true">
          <span className="vinyl-label" style={{ background: color }}>
            <span className="vinyl-hole" />
          </span>
        </span>
        <span className="vinyl-caption">
          <strong>{title}</strong>
          {song.artist && <span>{song.artist}</span>}
        </span>
      </>
    ) : song.style === 'lyrics' ? (
      <>
        <span className="lyric-line">“{song.lyricLine?.trim() || title}”</span>
        <span className="lyric-credit">♪ {title}{song.artist ? ` · ${song.artist}` : ''}</span>
      </>
    ) : (
      <>
        <span className="classic-cover" style={{ background: color }} aria-hidden="true">
          <svg viewBox="0 0 48 48">
            <circle cx="34" cy="16" r="7" fill={accent} />
            <path d="M0 48 L0 34 L16 26 L30 34 L48 24 V48 Z" fill="rgba(0,0,0,0.25)" />
          </svg>
        </span>
        <span className="classic-text">
          <strong>{title}</strong>
          <span>{song.artist || 'trip theme'}{song.artist ? ' · trip theme' : ''}</span>
        </span>
        <Equalizer />
      </>
    )

  const cls = `song-sticker song-${song.style}`
  const style = { ['--tilt' as string]: `${tilt}deg`, ['--song' as string]: color }
  if (song.link && !preview) {
    return (
      <a className={cls} style={style} href={song.link} target="_blank" rel="noopener noreferrer" aria-label={label}>
        {body}
      </a>
    )
  }
  return (
    <div className={cls} style={style} role="img" aria-label={label}>
      {body}
    </div>
  )
}
