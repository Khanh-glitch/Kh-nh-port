import { useCallback, useEffect, useState } from 'react'
import { Experience } from './scene/Experience'
import { Overlay } from './ui/Overlay'
import { RealityHud } from './ui/RealityHud'
import { LiveApp } from './ui/LiveApp'

/**
 * First paint is ALWAYS the real spaceship, never the island.
 * Mounting the hidden island Canvas before the spacecraft has painted gave
 * browsers a chance to flash the full map and competed for WebGL resources.
 * A real frame acknowledgement from SpaceScene permits island loading;
 * failure explicitly mounts the island behind a recoverable error surface.
 */
export default function App() {
  const [spacePresented, setSpacePresented] = useState(false)
  const [basicView, setBasicView] = useState(false)
  const acceptSpace = useCallback(() => setSpacePresented(true), [])
  useEffect(() => {
    const openBasic = () => setBasicView(true)
    window.addEventListener('orbita-open-basic', openBasic)
    return () => window.removeEventListener('orbita-open-basic', openBasic)
  }, [])
  // The fallback is outside the React root. Actually unmount both 3D worlds,
  // rather than merely hiding them while they continue consuming GPU memory.
  if (basicView) return null
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#02040a] font-sans">
      <Overlay onSpacePresented={acceptSpace} onSpaceUnavailable={acceptSpace} />
      {spacePresented && <Experience />}
      {spacePresented && <RealityHud />}
      <LiveApp />
    </div>
  )
}
