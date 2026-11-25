/**
 * Đi vào Performance Gallery bằng `E`, đi ra cũng bằng `E`.
 *
 * Chủ dự án nói rõ cách anh muốn nó chạy: "ấn E là tôi sẽ vào không gian giống
 * như drive tôi gửi, chứ không có xem bên ngoài, vuốt tới để đi lên và E là sẽ
 * đi lùi ra mượt mà". Ba điều đó thành ba luật:
 *
 *   1. Hành lang chỉ tồn tại khi đang ở trong. Đứng trên đảo thì nó không được
 *      dựng ra để nhìn từ ngoài vào.
 *   2. Vào rồi thì cuộn / vuốt là đi, không phải bấm phím mũi tên.
 *   3. `E` lần nữa là lùi ra — bằng một chuyển động, không phải cắt cảnh.
 *
 * Luật phím để ở đây dưới dạng hàm thuần, như `ui/panelKeys.ts`: đi được bằng
 * máy, không cần trình duyệt (`tests/orb-visit.mjs`).
 */
import { create } from 'zustand'

export type VisitMode = 'out' | 'in' | 'leaving'

export type OrbKeyState = {
  /** Đang đứng đủ gần quả cầu để vào. */
  near: boolean
  mode: VisitMode
  /** Một bộ hồ sơ đang mở thì `E` thuộc về nó, không phải về quả cầu. */
  panel: string | null
  /** Đang gõ vào ô nhập: không giành phím. */
  typed: boolean
}

export type OrbKeyAction = 'enter' | 'leave' | 'none'

export function orbKeyAction(code: string, state: OrbKeyState): OrbKeyAction {
  if (state.typed) return 'none'
  if (code !== 'KeyE' && code !== 'Escape') return 'none'
  // Trong hành lang, cả `E` lẫn `Esc` đều là "ra" — không có cửa thứ hai.
  if (state.mode !== 'out') return 'leave'
  if (code === 'Escape') return 'none'
  if (state.panel) return 'none'
  return state.near ? 'enter' : 'none'
}

/** Số tấm ảnh trong gallery — cũng là số điểm dừng khi vuốt. */
export const STOPS = 28

/** 0 = tấm đầu, 1 = tấm cuối. */
export const clampProgress = (value: number) => Math.min(1, Math.max(0, value))

/** Một nấc cuộn đưa người đi bao xa, tính theo phần chiều dài gallery. */
export const PROGRESS_PER_WHEEL = 0.00015

/**
 * Vị trí dừng gần nhất.
 *
 * Gallery là để vuốt, nên mỗi tấm là một điểm dừng: thả tay ra thì ảnh trượt
 * về đúng một tấm, không đứng lửng giữa hai tấm.
 */
export const snapProgress = (value: number) => {
  const step = STOPS - 1
  return clampProgress(Math.round(clampProgress(value) * step) / step)
}

type OrbVisit = {
  mode: VisitMode
  /** Vị trí camera thật, bám theo `target` cho mượt. */
  progress: number
  /** Vị trí người xem muốn tới (đã kẹp 0..1). */
  target: number
  enter: () => void
  leave: () => void
  finishLeave: () => void
  move: (delta: number) => void
  settle: (progress: number) => void
  snap: () => void
  /** Một nhịp chớp khi camera vừa chui vào trong — che chỗ cắt cảnh. */
  flash: boolean
  setFlash: (on: boolean) => void
  reset: () => void
}

export const useOrbVisit = create<OrbVisit>((set, get) => ({
  mode: 'out',
  progress: 0,
  target: 0,
  enter: () => {
    if (get().mode !== 'out') return
    set({ mode: 'in', progress: 0, target: 0 })
  },
  leave: () => {
    if (get().mode !== 'in') return
    set({ mode: 'leaving' })
  },
  finishLeave: () => set({ mode: 'out', progress: 0, target: 0 }),
  move: (delta) => set((s) => ({ target: clampProgress(s.target + delta) })),
  settle: (progress) => set({ progress }),
  snap: () => set((s) => ({ target: snapProgress(s.target) })),
  flash: false,
  setFlash: (on) => set({ flash: on }),
  reset: () => set({ mode: 'out', progress: 0, target: 0 }),
}))
