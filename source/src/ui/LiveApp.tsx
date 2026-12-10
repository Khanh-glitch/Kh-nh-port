import { useEffect } from 'react'
import { useStore } from '../store'
import { resumeGame } from '../scene/Player'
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
      useStore.getState().setLiveApp(null)
      resumeGame()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [app])
  return app ? <p className="sr-only" role="status">{app.name} · Đang chạy trên màn hình phone. Đóng trên phone hoặc Esc.</p> : null
}
