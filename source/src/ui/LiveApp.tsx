import { useEffect, type CSSProperties } from 'react'
import { useStore } from '../store'
import { requestLock } from '../scene/Player'
import { APPS } from '../scene/Products'

/**
 * Live runner for the Product Lab phones. When a phone carries a `live` URL,
 * tapping it mounts the real, publicly reachable build of that app in a
 * full-viewport frame — the app itself, not a screenshot or a mock.
 *
 * Keys pressed while the frame has focus belong to the app (a game inside the
 * frame must receive its own input), so the chrome bar keeps a visible ĐÓNG
 * button; the parent window only sees Escape when the frame does not.
 */
const chrome: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 12,
  padding: '10px 14px',
  background: 'rgba(4,7,13,.94)',
  borderBottom: '1px solid rgba(143,227,255,.18)',
}
const pill = (bg: string, fg: string, border = 'transparent'): CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  height: 30,
  padding: '0 12px',
  borderRadius: 999,
  border: `1px solid ${border}`,
  background: bg,
  color: fg,
  fontSize: 12,
  fontWeight: 800,
  letterSpacing: 0.6,
  textDecoration: 'none',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
})

export function LiveApp() {
  const index = useStore((s) => s.liveApp)
  const app = index == null ? null : APPS[index] ?? null

  const close = (relock: boolean) => {
    useStore.getState().setLiveApp(null)
    if (relock) requestLock()
    else useStore.getState().setPaused(true)
  }

  useEffect(() => {
    if (!app?.live) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // The frame may hold focus (a running game owns its keys); when the
      // event reaches us it means the chrome is in control, so close here.
      e.stopPropagation()
      e.preventDefault()
      close(false)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app?.live])

  if (!app?.live) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${app.name} — chạy trực tiếp`}
      style={{ position: 'fixed', inset: 0, zIndex: 80, display: 'flex', flexDirection: 'column', background: '#04070d' }}
    >
      <div style={chrome}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span style={{ width: 9, height: 9, borderRadius: 999, background: '#5dffb0', boxShadow: '0 0 8px #5dffb0' }} />
          <span style={{ color: '#fff', fontWeight: 800, fontSize: 14, whiteSpace: 'nowrap' }}>{app.name}</span>
          <span
            style={{
              color: 'rgba(159,220,255,.75)',
              fontSize: 12,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {app.live}
          </span>
        </span>
        <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 8 }}>
          <a href={app.live} target="_blank" rel="noopener noreferrer" style={pill('rgba(93,255,176,.12)', '#5dffb0', 'rgba(93,255,176,.4)')}>
            MỞ Ở TAB MỚI ↗
          </a>
          <button type="button" onClick={() => close(true)} style={pill('rgba(255,255,255,.06)', '#e8f2f9', 'rgba(200,225,240,.35)')}>
            ĐÓNG ✕
          </button>
        </span>
      </div>
      <iframe
        title={app.name}
        src={app.live}
        style={{ flex: 1, width: '100%', border: 0, background: '#04070d' }}
        allow="fullscreen; autoplay; gamepad; pointer-lock; clipboard-read; clipboard-write"
      />
      <div
        style={{
          padding: '6px 14px',
          fontSize: 11,
          color: 'rgba(180,205,222,.55)',
          background: 'rgba(4,7,13,.94)',
          borderTop: '1px solid rgba(143,227,255,.12)',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        Bản chạy thật đang nhúng trực tiếp. Nếu khung trống (trang chủ có thể chặn nhúng), bấm MỞ Ở TAB MỚI.
      </div>
    </div>
  )
}
