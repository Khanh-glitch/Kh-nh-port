/**
 * ORBITA · Boot stage gate — React glue for the conductor's assembly plan.
 *
 * One commit per rendered frame, never two. The ordering that guarantees it:
 * the conductor's pump unlocks a stage, React commits it in a task after that
 * frame's callbacks, this component's first `useFrame` therefore runs in the
 * frame that is about to rasterize the new content, and only then does the next
 * stage get unlocked. R3F runs `useFrame` subscribers before `gl.render`, so
 * the confirmation lands immediately before the very frame that presents it.
 */
import { useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { confirmStage, useBoot } from './conductor'

/** True once the conductor has unlocked this stage. */
export function useStageUnlocked(at: number) {
  return useBoot((s) => s.stage >= at)
}

/** True once this stage's commit was confirmed by a real presented frame. */
export function useStageSealed(at: number) {
  return useBoot((s) => s.stageConfirmed >= at)
}

function StageCommit({ at }: { at: number }) {
  const frames = useRef(0)
  useFrame(() => {
    frames.current++
    confirmStage(at)
  })
  return null
}

/**
 * Render `children` only from stage `at` onwards. The finished scene graph is
 * identical to the un-gated original; only the moment each part is constructed
 * changes.
 */
export function StageGate({ at, children }: { at: number; children: ReactNode }) {
  const unlocked = useStageUnlocked(at)
  const sealed = useStageSealed(at)
  if (!unlocked) return null
  return (
    <>
      {children}
      {sealed ? null : <StageCommit at={at} />}
    </>
  )
}
