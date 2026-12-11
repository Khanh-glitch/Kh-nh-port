import { useCallback, useEffect, useState } from 'react'
import { Experience } from './scene/Experience'
import { Overlay } from './ui/Overlay'
import { RealityHud } from './ui/RealityHud'
import { LiveApp } from './ui/LiveApp'
import { startGame } from './scene/Player'

/** One island lifetime: prepare behind the live cockpit, reveal the SAME Canvas. */
export default function App() {
  const directIsland = new URLSearchParams(location.search).get('world') === 'island'
  const [spacePresented, setSpacePresented] = useState(directIsland)
  const [basicView, setBasicView] = useState(false)
  const acceptSpace = useCallback(() => setSpacePresented(true), [])
  useEffect(() => {
    const openBasic = () => setBasicView(true)
    window.addEventListener('orbita-open-basic', openBasic)
    return () => window.removeEventListener('orbita-open-basic', openBasic)
  }, [])
  // Direct links use the identical readiness gate, not a second loading app.
  useEffect(() => {
    if (!directIsland) return
    const timer = window.setInterval(() => {
      const paint = (window as unknown as {__orbitaIslandFirstPaint?:{status:string}}).__orbitaIslandFirstPaint
      if (paint?.status !== 'ready') return
      window.clearInterval(timer)
      startGame()
    }, 100)
    return () => window.clearInterval(timer)
  }, [directIsland])
  if (basicView) return null
  return <div data-orbita-island-entry={directIsland ? 'true' : undefined} className="relative h-full w-full overflow-hidden bg-[#02040a] font-sans">
    <Overlay directIsland={directIsland} onSpacePresented={acceptSpace} onSpaceUnavailable={acceptSpace}/>
    {spacePresented && <Experience/>}
    {spacePresented && <RealityHud/>}
    <LiveApp/>
  </div>
}
