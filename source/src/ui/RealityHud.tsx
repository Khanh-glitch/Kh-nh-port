import { useReality } from '../reality/state'
import { TRACKS } from '../reality/tracks'

// Portfolio and track information is printed on the physical sheets.
// Keep only a non-visual announcement for assistive technology.
export function RealityHud() {
  const phase = useReality((s) => s.phase)
  const trackId = useReality((s) => s.track)
  const demo = useReality((s) => s.demo)
  if (phase === 'idle' || !trackId) return null
  const tr = TRACKS[trackId]
  if (!tr) return null
  const state = phase === 'ignite' ? 'Đang mở không gian âm nhạc.'
    : phase === 'retract' ? 'Đang thu hồi thực tại.'
    : phase === 'sweep' ? 'Đang chuyển cảnh.'
    : 'Đang phát.'
  return (
    <p className="sr-only" role="status" aria-live="polite">
      {tr.worldName}. {tr.title}. {tr.role}. {state}
      {demo ? ' Chế độ minh họa: âm thanh hiện tại không phải bản thu gốc.' : ''}
    </p>
  )
}
