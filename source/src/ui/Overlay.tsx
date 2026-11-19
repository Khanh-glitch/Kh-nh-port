import { useCallback, useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { EXHIBIT_LIST, DISC_R } from '../layout'
import { player, input } from '../world'
import { audio } from '../audio'
import { closePanel, resumeGame, startGame } from '../scene/Player'
import { LoadReport } from './LoadReport'
import { useOrbVisit } from '../scene/orbVisit'
import { useShow } from '../stage/showState'
import { ISLAND_FACTS } from '../content'

// The published stylesheet is a reduced Tailwind build. Utilities written
// after it was generated — arbitrary values like `bottom-[11rem]`, and even
// plain ones like `rounded-lg` or `border-cyan-300` — have no rule at all, so
// anything new in this file carries its own inline style instead of trusting a
// class name to exist.
const PANEL_BOX: React.CSSProperties = {
  position: 'absolute', left: 20, bottom: 176, zIndex: 30,
  width: 'min(86vw, 300px)', maxHeight: '62vh', overflowY: 'auto',
  padding: 14, borderRadius: 16, pointerEvents: 'auto',
  border: '1px solid rgba(255,255,255,0.15)',
  background: 'rgba(5,9,22,0.95)', backdropFilter: 'blur(12px)',
}
const BTN: React.CSSProperties = {
  borderRadius: 999, padding: '11px 20px', fontSize: 13, fontWeight: 600,
  letterSpacing: '0.03em', cursor: 'pointer', color: '#fff',
  border: '1px solid rgba(255,255,255,0.35)', background: 'transparent',
}
const BTN_PRIMARY: React.CSSProperties = {
  ...BTN, borderColor: '#7fdcff', background: 'rgba(127,220,255,0.14)',
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex min-w-7 items-center justify-center rounded-md border border-white/25 bg-white/10 px-2 py-0.5 text-[11px] font-semibold tracking-wider text-white shadow-[0_2px_0_rgba(255,255,255,0.15)]">
      {children}
    </span>
  )
}

type SpaceEntryCallbacks = {
  onSpacePresented: () => void
  onSpaceUnavailable: () => void
  onWarpReveal?: () => void
  retiring?: boolean
  onRetired?: () => void
}

function Intro({ onSpacePresented, onSpaceUnavailable, onWarpReveal, retiring=false, onRetired }: SpaceEntryCallbacks) {
  const [islandReady, setIslandReady] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null)
  const warpStarted = useRef(false)
  const engaged = useRef(false)
  const islandRequestedAt = useRef(0)
  const spacePainted = useRef(false)
  const fallbackReported = useRef(false)
  const entry = useRef({ ready: false })
  const completedProgress = useRef(0)
  const [failure, setFailure] = useState<string | null>(null)
  const [fallbackRequested, setFallbackRequested] = useState(false)
  const failureRef = useRef<string | null>(null)
  const failSpace = useCallback((reason: string) => {
    if (fallbackReported.current) return
    fallbackReported.current = true
    failureRef.current = reason
    entry.current.ready = false
    setFailure(reason)
    // Do NOT automatically mount the enormous island renderer while the
    // spacecraft has failed. On slow/mobile GPU this can starve the event
    // loop and hide the recovery controls for many seconds. Let the visitor
    // choose retry (fast) OR the real 3D island fallback (on demand).
  }, [])
  const [islandTrouble, setIslandTrouble] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const origin = window.location.origin
    const started = performance.now()
    let islandMountRaf = 0
    let disposed = false
    const prepareIsland = () => {
      if (disposed || fallbackReported.current || islandRequestedAt.current) return
      islandRequestedAt.current = performance.now()
      // The assembled cockpit has already painted. Prepare while the visitor
      // reads it, rather than putting all scene construction on the click.
      islandMountRaf = requestAnimationFrame(() => {
        islandMountRaf = requestAnimationFrame(() => {
          if (!disposed && !fallbackReported.current) onSpacePresented()
        })
      })
    }
    ;(window as unknown as {__orbitaSpaceFrameHealth?:unknown}).__orbitaSpaceFrameHealth = undefined
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin ||
          event.source !== frame.current?.contentWindow) return
      const data = event.data as { type?: string; averageMs?: number; maxMs?: number }
      if (data?.type === 'ORBITA_SPACE_RELEASED' && useStore.getState().phase==='playing') {
        onRetired?.()
        return
      }
      if (data?.type === 'ORBITA_SPACE_FRAME_HEALTH' &&
          Number.isFinite(data.averageMs) && Number.isFinite(data.maxMs)) {
        ;(window as unknown as {__orbitaSpaceFrameHealth?:unknown}).__orbitaSpaceFrameHealth = {
          averageMs:data.averageMs,maxMs:data.maxMs,at:performance.now(),
        }
        return
      }
      if (data?.type === 'ORBITA_SPACE_FRAME_READY') {
        if (spacePainted.current || fallbackReported.current) return
        spacePainted.current = true
        setFailure(null)
        prepareIsland()
      }
      if (data?.type === 'ORBITA_SPACE_RENDERER_FAILED')
        failSpace('Không khởi tạo được WebGL của phi thuyền.')
      if (data?.type === 'ORBITA_SPACE_ENGAGE' && spacePainted.current && !engaged.current && !fallbackReported.current) {
        engaged.current = true
        prepareIsland()
        void audio.start()
      }
      if (data?.type === 'ORBITA_SPACE_WARP_COMPLETE' &&
          engaged.current && entry.current.ready && !warpStarted.current) {
        warpStarted.current = true
        onWarpReveal?.()
        startGame()
      }
    }
    window.addEventListener('message', onMessage)

    // No percent is inferred from elapsed time, rAF ticks, or an unrelated
    // HEX/Colossus warmup. The island must actually render after Suspense
    // resolves and the spacecraft must have painted real WebGL content.
    const update = () => {
      const now = performance.now()
      const shipRendered = spacePainted.current
      const islandRendered = (window as unknown as {__orbitaIslandFirstPaint?:{status?:string}})
        .__orbitaIslandFirstPaint?.status === 'ready'
      if (islandRendered) setIslandReady(true)
      const ready = islandRendered && shipRendered && !failureRef.current
      entry.current.ready = ready
      const status = failureRef.current ? 'ship-failed'
        : ready ? 'ready'
        : !shipRendered ? 'rendering-space' : 'rendering-island'
      const prep=window as unknown as {
        __orbitaExhibitPrep?:{mounted:number;total:number}
        __orbitaSkyBake?:{status:string;done:number;total:number}
        __orbitaHexShaderPrep?:{setupStatus:string}
        __orbitaEntryShaders?:{status:string;preparedObjects:number;totalObjects:number}
        __orbitaIslandFirstPaint?:{status:string;goodFrames?:number}
      }
      const exhibits=prep.__orbitaExhibitPrep, sky=prep.__orbitaSkyBake
      const shaders=prep.__orbitaEntryShaders, paint=prep.__orbitaIslandFirstPaint
      const bounded=(value:number)=>Number.isFinite(value)?Math.max(0,Math.min(1,value)):0
      const exhibitFraction=exhibits?bounded(exhibits.mounted/exhibits.total):0
      const skyFraction=sky?.status==='ready'?1:sky?bounded(sky.done/(sky.total+1)):0
      const setupReady=prep.__orbitaHexShaderPrep?.setupStatus==='ready'
      const shaderFraction=shaders?.status==='ready'?1:
        shaders?.totalObjects?bounded(shaders.preparedObjects/shaders.totalObjects):
        paint?.status==='preparing-visible-quality'||paint?.status==='confirming-visible-quality'||islandRendered?1:0
      const paintFraction=islandRendered?1:paint?.status==='confirming-visible-quality'
        ?0.5+0.5*bounded((paint.goodFrames??0)/3):paint?.status==='preparing-visible-quality'?0.5:0
      // Weighted completed preparation work, not elapsed time, transfer bytes
      // or an ETA. Zero remaining distance requires the real ready frame.
      const measured=20*exhibitFraction+20*skyFraction+(setupReady?10:0)+35*shaderFraction+15*paintFraction
      completedProgress.current=Math.max(completedProgress.current,Math.min(99,measured))
      const progress=ready?100:completedProgress.current
      const stage=ready?'Sẵn sàng':shipRendered?'Đang dựng hòn đảo':'Đang mở buồng lái'
      ;(window as unknown as { __orbitaEntryGate?: unknown }).__orbitaEntryGate = {
        ready, progress, status,
        stage,progressKind:'preparation-milestones',
        shipRendered, islandReady: islandRendered,
        loadingIsMeasured: true,
        shader: (window as unknown as {__orbitaHexShaderPrep?:{status?:string}})
          .__orbitaHexShaderPrep?.status ?? 'not-started',
        gpuPreparationIsNonBlocking: true,
      }
      frame.current?.contentWindow?.postMessage({
        type: 'ORBITA_SPACE_READY',
        ready, progress, status, stage,
      }, origin)

      if (!shipRendered && !fallbackReported.current && now-started>25000)
        failSpace('Phi thuyền chưa dựng được khung hình đầu.')
      // If island loading fails, offer an actual retry, never a false 100%
      // or silently bypass the readiness gate.
      if ((shipRendered || fallbackReported.current) && !islandRendered &&
          islandRequestedAt.current > 0 && now-islandRequestedAt.current>150000) setIslandTrouble(true)
      if (islandRendered) setIslandTrouble(false)
    }
    const heartbeat = window.setInterval(update, 150)
    update()
    return () => {
      disposed = true
      cancelAnimationFrame(islandMountRaf)
      window.clearInterval(heartbeat)
      window.removeEventListener('message', onMessage)
    }
  }, [attempt, onSpacePresented, onWarpReveal, failSpace, onRetired])

  useEffect(()=>{
    if(!retiring)return
    let fallback=0
    const timer=window.setInterval(()=>{
      const landing=(window as unknown as {__orbitaLanding?:{active:boolean}}).__orbitaLanding
      if(!landing || landing.active)return
      window.clearInterval(timer)
      frame.current?.contentWindow?.postMessage({type:'ORBITA_SPACE_RETIRE'},location.origin)
      // A crashed iframe cannot acknowledge cleanup; remove it after landing.
      fallback=window.setTimeout(()=>onRetired?.(),10000)
    },150)
    return ()=>{window.clearInterval(timer);window.clearTimeout(fallback)}
  },[retiring,onRetired])

  // A key pressed before clicking the ship still targets the parent document.
  // Forward only this explicit cockpit command, never keys during island play.
  useEffect(()=>{
    if(retiring)return
    const key=(event:KeyboardEvent)=>{
      if(event.code!=='KeyE'||event.repeat||event.ctrlKey||event.metaKey||event.altKey||event.isComposing)return
      const target=event.target
      if(target instanceof HTMLElement && (target.isContentEditable || target.closest('input,textarea,select')))return
      if(!spacePainted.current||engaged.current||failureRef.current)return
      event.preventDefault()
      event.stopImmediatePropagation()
      frame.current?.contentWindow?.postMessage({type:'ORBITA_READING_TOGGLE'},location.origin)
    }
    window.addEventListener('keydown',key,true)
    return ()=>window.removeEventListener('keydown',key,true)
  },[retiring])

  const requestFallback = () => {
    if (!fallbackRequested) {
      setFallbackRequested(true)
      islandRequestedAt.current = performance.now()
      // Give the error/retry UI two actual paints before allocating the
      // secondary island GPU context. This is scheduling, not fake progress.
      requestAnimationFrame(() => requestAnimationFrame(onSpaceUnavailable))
      return
    }
    if (islandReady) startGame()
  }

  const retryShip = () => {
    failureRef.current = null
    setFailure(null)
    setIslandTrouble(false)
    setFallbackRequested(false)
    fallbackReported.current = false
    spacePainted.current = false
    entry.current.ready = false
    completedProgress.current = 0
    engaged.current = false
    islandRequestedAt.current = 0
    warpStarted.current = false
    setAttempt((n) => n + 1)
  }

  return <div data-orbita-space-entry="true"
    aria-hidden={retiring || undefined}
    style={retiring?{opacity:0,pointerEvents:'none'}:undefined}
    className="absolute inset-0 z-30 overflow-hidden bg-[#02040a] text-white">
    <iframe key={attempt} ref={frame}
      src={(() => {
        const query = new URLSearchParams(window.location.search)
        const shipQuery = new URLSearchParams()
        for (const key of ['hx9DiagnosticSpeed', 'shaderDebug', 'entryAsyncCompile']) {
          const value = query.get(key)
          if (value !== null) shipQuery.set(key, value)
        }
        return 'assets/immersive/index.html' + (shipQuery.size ? `?${shipQuery}` : '')
      })()}
      title="Buồng lái HX—9"
      className="absolute inset-0 h-full w-full border-0"
      allow="autoplay"
      onError={() => failSpace('Không tải được buồng lái không gian.')} />
    {failure && (
      <div className="absolute inset-0 z-40 flex flex-col items-center justify-center text-center"
        style={{ background: '#02040a', padding: '0 24px', gap: 10 }}>
        <p className="text-base" style={{ color: 'rgba(255,255,255,0.9)' }}>Bản 3D không mở được trên máy này.</p>
        <p style={{ maxWidth: 420, fontSize: 13, lineHeight: 1.65, color: 'rgba(255,255,255,0.55)' }}>
          Buồng lái chưa mở được trên máy này. Có thể vào thẳng hòn đảo, hoặc thử lại bản 3D.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2" style={{ marginTop: 10 }}>
          <button onClick={requestFallback}
            disabled={fallbackRequested && !islandReady}
            style={{ ...BTN_PRIMARY, opacity: fallbackRequested && !islandReady ? 0.4 : 1 }}>
            {!fallbackRequested ? 'THỬ VÀO ĐẢO 3D'
              : islandReady ? 'VÀO ĐẢO 3D' : 'ĐANG DỰNG ĐẢO'}
          </button>
          <button onClick={retryShip}
            style={{ ...BTN, border: '1px solid rgba(255,255,255,0.18)', color: 'rgba(255,255,255,0.72)' }}>
            THỬ LẠI BẢN 3D
          </button>
        </div>
      </div>
    )}
    {/* The island can be ready before the cockpit has finished its own
        assembly, and the visitor used to have no way to stop waiting for the
        part he did not ask for. This appears only when the island has really
        painted, so it can never skip into an empty scene. */}
    {islandReady && !failure && !retiring && (
      <div className="absolute z-40 flex flex-col items-center" style={{ bottom: 22, left: '50%', transform: 'translateX(-50%)', gap: 6 }}>
        <button onClick={() => { onWarpReveal?.(); startGame() }}
          style={{ ...BTN_PRIMARY, padding: '11px 20px' }}>
          VÀO ĐẢO NGAY
        </button>
        <span style={{ fontSize: 11, letterSpacing: '0.1em', color: 'rgba(255,255,255,0.55)' }}>
          hòn đảo đã dựng xong · bỏ qua phần còn lại của buồng lái
        </span>
      </div>
    )}
    {islandTrouble && !failure && (
      <div className="absolute z-40 text-sm text-center"
        style={{
          bottom: 24, left: '50%', transform: 'translateX(-50%)',
          width: 'min(90vw, 420px)', padding: 16, borderRadius: 14,
          border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(5,9,22,0.96)',
        }}>
        <p>Đảo 3D chưa dựng xong.</p>
        <div className="flex flex-wrap justify-center gap-2" style={{ marginTop: 10 }}>
          <button onClick={() => window.location.reload()}
            style={{ ...BTN, padding: '9px 16px', border: '1px solid rgba(255,255,255,0.25)', color: 'rgba(255,255,255,0.75)' }}>
            THỬ LẠI BẢN 3D
          </button>
        </div>
      </div>
    )}
  </div>
}

function Minimap({ mark }: { mark?: string | null }) {
  const arrow = useRef<SVGGElement>(null)
  useEffect(() => {
    let raf = 0
    const loop = () => {
      const a = arrow.current
      if (a) {
        const x = (player.pos.x / DISC_R) * 50
        const z = (player.pos.z / DISC_R) * 50
        a.setAttribute('transform', `translate(${x.toFixed(2)} ${z.toFixed(2)}) rotate(${((-player.yaw * 180) / Math.PI).toFixed(1)})`)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <svg viewBox="-56 -56 112 112" className="h-32 w-32 sm:h-36 sm:w-36 drop-shadow-[0_0_20px_rgba(80,140,255,0.35)]">
      <circle r="52" fill="rgba(6,10,24,0.65)" stroke="rgba(120,200,255,0.55)" strokeWidth="0.8" />
      <circle r="34" fill="none" stroke="rgba(160,120,255,0.25)" strokeWidth="0.4" strokeDasharray="1.5 1.5" />
      <circle r="16" fill="none" stroke="rgba(120,200,255,0.25)" strokeWidth="0.4" />
      {EXHIBIT_LIST.map((e) => (
        <g key={e.id}>
          <circle cx={(e.x / DISC_R) * 50} cy={(e.z / DISC_R) * 50} r={e.id === 'orb' ? 3.4 : 2.4} fill={e.color} opacity={0.95} />
          <circle cx={(e.x / DISC_R) * 50} cy={(e.z / DISC_R) * 50} r={e.id === 'orb' ? 6 : 4.5} fill="none" stroke={e.color} strokeWidth="0.5" opacity={0.5} />
          {e.id === mark && (
            <circle cx={(e.x / DISC_R) * 50} cy={(e.z / DISC_R) * 50} r={9} fill="none" stroke="#fff" strokeWidth={1.1} opacity={0.9} />
          )}
        </g>
      ))}
      <g ref={arrow}>
        <path d="M0 -4.5 L3.2 3.2 L0 1.5 L-3.2 3.2 Z" fill="#fff" stroke="rgba(0,0,0,0.5)" strokeWidth="0.4" />
      </g>
      <text y="-46" textAnchor="middle" fontSize="5" fill="rgba(255,255,255,0.6)" letterSpacing="1">
        N
      </text>
    </svg>
  )
}

// The keys were only ever printed inside the pause screen, which a first-time
// visitor reaches by pressing a key he does not know about yet. This teaches
// the three actions once and then gets out of the way: it disappears on the
// first movement key, or after fourteen seconds of standing still.
function FirstRunControls() {
  const touch = useStore((s) => s.touch)
  const [shown, setShown] = useState(true)
  useEffect(() => {
    if (!shown) return
    const off = () => setShown(false)
    const onKey = (e: KeyboardEvent) => {
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) off()
    }
    const timer = window.setTimeout(off, 12000)
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', off)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', off)
    }
  }, [shown])
  return (
    <div
      className="pointer-events-none absolute left-1/2 -translate-x-1/2"
      style={{ bottom: 28, opacity: shown ? 1 : 0, transition: 'opacity 700ms' }}
      aria-hidden={!shown}
    >
      <div className="flex items-center gap-2 rounded-full border border-white/15 bg-black/45 px-4 py-2 text-[12px] text-white/85 backdrop-blur-md">
        {touch ? (
          <>
            <span>kéo để nhìn</span>
            <span style={{ color: "rgba(255,255,255,0.25)" }}>·</span>
            <span>đứng gần rồi chạm</span>
            <Kbd>MỞ</Kbd>
            <span style={{ color: "rgba(255,255,255,0.25)" }}>·</span>
            <span>chạm bản đồ để xem mục lục</span>
          </>
        ) : (
          <>
            <Kbd>W</Kbd>
            <Kbd>A</Kbd>
            <Kbd>S</Kbd>
            <Kbd>D</Kbd>
            <span>di chuyển</span>
            <span style={{ color: "rgba(255,255,255,0.25)" }}>·</span>
            <span>nhìn để chọn</span>
            <span style={{ color: "rgba(255,255,255,0.25)" }}>·</span>
            <Kbd>E</Kbd>
            <span>mở hồ sơ</span>
          </>
        )}
      </div>
    </div>
  )
}

// Nine coloured dots with no names is a compass, not a map. This is the same
// map with the names on it: what each landmark holds, using the counts the
// panels already print, so the two can never disagree.
function IslandIndex({ mark, onMark, onClose }: {
  mark: string | null
  onMark: (id: string) => void
  onClose: () => void
}) {
  return (
    <div style={PANEL_BOX} className="text-white">
      <div className="flex items-baseline justify-between">
        <div style={{ fontSize: 10, letterSpacing: '0.3em', color: 'rgba(255,255,255,0.5)' }}>MỤC LỤC ĐẢO</div>
        <button onClick={onClose} style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)' }}>ĐÓNG ✕</button>
      </div>
      <div className="flex flex-col" style={{ marginTop: 8 }}>
        {EXHIBIT_LIST.map((e) => (
          <button
            key={e.id}
            onClick={() => { onMark(e.id); onClose() }}
            style={{
              display: 'flex', alignItems: 'center', gap: 10, width: '100%',
              padding: '8px 8px', borderRadius: 8, textAlign: 'left', fontSize: 12.5,
              background: e.id === mark ? 'rgba(255,255,255,0.1)' : 'transparent',
            }}
          >
            <span style={{ width: 8, height: 8, borderRadius: 999, background: e.color, flexShrink: 0 }} />
            <span style={{ color: 'rgba(255,255,255,0.92)' }}>{e.name}</span>
            <span style={{ marginLeft: 'auto', color: 'rgba(255,255,255,0.45)', flexShrink: 0 }}>
              {ISLAND_FACTS[e.id] ?? ''}
            </span>
          </button>
        ))}
      </div>
      <p style={{ marginTop: 8, fontSize: 11, lineHeight: 1.6, color: 'rgba(255,255,255,0.35)' }}>
        Chọn một dòng để đánh dấu khu đó trên bản đồ.
      </p>
    </div>
  )
}

function Hud() {
  const [indexOpen, setIndexOpen] = useState(false)
  const [mark, setMark] = useState<string | null>(null)
  const hover = useStore((s) => s.hover)
  const toast = useStore((s) => s.toast)
  const touch = useStore((s) => s.touch)
  const panel = useStore((s) => s.panel)
  const paused = useStore((s) => s.paused)
  // A visible cursor is the aiming device; a crosshair beside it points at
  // nothing. It comes back the moment the pointer is locked again.
  const freeMouse = useStore((s) => s.freeMouse)
  const focus = useShow((s) => s.focus)
  const visit = useOrbVisit((s) => s.mode)
  // Màn đen chỉ sống trong lúc chuyển: 0,4 s đầu khi vào, suốt lúc lùi ra.
  // Vào thì thấy mình lao vào quả cầu (không che), chỉ chớp một nhịp đúng lúc
  // camera chui qua mặt quả cầu; ra thì tối suốt chặng lùi.
  const flash = useOrbVisit((s) => s.flash)
  const veil = visit === 'leaving' || flash
  const active = !panel && !paused && !focus && visit === 'out'

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyM' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      const st = useStore.getState()
      if (st.phase !== 'playing' || st.panel || st.paused) return
      setIndexOpen((v) => !v)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  // A panel covers the same corner; the index never competes with it.
  useEffect(() => { if (panel) setIndexOpen(false) }, [panel])

  return (
    <div className="pointer-events-none absolute inset-0 z-20 text-white">
      {/* crosshair */}
      {active && !touch && !freeMouse && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className={`rounded-full border transition-all duration-200 ${hover ? 'h-9 w-9 border-white/90 bg-white/10 shadow-[0_0_24px_rgba(255,255,255,0.6)]' : 'h-1.5 w-1.5 border-white/70 bg-white/80'}`} />
        </div>
      )}
      {/* prompt */}
      {active && hover && !!hover.label && (
        <div className="absolute left-1/2 top-[58%] flex -translate-x-1/2 flex-col items-center gap-2 animate-[fadeUp_0.25s_ease-out_both]">
          <div className="rounded-full border border-white/15 bg-black/45 px-5 py-1.5 text-[11px] font-semibold tracking-[0.35em] text-white backdrop-blur-md">{hover.label.toUpperCase()}</div>
          {!touch && (
            <div className="flex items-center gap-4 text-[12px] text-white/85 drop-shadow">
              {hover.hint && (
                <span className="flex items-center gap-1.5">
                  <Kbd>CLICK</Kbd> {hover.hint}
                </span>
              )}
              {hover.hasPanel && (
                <span className="flex items-center gap-1.5">
                  <Kbd>E</Kbd> Xem hồ sơ
                </span>
              )}
            </div>
          )}
        </div>
      )}
      {/* Màn đen ngắn che chỗ cắt cảnh: vào thì tối trước rồi mở ra khi camera
          đang lao vào; ra thì tối dần rồi mở ra khi đã về lại đảo. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-30 bg-black transition-opacity"
        style={{ opacity: veil ? 1 : 0, transitionDuration: veil ? '90ms' : '420ms' }}
      />
      {/* Trong hành lang không có chữ: chỉ ảnh. Trên điện thoại thì một nút
          tròn để ra, vì ở đó không có phím E. */}
      {visit !== 'out' && touch && (
        <button
          type="button"
          aria-label="Ra khỏi không gian"
          onClick={() => useOrbVisit.getState().leave()}
          className="pointer-events-auto absolute right-5 top-5 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/40 text-lg text-white/80 backdrop-blur-md"
        >
          ✕
        </button>
      )}
      {/* The world itself carries the owner identity; no fixed corner branding. */}
      {/* Navigation stays in the scene; no persistent keyboard HUD. */}
      <div className="absolute bottom-5 left-5" style={{ opacity: focus ? 0 : 1, transition: 'opacity 300ms' }}>
        <button
          onClick={() => setIndexOpen((v) => !v)}
          className="block"
          style={{ pointerEvents: 'auto' }}
          aria-label="Mở mục lục đảo"
        >
          <Minimap mark={mark} />
          <span className="block text-center text-[10px] tracking-[0.25em] text-white/45" style={{ marginTop: 4 }}>
            {touch ? 'MỤC LỤC' : 'M · MỤC LỤC'}
          </span>
        </button>
      </div>
      {active && indexOpen && (
        <IslandIndex mark={mark} onMark={setMark} onClose={() => setIndexOpen(false)} />
      )}
      {active && !focus && <FirstRunControls />}
      <span className="sr-only" role="status" aria-live="polite">{toast}</span>
    </div>
  )
}

function PanelView() {
  // The panel is 3D now: see `FloatingPanel` in `scene/Experience.tsx`. It floats in world space
  // next to the exhibit that was clicked, rotates with the visitor, and leaves
  // the scene fully visible — the same behaviour as the Main Stage's info veil,
  // which was the one surface that never covered the screen.
  //
  // What is left here is only the part that cannot live in the scene graph:
  //
  //   · the invisible WALK-THROUGH LAYER. It is what makes clicking beside the
  //     card feel like clicking beside a card: the wrapper stays click-through
  //     so the canvas keeps receiving input, while the strip over the half of
  //     the screen the card does not occupy swallows the click and closes it.
  //     Without it, clicking "past" the card would pick whatever exhibit is
  //     behind it and open a different panel.
  //
  // The card's own ink, type and hit areas are drawn in the 3D card, so there is
  // no duplicated content and no way for the two to disagree.
  const id = useStore((s) => s.panel)
  if (!id) return null
  return (
    <div
      className="absolute inset-0 z-40 flex"
      style={{
        justifyContent: 'flex-end',
        alignItems: 'flex-start',
        padding: '12px 12px 0 0',
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    >
      {/* The way out has to be findable while the card is up. The old control
          was a 24-pixel-tall `ESC ✕` in the corner: the owner pressed E, saw
          panels and a returned cursor, and could not find it. This one says what
          it does in words, is big enough for a thumb, and repeats the keys. */}
      <div
        style={{
          position: 'absolute',
          right: 16,
          top: 16,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 6,
          pointerEvents: 'none',
        }}
      >
        <button
          onClick={() => closePanel(true)}
          aria-label="Đóng hồ sơ (Esc hoặc E)"
          style={{
            pointerEvents: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            minHeight: 44,
            borderRadius: 999,
            border: '1px solid rgba(255,255,255,0.5)',
            background: 'rgba(6,9,20,0.86)',
            color: 'rgba(255,255,255,0.95)',
            padding: '10px 18px',
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: '0.14em',
            cursor: 'pointer',
            backdropFilter: 'blur(6px)',
          }}
        >
          ĐÓNG <span aria-hidden="true">✕</span>
        </button>
        <span style={{
          color: 'rgba(255,255,255,0.6)',
          fontSize: 11,
          letterSpacing: '0.12em',
          textShadow: '0 1px 6px rgba(0,0,0,0.8)',
        }}>
          ESC hoặc E
        </span>
      </div>
    </div>
  )
}

function Paused() {
  const paused = useStore((s) => s.paused)
  const panel = useStore((s) => s.panel)
  const phase = useStore((s) => s.phase)
  if (!paused || panel || phase !== 'playing') return null
  return (
    <div className="absolute inset-0 z-30 flex cursor-pointer items-center justify-center bg-black/55 text-white backdrop-blur-sm" onClick={resumeGame}>
      <div className="text-center animate-[fadeUp_0.4s_ease-out_both]">
        <div className="font-display text-4xl font-bold">Tạm dừng</div>
        <div className="mt-3 text-sm tracking-[0.3em] text-white/70">NHẤN ĐỂ TIẾP TỤC</div>
        <div className="mt-8 flex justify-center gap-2 text-[11px] text-white/50">
          <Kbd>W</Kbd>
          <Kbd>A</Kbd>
          <Kbd>S</Kbd>
          <Kbd>D</Kbd>
          <span>di chuyển ·</span>
          <Kbd>E</Kbd>
          <span>hồ sơ ·</span>
          <Kbd>I</Kbd>
          <span>giới thiệu</span>
        </div>
      </div>
    </div>
  )
}

function TouchControls() {
  const touch = useStore((s) => s.touch)
  const phase = useStore((s) => s.phase)
  const panel = useStore((s) => s.panel)
  const knob = useRef<HTMLDivElement>(null)
  const origin = useRef<{ x: number; y: number; id: number } | null>(null)
  const active = touch && phase === 'playing' && !panel
  useEffect(() => {
    if (active) return
    origin.current = null
    input.moveX = 0
    input.moveY = 0
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }))
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }))
  }, [active])
  if (!active) return null
  const set = (dx: number, dy: number) => {
    const max = 48
    const l = Math.hypot(dx, dy)
    const k = l > max ? max / l : 1
    const x = dx * k
    const y = dy * k
    if (knob.current) knob.current.style.transform = `translate(${x}px, ${y}px)`
    input.moveX = x / max
    input.moveY = -y / max
  }
  const key = (code: string, down: boolean) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }))
  return (
    <div className="absolute inset-0 z-30 select-none">
      <div
        className="absolute bottom-8 left-6 h-32 w-32 rounded-full border border-white/25 bg-white/5 backdrop-blur-sm"
        style={{ touchAction: 'none' }}
        onPointerDown={(e) => {
          origin.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
          ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (origin.current?.id === e.pointerId) set(e.clientX - origin.current.x, e.clientY - origin.current.y)
        }}
        onPointerUp={() => {
          origin.current = null
          set(0, 0)
        }}
        onPointerCancel={() => {
          origin.current = null
          set(0, 0)
        }}
      >
        <div ref={knob} className="pointer-events-none absolute left-1/2 top-1/2 -ml-7 -mt-7 h-14 w-14 rounded-full bg-white/30 shadow-[0_0_20px_rgba(255,255,255,0.4)]" />
      </div>
      <div className="absolute bottom-10 right-6 flex flex-col gap-3">
        <button
          aria-label="Mở hồ sơ hạng mục đang ngắm"
          className="h-14 w-14 rounded-full border border-white/30 bg-white/15 text-sm font-bold text-white backdrop-blur-md active:scale-95"
          onPointerDown={() => key('KeyE', true)}
          onPointerUp={() => key('KeyE', false)}
          onPointerCancel={() => key('KeyE', false)}
          onPointerLeave={() => key('KeyE', false)}
        >
          MỞ
        </button>
        <button
          aria-label="Nhảy"
          className="h-14 w-14 rounded-full border border-white/30 bg-white/15 text-lg text-white backdrop-blur-md active:scale-95"
          onPointerDown={() => key('Space', true)}
          onPointerUp={() => key('Space', false)}
          onPointerCancel={() => key('Space', false)}
          onPointerLeave={() => key('Space', false)}
        >
          ⤒
        </button>
      </div>
    </div>
  )
}

export function Overlay({ onSpacePresented, onSpaceUnavailable }: SpaceEntryCallbacks) {
  const [handoffFlash, setHandoffFlash] = useState(false)
  const [shipRetained,setShipRetained] = useState(true)
  const retireShip = useCallback(()=>setShipRetained(false),[])
  const onWarpReveal = useCallback(() => setHandoffFlash(true), [])
  const phase = useStore((s) => s.phase)
  useEffect(() => {
    audio.prepare()
  }, [])
  return (
    <>
      {/* The shipped stylesheet predates `.sr-only`, so every screen-reader
          status line in the island — the toast here, the now-playing line in
          RealityHud — was rendering as visible text. One rule, both fixed,
          without touching the frozen HUD module. */}
      <style>{`.sr-only{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;white-space:nowrap!important;border:0!important}`}</style>
      <div className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(0,0,8,0.55)_100%)]" />
      {(phase === 'intro' || shipRetained) &&
        <Intro onSpacePresented={onSpacePresented} onSpaceUnavailable={onSpaceUnavailable}
          onWarpReveal={onWarpReveal} retiring={phase !== 'intro'} onRetired={retireShip} />}
      {phase !== 'intro' && <Hud />}
      <PanelView />
      <LoadReport />
      <Paused />
      <TouchControls />
      {handoffFlash && <>
        <style>{`@keyframes orbita-handoff-fade{from{opacity:1}to{opacity:0}} @media(prefers-reduced-motion:reduce){.orbita-handoff-flash{animation-duration:1ms!important}}`}</style>
        <div aria-hidden="true" className="orbita-handoff-flash" onAnimationEnd={() => setHandoffFlash(false)}
          style={{position:'absolute',inset:0,zIndex:100,pointerEvents:'none',background:'radial-gradient(circle at 50% 38.5%, #fff 0%, #dcefff 28%, #86bcff 75%, #3f7fd8 100%)',animation:'orbita-handoff-fade 400ms ease-out both'}} />
      </>}
    </>
  )
}
