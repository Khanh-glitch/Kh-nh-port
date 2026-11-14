import { useCallback, useEffect, useState } from 'react'
import { Experience } from './scene/Experience'
import { Overlay } from './ui/Overlay'
import { RealityHud } from './ui/RealityHud'
import { allowAssembly, start as startBoot, stop as stopBoot } from './boot/conductor'

/**
 * First paint is ALWAYS the real spaceship, never the island.
 * Mounting the hidden island Canvas before the spacecraft has painted gave
 * browsers a chance to flash the full map and competed for WebGL resources.
 * A real frame acknowledgement from SpaceScene permits island loading;
 * failure explicitly mounts the island behind a recoverable error surface.
 *
 * The boot conductor is the single owner of everything that happens between
 * that acknowledgement and the moment the island is allowed to be revealed:
 * staged assembly, audio buffer forge, HEX pre-arm, shader residency and the
 * pre-reveal drawing-buffer step-up all run through one budgeted queue.
 */
export default function App() {
  const [spacePresented, setSpacePresented] = useState(false)
  const acceptSpace = useCallback(() => setSpacePresented(true), [])

  useEffect(() => {
    startBoot()
    return () => stopBoot()
  }, [])

  useEffect(() => {
    if (!spacePresented) return
    // The cockpit HUD reveal is a compositor-only CSS fade over the real first
    // space frame. Give it two frames of uncontended main thread before the
    // island starts claiming budgeted slices.
    let second = 0
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => allowAssembly())
    })
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [spacePresented])

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#02040a] font-sans">
      <Overlay onSpacePresented={acceptSpace} onSpaceUnavailable={acceptSpace} />
      {spacePresented && <Experience />}
      {spacePresented && <RealityHud />}
    </div>
  )
}
