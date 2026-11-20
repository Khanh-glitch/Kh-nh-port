import { useEffect, type CSSProperties } from 'react'
import { useStore } from '../store'
import { requestLock } from '../scene/Player'
import { APPS } from '../scene/Products'

/**
 * Chrome for a phone that is running its app: the app itself lives ON the
 * phone screen in the 3D scene (see Products.tsx — drei <Html transform>),
 * not in a full-screen overlay. This bar only names what is running and
 * provides the two exits that are always reachable. Keys pressed while an
 * app has focus (a game owns its keys), so ĐÓNG is a button; Escape is
 * handled here as a capture-phase convenience when the canvas owns focus.
 */
const wrap: CSSProperties = { position: 'fixed', inset: 0, zIndex: 80, pointerEvents: 'none', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }
const chrome: CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', background: 'rgba(4,7,13,.78)', backdropFilter: 'blur(6px)', borderBottom: '1px solid rgba(143,227,255,.16)', pointerEvents: 'auto' }
const pill = (bg: string, fg: string, border = 'transparent'): CSSProperties => ({
  display: 'inline-flex', alignItems: 'center', gap: 8, height: 30, padding: '0 12px', borderRadius: 999,
  border: `1px solid ${border}`, background: bg, color: fg, fontSize: 12, fontWeight: 800,
  letterSpacing: 0.6, textDecoration: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
})

export function LiveApp() {
  const index = useStore((s) => s.liveApp)
  const app = index == null ? null : APPS[index] ?? null

  const close = () => {
    useStore.getState().setLiveApp(null)
    requestLock()
  }

  useEffect(() => {
    if (!app) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      e.preventDefault()
      close()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app])

  if (!app) return null

  return (
    <div style={wrap} aria-label={`${app.name} — đang chạy trên màn hình phone`}>
      <div style={chrome}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span style={{ width: 9, height: 9, borderRadius: 999, background: '#5dffb0', boxShadow: '0 0 8px #5dffb0' }} />
          <span style={{ color: '#fff', fontWeight: 800, fontSize: 13, whiteSpace: 'nowrap' }}>{app.name}</span>
          <span style={{ color: 'rgba(159,220,255,.7)', fontSize: 11, whiteSpace: 'nowrap' }}>· đang chạy trên máy</span>
        </span>
        <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 8 }}>
          {app.live.kind === 'url' && (
            <a href={app.live.url} target="_blank" rel="noopener noreferrer" style={pill('rgba(93,255,176,.12)', '#5dffb0', 'rgba(93,255,176,.4)')}>
              MỞ Ở TAB MỚI ↗
            </a>
          )}
          <button type="button" onClick={close} style={pill('rgba(255,255,255,.08)', '#e8f2f9', 'rgba(200,225,240,.35)')}>
            ĐÓNG ✕
          </button>
        </span>
      </div>
      <div style={{ padding: '6px 12px 10px', display: 'flex', justifyContent: 'center' }}>
        <div style={{ pointerEvents: 'none', background: 'rgba(4,7,13,.62)', border: '1px solid rgba(143,227,255,.14)', color: 'rgba(200,225,240,.78)', fontSize: 11, padding: '5px 12px', borderRadius: 999 }}>
          Ứng dụng đang chạy trong mặt phone · tương tác trực tiếp với màn hình · Esc để thoát
        </div>
      </div>
    </div>
  )
}
