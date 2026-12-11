// Owner-selected public Drive masters from Portfolio / SOCIAL MEDIA.
// Kept in theatre order. A local review may bind exactly these IDs to checked
// native MP4 ranges; the distributed site never contains the masters or local URLs.
export const EDITING_TRAILERS = [
  { project: 'heroes-assemble', screenTitle: 'HEROES ASSEMBLE', title: 'Cinematic Game Trailer (Final)', driveId: '1UkDh5z0odHn56SxOVeIFSeN4emRhJ8Vx', poster: 'editing-heroes-cover.webp', codec: undefined },
  { project: 'scammaze', screenTitle: 'SCAMMAZE', title: 'Cinematic Gameplay Trailer', driveId: '1DwwedjkDo5SOYvS_CAh1V-DJAe8lssAX', poster: 'editing-scammaze-cover.webp', codec: 'hvc1.1.6.L120.B0' },
] as const

export type EditingTrailer = typeof EDITING_TRAILERS[number]
export const driveFilmUrl = (id: string, mode: 'view' | 'preview' = 'view') => 'https://drive.google.com/file/d/' + id + '/' + mode

// This static table is empty in public builds. Review launcher replaces the
// value on loopback only, from a byte-for-byte allowlist of admitted masters.
const REVIEW_FILM_SOURCES = {} as Readonly<Partial<Record<EditingTrailer['driveId'], string>>>
export const nativeEditingFilm = (id: EditingTrailer['driveId']): string | undefined => REVIEW_FILM_SOURCES[id]

// Preserve the archived README bytes while sending its superseded trailer
// links to the owner's selected final master at presentation time.
export const currentTrailerReference = (url: string): string => url.replace(
  /^https:\/\/drive\.google\.com\/file\/d\/1acxcQeQ_L-zYm1XWfazCddU6jsF8AefG(?=\/(?:view|preview)(?:[?#]|$))/,
  'https://drive.google.com/file/d/' + EDITING_TRAILERS[0].driveId,
)
