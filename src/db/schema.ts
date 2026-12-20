import Dexie, { type EntityTable } from 'dexie'

export type StickerShape = 'oval' | 'circle' | 'tag' | 'arch'

export interface TripCity {
  city: string
  country: string
}

export type SongStyle = 'classic' | 'lyrics' | 'vinyl'

/** A trip theme song. Only text is saved (never audio), so it all works offline. */
export interface ThemeSong {
  id: string
  title: string
  artist: string
  /** Spotify or Apple Music link; tapping the sticker opens it. */
  link?: string
  /** Typed by you, shown on the Lyrics sticker. */
  lyricLine?: string
  style: SongStyle
}

/** One trip per outing (Busan, Jeonju and Japan are separate trips). */
export interface Trip {
  id: string
  title: string
  people: string[]
  startDate: string // YYYY-MM-DD, local date
  endDate?: string
  cities: TripCity[] // in visiting order
  coverPhotoId?: string
  /** Drawing on the trip's stamp; unset = picked from the cities (src/lib/landmarks.ts). */
  landmark?: import('../lib/landmarks').LandmarkKey
  /** Up to 3, optional. */
  themeSongs?: ThemeSong[]
  archived: boolean
  /** Set when the trip was archived and its photos were removed from this phone. */
  photosRemovedAt?: number
  createdAt: number
  updatedAt: number
}

/** One journal page / day log. */
export interface LogEntry {
  id: string
  tripId: string
  date: string // drives the calendar
  time?: string
  country: string
  city: string
  placeName?: string
  title?: string // not used by the entry form yet
  note: string
  photoIds: string[]
  createdAt: number
  updatedAt: number
}

export interface FoodStamp {
  id: string
  tripId: string
  entryId?: string
  date: string
  country: string
  city: string
  dish: string
  localName?: string // e.g. 돼지국밥 or ラーメン
  restaurant?: string
  rating?: 1 | 2 | 3 | 4 | 5
  note?: string
  photoId?: string
  /** Sticker outline in the Passport booklet. Picked at random when the stamp is made. */
  stickerShape?: StickerShape
  /** Left empty for now: filled later by the k-means stamp-color code in src/ml. */
  stampColor?: string
  createdAt: number
  updatedAt: number
}

/** Photos live in their own table so lists stay fast. */
export interface Photo {
  id: string
  blob: Blob // resized on save, about 1600px
  thumb: Blob // about 400px, for grids
  width: number
  height: number
  createdAt: number
}

export interface Setting {
  key: string
  value: unknown
}

export const db = new Dexie('trip-passport') as Dexie & {
  trips: EntityTable<Trip, 'id'>
  entries: EntityTable<LogEntry, 'id'>
  foodStamps: EntityTable<FoodStamp, 'id'>
  photos: EntityTable<Photo, 'id'>
  settings: EntityTable<Setting, 'key'>
}

// Only indexed fields are listed. Booleans can't be indexed in IndexedDB,
// so `archived` is filtered in code instead.
db.version(1).stores({
  trips: 'id, startDate',
  entries: 'id, tripId, date, country, city, [country+city]',
  foodStamps: 'id, tripId, date, country, city, [country+city]',
  photos: 'id',
  settings: 'key',
})
