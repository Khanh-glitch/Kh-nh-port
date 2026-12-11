import { useEffect } from 'react'
import { useStore } from '../store'
import { closeLiveApp } from '../scene/Player'
import { APPS } from '../scene/Products'

// The phone owns its visible controls. This component handles Escape only
// when the outer document owns focus, plus an accessible status announcement.
export function LiveApp() {
  const index = useStore(s => s.liveApp)
  const app = index == null ? null : APPS[index] ?? null
  useEffect(() => {
    if (!app) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      e.preventDefault()
      closeLiveApp()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [app])
  return app ? <span role="status" style={{position:'absolute',width:1,height:1,overflow:'hidden',clipPath:'inset(50%)'}}>{app.name} · Preview đã chọn. Đi xa để tiếp tục vòng quay.</span> : null
}
