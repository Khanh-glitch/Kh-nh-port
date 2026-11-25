import { create } from 'zustand'
import type { PanelId } from './content'

export interface HoverInfo {
  label: string
  hint?: string
  hasPanel: boolean
  point?: [number, number, number]
}

interface State {
  phase: 'intro' | 'playing'
  loading: number
  ready: boolean
  locked: boolean
  freeMouse: boolean
  paused: boolean
  panel: PanelId | null
  liveApp: number | null
  hover: HoverInfo | null
  muted: boolean
  touch: boolean
  toast: string | null
  quality: 'high' | 'low' | 'performance'
  setLoading: (v: number) => void
  setReady: () => void
  setPhase: (p: 'intro' | 'playing') => void
  setLocked: (v: boolean) => void
  setFree: (v: boolean) => void
  setPaused: (v: boolean) => void
  openPanel: (p: PanelId | null) => void
  setLiveApp: (i: number | null) => void
  setHover: (h: HoverInfo | null) => void
  setMuted: (m: boolean) => void
  setToast: (t: string | null) => void
  setQuality: (q: 'high' | 'low' | 'performance') => void
}

export const useStore = create<State>((set) => ({
  phase: 'intro',
  loading: 0,
  ready: false,
  locked: false,
  freeMouse: false,
  paused: false,
  panel: null,
  liveApp: null,
  hover: null,
  muted: false,
  touch: typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches,
  toast: null,
  // Explicit CI-only high-fidelity HEX route; normal visitor defaults
  // remain unchanged and can still select high through the portfolio UI.
  quality: typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('hexForceHigh') === '1'
    ? 'high' : 'low',
  setLoading: (loading) => set({ loading }),
  setReady: () => set({ ready: true, loading: 1 }),
  setPhase: (phase) => set({ phase }),
  setLocked: (locked) => set({ locked }),
  setFree: (freeMouse) => set({ freeMouse }),
  setPaused: (paused) => set({ paused }),
  openPanel: (panel) => set({ panel }),
  setLiveApp: (liveApp) => set({ liveApp }),
  setHover: (hover) => set({ hover }),
  setMuted: (muted) => set({ muted }),
  setToast: (toast) => set({ toast }),
  setQuality: (quality) => set({ quality }),
}))

let toastTimer: number | undefined
export function toast(msg: string, ms = 2600) {
  useStore.getState().setToast(msg)
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => useStore.getState().setToast(null), ms)
}
