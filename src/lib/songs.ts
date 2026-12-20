export const MAX_SONGS = 3

export type MusicService = 'spotify' | 'apple' | 'other'

/** Accepts only https links (so a pasted link can't run script). */
export function cleanLink(raw: string): string | undefined {
  const t = raw.trim()
  if (!t) return undefined
  try {
    const u = new URL(t)
    return u.protocol === 'https:' ? u.toString() : undefined
  } catch {
    return undefined
  }
}

export function serviceOf(link?: string): MusicService | undefined {
  if (!link) return undefined
  const host = new URL(link).hostname
  if (host.endsWith('spotify.com') || host === 'spotify.link') return 'spotify'
  if (host.endsWith('music.apple.com') || host.endsWith('itunes.apple.com')) return 'apple'
  return 'other'
}

export const serviceName = (s?: MusicService) => (s === 'spotify' ? 'Spotify' : s === 'apple' ? 'Apple Music' : 'link')

/**
 * Apple Music links carry the name in the path (…/album/<song-name>/123?i=456),
 * so a pasted link can fill the title without going online. Spotify links don't.
 */
export function titleFromLink(link: string): string | undefined {
  const u = new URL(link)
  if (!u.hostname.endsWith('music.apple.com')) return undefined
  const parts = u.pathname.split('/').filter(Boolean)
  const i = parts.findIndex((p) => p === 'album' || p === 'song')
  const slug = i >= 0 ? parts[i + 1] : undefined
  if (!slug || /^\d+$/.test(slug)) return undefined
  const words = decodeURIComponent(slug).replace(/-/g, ' ').trim()
  return words ? words.replace(/\b\p{L}/gu, (c) => c.toUpperCase()) : undefined
}
