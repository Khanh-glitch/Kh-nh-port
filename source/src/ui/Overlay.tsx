import { useCallback, useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { EXHIBIT_LIST, DISC_R } from '../layout'
import { player, input } from '../world'
import { audio } from '../audio'
import { closePanel, enableFreeLook, enableLockedLook, resumeGame, startGame } from '../scene/Player'
import { LoadReport } from './LoadReport'
import { useOrbVisit } from '../scene/orbVisit'
import { useShow } from '../stage/showState'
import { ISLAND_FACTS } from '../content'
import { useDossierContent } from '../scene/EditorialDossier'

// The published stylesheet is a reduced Tailwind build. Utilities written
// after it was generated — arbitrary values like `bottom-[11rem]`, and even
// plain ones like `rounded-lg` or `border-cyan-300` — have no rule at all, so
// anything new in this file carries its own inline style instead of trusting a
// class name to exist.
const PANEL_BOX: React.CSSProperties = {
  position: 'absolute', right: 16, top: 170, zIndex: 30,
  width: 'min(88vw, 322px)', maxHeight: '62vh', overflowY: 'auto',
  padding: '15px 16px', borderRadius: 6, pointerEvents: 'auto',
  border: '1px solid rgba(154, 214, 204, 0.28)',
  borderLeft: '2px solid rgba(143, 242, 213, 0.85)',
  background: 'linear-gradient(155deg, rgba(10, 22, 32, 0.92), rgba(4, 10, 18, 0.96))',
  boxShadow: '0 22px 54px rgba(0, 0, 0, 0.58)',
  backdropFilter: 'blur(14px)',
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

type IslandEntryLanguage = 'vi' | 'en'
const isEntryLanguage = (v: unknown): v is IslandEntryLanguage => v === 'vi' || v === 'en'
export function resolveIslandEntryLanguage(query: string, stored: string | null): IslandEntryLanguage {
  const lang = new URLSearchParams(query).get('lang')
  return isEntryLanguage(lang) ? lang : isEntryLanguage(stored) ? stored : 'vi'
}
const entryText = (lang: IslandEntryLanguage, vi: string, en: string) => lang === 'en' ? en : vi

type SpaceEntryCallbacks = {
  directIsland?: boolean
  onSpacePresented: () => void
  onSpaceUnavailable: () => void
  onWarpReveal?: () => void
  retiring?: boolean
  onRetired?: () => void
}

function Intro({ onSpacePresented, onSpaceUnavailable, onWarpReveal, retiring=false, onRetired }: SpaceEntryCallbacks) {
  const [islandReady, setIslandReady] = useState(false)
  const early = (window as unknown as {__orbitaEarlyShip?: {frame:HTMLIFrameElement;replay:(fn:(event:MessageEvent)=>void)=>void;reset:()=>void;hide:()=>void;remove:()=>void}}).__orbitaEarlyShip
  const frame = useRef<HTMLIFrameElement>(early?.frame ?? null)
  const islandMounted = useRef(false)
  const [entryLanguage, setEntryLanguage] = useState<IslandEntryLanguage>(() => {
    let saved: string | null = null
    try { saved = localStorage.getItem('menniverse.cockpit.locale') } catch { /* Storage optional. */ }
    return resolveIslandEntryLanguage(window.location.search, saved)
  })
  const entryLanguageRef = useRef(entryLanguage)
  entryLanguageRef.current = entryLanguage
  const t = (vi: string, en: string) => entryText(entryLanguage, vi, en)
  useEffect(() => {
    const onLocale = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow) return
      if (event.data?.type === 'MENNIVERSE_DECK_LOCALE' && isEntryLanguage(event.data.lang)) setEntryLanguage(event.data.lang)
    }
    window.addEventListener('message', onLocale)
    return () => window.removeEventListener('message', onLocale)
  }, [])
  const warpStarted = useRef(false)
  const engaged = useRef(false)
  const warpComplete = useRef(false)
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
  const [shipSlow, setShipSlow] = useState(false)
  const [shipWait, setShipWait] = useState(false)
  const manualRecovery = useRef(false)
  const recoveryDismissedUntil = useRef(0)
  const [shipParts, setShipParts] = useState<number | null>(null)
  const [shipActive, setShipActive] = useState(false)
  const [shipStalled, setShipStalled] = useState(false)
  const lastShipFrame = useRef(0)
  const [attempt, setAttempt] = useState(0)
  const released = useRef(false)
  const releaseTimer = useRef(0)
  const [islandContextLost, setIslandContextLost] = useState(false)
  const markReleased = useCallback(() => {
    if (released.current) return
    released.current = true
    window.clearTimeout(releaseTimer.current)
    ;(window as unknown as {__orbitaShipGpuReleased?:boolean}).__orbitaShipGpuReleased=true
    window.dispatchEvent(new Event('orbita-ship-gpu-released'))
    if (useStore.getState().phase !== 'intro') onRetired?.()
    if (!islandMounted.current) {
      islandMounted.current=true
      onSpaceUnavailable()
    }
  }, [onSpaceUnavailable,onRetired])
  const enterReadyIsland = useCallback(() => {
    if (warpStarted.current ||
      (window as unknown as {__orbitaIslandFirstPaint?:{status:string}}).__orbitaIslandFirstPaint?.status !== 'ready' ||
      (window as unknown as {__orbitaIslandContextLost?:boolean}).__orbitaIslandContextLost) return
    warpStarted.current = true
    // The destination is already painted at visible quality. Reveal it now;
    // resource retirement is cleanup, never a new loading stage.
    onWarpReveal?.()
    startGame()
    setShipStalled(false)
    early?.hide()
    frame.current?.contentWindow?.postMessage({type:'ORBITA_SPACE_RETIRE'},location.origin)
    // A dead iframe cannot acknowledge. Destroy its browsing context before
    // authorizing the full-size island renderer; never overlap GPU ownership.
    releaseTimer.current=window.setTimeout(() => {
      if (released.current) return
      const old=frame.current
      if (old) old.src='about:blank'
      requestAnimationFrame(()=>requestAnimationFrame(markReleased))
    }, 8000)
  }, [early,markReleased,onWarpReveal])
  useEffect(() => {
    const lost=()=>{setIslandContextLost(true);frame.current?.contentWindow?.postMessage({type:'ORBITA_ISLAND_CONNECTION_INTERRUPTED'},location.origin)}
    window.addEventListener('orbita-island-context-lost',lost)
    return ()=>{window.removeEventListener('orbita-island-context-lost',lost);window.clearTimeout(releaseTimer.current)}
  }, [])

  useEffect(() => {
    const origin = window.location.origin
    let started = performance.now()
    let hiddenAt = document.hidden ? started : 0
    let lastAssemblyProgress = started
    let mostParts = 0
    let mostAssemblyTime = 0
    let lastIslandProgress = performance.now()
    let islandMilestone = ''
    let islandMountRaf = 0
    let islandIdle = 0
    let islandTimer = 0
    let disposed = false
    const prepareIsland = () => {
      if (disposed || fallbackReported.current || islandMounted.current || islandRequestedAt.current) return
      islandRequestedAt.current = performance.now()
      // Automatic preparation after a genuine cockpit frame; no interaction required.
      const mount = () => {
        islandMountRaf = requestAnimationFrame(() => {
          if (disposed || fallbackReported.current) return
          islandMounted.current = true
          onSpacePresented()
        })
      }
      if (typeof window.requestIdleCallback === 'function') islandIdle = window.requestIdleCallback(mount,{timeout:600})
      else islandTimer = window.setTimeout(mount,32)
    }
    ;(window as unknown as {__orbitaSpaceFrameHealth?:unknown}).__orbitaSpaceFrameHealth = undefined
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin ||
          event.source !== frame.current?.contentWindow) return
      const data = event.data as { type?: string; averageMs?: number; maxMs?: number; reason?: string; renderedFrames?: number; loadedParts?: number; assemblyTime?: number }
      if (data?.type === 'ORBITA_SPACE_FRAME_PROGRESS') {
        // This heartbeat is emitted only after renderer.render succeeds. It is
        // evidence of a recent frame, not proof that loading will complete.
        lastShipFrame.current = performance.now()
        setShipStalled(false)
        const parts = Number.isInteger(data.loadedParts) && data.loadedParts! >= 0 && data.loadedParts! <= 6 ? data.loadedParts! : null
        const time = Number.isFinite(data.assemblyTime) && data.assemblyTime! >= 0 && data.assemblyTime! <= 60 ? data.assemblyTime! : null
        if (parts !== null) setShipParts(parts)
        if ((parts !== null && parts > mostParts) || (time !== null && time > mostAssemblyTime + .01)) {
          mostParts = Math.max(mostParts, parts ?? 0)
          mostAssemblyTime = Math.max(mostAssemblyTime, time ?? 0)
          lastAssemblyProgress = lastShipFrame.current
          if (!manualRecovery.current) setShipSlow(false)
        }
        ;(window as unknown as {__orbitaSpaceProgress?: unknown}).__orbitaSpaceProgress = {
          renderedFrames: data.renderedFrames, loadedParts: data.loadedParts,
          assemblyTime: data.assemblyTime, at: lastShipFrame.current,
        }
        return
      }
      if (data?.type === 'ORBITA_SPACE_RELEASED' && warpStarted.current) {
        markReleased()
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
        if (fallbackReported.current) return
        if (spacePainted.current) { prepareIsland(); return }
        spacePainted.current = true
        lastShipFrame.current = performance.now()
        setFailure(null)
        setShipSlow(false)
        prepareIsland()
      }
      if (data?.type === 'ORBITA_SPACE_PREPARE' && spacePainted.current && !fallbackReported.current) {
        prepareIsland()
      }
      if (data?.type === 'ORBITA_SPACE_RENDERER_FAILED') {
        // Preserve the actual failure for debugging. A slow render is not a
        // renderer error, and must never be reported as unsupported hardware.
        ;(window as unknown as {__orbitaSpaceFailure?: string}).__orbitaSpaceFailure = data.reason || 'unknown'
        failSpace(data.reason || 'Không khởi tạo được buồng lái.')
      }
      if (data?.type === 'ORBITA_SPACE_ENGAGE' && spacePainted.current && !engaged.current && !fallbackReported.current) {
        engaged.current = true
        prepareIsland()
        void audio.start()
      }
      if (data?.type === 'ORBITA_SPACE_WARP_COMPLETE' && engaged.current && !warpStarted.current) {
        warpComplete.current = true
        if (entry.current.ready) enterReadyIsland()
      }
    }
    window.addEventListener('message', onMessage)
    early?.replay(onMessage)
    // Background tabs can legitimately stop rendering. Give them a fresh
    // grace period on return rather than diagnosing suspension as a crash.
    const onVisibility = () => {
      const now = performance.now()
      if (document.hidden) {
        hiddenAt = now
      } else {
        if (hiddenAt) {
          const paused = Math.max(0, now - hiddenAt)
          started += paused
          lastAssemblyProgress += paused
          lastIslandProgress += paused
          if (islandRequestedAt.current) islandRequestedAt.current += paused
          if (recoveryDismissedUntil.current) recoveryDismissedUntil.current += paused
          hiddenAt = 0
        }
        lastShipFrame.current = now
        setShipStalled(false)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    // No percent is inferred from elapsed time, rAF ticks, or an unrelated
    // HEX/Colossus warmup. The island must actually render after Suspense
    // resolves and the spacecraft must have painted real WebGL content.
    const update = () => {
      const now = performance.now()
      const shipRendered = spacePainted.current
      const islandRendered = (window as unknown as {__orbitaIslandFirstPaint?:{status?:string}})
        .__orbitaIslandFirstPaint?.status === 'ready'
      setIslandReady(islandRendered)
      const ready = shipRendered && islandRendered && !failureRef.current &&
        !(window as unknown as {__orbitaIslandContextLost?:boolean}).__orbitaIslandContextLost
      if (warpComplete.current && ready && !warpStarted.current) enterReadyIsland()
      entry.current.ready = ready
      const status = failureRef.current ? 'ship-failed'
        : ready ? 'ready'
        : !shipRendered ? 'rendering-space'
        : !islandRequestedAt.current ? 'awaiting-request' : 'rendering-island'
      const prep=window as unknown as {
        __orbitaExhibitPrep?:{mounted:number;total:number}
        __orbitaSkyBake?:{status:string;done:number;total:number}
        __orbitaHexShaderPrep?:{setupStatus:string}
        __orbitaHexWarmSetup?:{phase:string;remaining?:number}
        __orbitaEntryShaders?:{status:string;preparedObjects:number;totalObjects:number}
        __orbitaIslandFirstPaint?:{status:string;goodFrames?:number}
      }
      const exhibits=prep.__orbitaExhibitPrep, sky=prep.__orbitaSkyBake
      const shaders=prep.__orbitaEntryShaders, paint=prep.__orbitaIslandFirstPaint
      const bounded=(value:number)=>Number.isFinite(value)?Math.max(0,Math.min(1,value)):0
      const exhibitFraction=exhibits?bounded(exhibits.mounted/exhibits.total):0
      const skyFraction=sky?.status==='ready'?1:sky?bounded(sky.done/(sky.total+1)):0
      const setupReady=prep.__orbitaHexShaderPrep?.setupStatus==='ready'
      // A timer is not evidence of failure. Real advancing CPU/GPU work
      // resets the stall clock, even when the rounded percent has not moved.
      const milestone=[exhibits?.mounted,sky?.status,sky?.done,prep.__orbitaHexWarmSetup?.phase,
        prep.__orbitaHexWarmSetup?.remaining,shaders?.status,shaders?.preparedObjects,paint?.status].join('|')
      if(milestone!==islandMilestone){islandMilestone=milestone;lastIslandProgress=now;setIslandTrouble(false)}
      const shaderFraction=shaders?.status==='ready'?1:
        shaders?.totalObjects?bounded(shaders.preparedObjects/shaders.totalObjects):
        paint?.status==='preparing-visible-quality'||paint?.status==='confirming-visible-quality'||islandRendered?1:0
      const paintFraction=islandRendered?1:paint?.status==='confirming-visible-quality'
        ?0.5+0.5*bounded((paint.goodFrames??0)/3):paint?.status==='preparing-visible-quality'?0.5:0
      // Weighted completed preparation work, not elapsed time, transfer bytes
      // or an ETA. Zero remaining distance requires the real ready frame.
      const measured=20*exhibitFraction+20*skyFraction+(setupReady?10:0)+35*shaderFraction+15*paintFraction
      completedProgress.current=Math.max(completedProgress.current,Math.min(99,measured))
      const progress=ready?100:Math.floor(completedProgress.current)
      const language=entryLanguageRef.current
      const stage=ready?entryText(language,'Sẵn sàng','Ready'):!shipRendered?entryText(language,'Đang mở buồng lái','Opening the cockpit'):
        !islandRequestedAt.current?entryText(language,'Đang tự chuẩn bị hòn đảo','Automatically preparing the island'):
        exhibitFraction<1?entryText(language,'Đang dựng các khu trải nghiệm','Preparing the exhibits'):
        skyFraction<1?entryText(language,'Đang chuẩn bị ánh sáng','Preparing the lighting'):
        !setupReady?entryText(language,'Đang chuẩn bị vật liệu','Preparing the materials'):
        shaderFraction<1?entryText(language,'Đang biên dịch hiệu ứng','Compiling the effects'):
        entryText(language,'Đang kiểm tra khung hình thật','Checking the rendered frames')
      ;(window as unknown as { __orbitaEntryGate?: unknown }).__orbitaEntryGate = {
        ready, progress, status,
        stage,progressKind:'preparation-milestones',
        shipRendered, islandReady: islandRendered, launchReady: ready, shipGpuReleased: released.current,
        loadingIsMeasured: true,
        shader: (window as unknown as {__orbitaHexShaderPrep?:{status?:string}})
          .__orbitaHexShaderPrep?.status ?? 'not-started',
        gpuPreparationIsNonBlocking: true,
      }
      frame.current?.contentWindow?.postMessage({
        type: 'ORBITA_SPACE_READY',
        ready, progress, status, stage,
      }, origin)

      // A long but advancing fabrication is normal, not a startup failure.
      // Offer optional recovery after 30s; expand it automatically only when
      // no part or assembly progress has occurred for 30s. A real failure
      // still uses the explicit error path above.
      if (!document.hidden && !shipRendered && !fallbackReported.current && now - started > 30000) {
        setShipWait(true)
        if (now - lastAssemblyProgress > 30000 && now > recoveryDismissedUntil.current) setShipSlow(true)
        setShipActive(lastShipFrame.current > 0 && now-lastShipFrame.current < 10000)
      }
      // An iframe may crash without onError. A missing heartbeat is not proof
      // of a crash, so offer recovery rather than claiming the renderer failed.
      // Do not run during warp, retirement, or normal background throttling.
      if (shipRendered && !retiring && !engaged.current && !failureRef.current &&
          document.visibilityState === 'visible' && lastShipFrame.current > 0 &&
          now-lastShipFrame.current > 45000 && now > recoveryDismissedUntil.current) {
        setShipStalled(true)
      }
      // If island loading fails, offer an actual retry, never a false 100%
      // or silently bypass the readiness gate.
      if (!document.hidden && !islandRendered && islandRequestedAt.current > 0 && now-islandRequestedAt.current>150000 && now-lastIslandProgress>45000) setIslandTrouble(true)
      if (islandRendered) setIslandTrouble(false)
    }
    const heartbeat = window.setInterval(update, 150)
    update()
    return () => {
      disposed = true
      cancelAnimationFrame(islandMountRaf)
      if(islandIdle) window.cancelIdleCallback(islandIdle)
      window.clearTimeout(islandTimer)
      if(!islandMounted.current && !fallbackRequested) islandRequestedAt.current=0
      window.clearInterval(heartbeat)
      window.removeEventListener('message', onMessage)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [attempt, onSpacePresented, enterReadyIsland, failSpace, onRetired, retiring, markReleased, onWarpReveal])

  useEffect(()=>{
    if(!retiring)return
    // Repeat in case the first handoff message raced a navigation. A crashed
    // iframe cannot acknowledge cleanup, so remove it after a bounded wait.
    frame.current?.contentWindow?.postMessage({type:'ORBITA_SPACE_RETIRE'},location.origin)
    const fallback=window.setTimeout(()=>onRetired?.(),10000)
    return ()=>window.clearTimeout(fallback)
  },[retiring,onRetired])

  // A key pressed before clicking the ship still targets the parent document.
  // Forward only this explicit cockpit command, never keys during island play.
  useEffect(()=>{
    if(retiring)return
    const key=(event:KeyboardEvent)=>{
      if(event.repeat||event.ctrlKey||event.metaKey||event.altKey||event.isComposing)return
      const target=event.target
      if(target instanceof HTMLElement && (target.isContentEditable || target.closest('input,textarea,select,button,a,[role="button"]')))return
      if(!spacePainted.current||engaged.current||failureRef.current)return
      const win=frame.current?.contentWindow
      if(!win)return
      if(event.code==='KeyE' || event.code==='KeyJ'){
        event.preventDefault()
        event.stopImmediatePropagation()
        win.postMessage({type:event.code==='KeyE'?'ORBITA_READING_TOGGLE':'ORBITA_HX9_ENTER'},location.origin)
        return
      }
      const cmd=event.code==='Digit0'?{cmd:'focus',value:'all'}:event.code==='Digit1'?{cmd:'focus',value:2}:event.code==='Digit2'?{cmd:'focus',value:0}:event.code==='Digit3'?{cmd:'focus',value:3}:event.code==='ArrowLeft'?{cmd:'step',value:-1}:event.code==='ArrowRight'?{cmd:'step',value:1}:event.code==='KeyH'?{cmd:'tour'}:event.code==='KeyL'?{cmd:'locale'}:null
      if(cmd){
        event.preventDefault()
        event.stopImmediatePropagation()
        win.postMessage({type:'ORBITA_COCKPIT_CMD',...cmd},location.origin)
      }
    }
    window.addEventListener('keydown',key,true)
    return ()=>window.removeEventListener('keydown',key,true)
  },[retiring])

  const requestFallback = () => {
    manualRecovery.current = true
    if (!fallbackRequested) {
      setFallbackRequested(true)
      islandRequestedAt.current = performance.now()
      // Give the error/retry UI two actual paints before allocating the
      // secondary island GPU context. This is scheduling, not fake progress.
      requestAnimationFrame(() => requestAnimationFrame(onSpaceUnavailable))
      return
    }
    if (islandReady) { enterReadyIsland() }
  }

  useEffect(() => {
    if (fallbackRequested && islandReady) enterReadyIsland()
  }, [fallbackRequested,islandReady,enterReadyIsland])

  const openBasicPortfolio = () => {
    const fallback = document.getElementById('orbita-fallback')
    if (!fallback) return
    frame.current?.contentWindow?.postMessage({type:'ORBITA_SPACE_RETIRE'},location.origin)
    early?.remove()
    document.body.classList.add('orbita-basic-portfolio')
    window.dispatchEvent(new Event('orbita-open-basic'))
    fallback.focus()
  }

  const retryShip = () => {
    if (islandMounted.current || warpStarted.current) { location.reload(); return }
    failureRef.current = null
    setFailure(null)
    setIslandTrouble(false)
    setShipSlow(false)
    setShipWait(false)
    manualRecovery.current = false
    recoveryDismissedUntil.current = 0
    setShipParts(null)
    setShipActive(false)
    setShipStalled(false)
    lastShipFrame.current = 0
    setFallbackRequested(false)
    ;(window as unknown as {__orbitaSpaceProgress?: unknown; __orbitaSpaceFailure?: string}).__orbitaSpaceProgress = undefined
    ;(window as unknown as {__orbitaSpaceFailure?: string}).__orbitaSpaceFailure = undefined
    fallbackReported.current = false
    spacePainted.current = false
    entry.current.ready = false
    completedProgress.current = 0
    engaged.current = false
    warpComplete.current = false
    islandRequestedAt.current = 0
    warpStarted.current = false
    early?.reset()
    setAttempt((n) => n + 1)
  }

  return <div data-orbita-space-entry="true" lang={entryLanguage}
    aria-hidden={retiring || undefined}
    style={retiring?{opacity:0,pointerEvents:'none'}:undefined}
    className={'absolute inset-0 z-30 overflow-hidden bg-[#02040a] text-white'+(early?' orbita-early-owned':'')}>
    {islandContextLost && !retiring && (
      <div role="status" style={{position:'absolute',inset:0,zIndex:65,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:12,background:'#02040a',pointerEvents:'auto',color:'#e5f3ff'}}>
        <p style={{fontSize:14}}>{t('Kết nối đồ họa của đảo bị mất.','The island graphics context was lost.')}</p>
        {(islandContextLost || islandTrouble) && <><button onClick={()=>location.reload()} style={BTN_PRIMARY}>{t('THỬ LẠI','RETRY')}</button><button onClick={openBasicPortfolio} style={BTN}>{t('HỒ SƠ CƠ BẢN','BASIC PORTFOLIO')}</button></>}
      </div>
    )}
    {!early && <iframe key={attempt} ref={frame}
      src={(() => {
        const query = new URLSearchParams(window.location.search)
        const shipQuery = new URLSearchParams()
        for (const key of ['hx9DiagnosticSpeed', 'shaderDebug', 'entryAsyncCompile', 'for', 'project', 'lang', 'deck', 'legacy']) {
          const value = query.get(key)
          if (value !== null) shipQuery.set(key, value)
        }
        return 'assets/immersive/index.html' + (shipQuery.size ? `?${shipQuery}` : '')
      })()}
      title="Buồng lái HX—9"
      aria-label={t("Buồng lái HX—9", "HX—9 cockpit")}
      className="absolute inset-0 h-full w-full border-0"
      allow="autoplay"
      onError={() => failSpace(t("Không tải được buồng lái không gian.", "The space cockpit could not load."))} />}
    {failure && (
      <div className="absolute inset-0 z-40 flex flex-col items-center justify-center text-center"
        style={{ background: '#02040a', padding: '0 24px', gap: 10 }}>
        <p className="text-base" style={{ color: 'rgba(255,255,255,0.9)' }}>{t("Buồng lái 3D gặp lỗi khi khởi động.", "The 3D cockpit could not start.")}</p>
        <p style={{ maxWidth: 420, fontSize: 13, lineHeight: 1.65, color: 'rgba(255,255,255,0.7)' }}>
          {t("Có thể thử lại, vào trực tiếp đảo 3D hoặc xem hồ sơ cơ bản.", "Try again, load the 3D island directly, or open the basic portfolio.")}
        </p>
        <details data-cockpit-failure-detail style={{maxWidth:640,width:'100%',fontSize:12,lineHeight:1.6,color:'#bad3df',overflowWrap:'anywhere'}}>
          <summary style={{cursor:'pointer'}}>{t('Chi tiết lỗi · ', 'Error details · ')}{failure.split(':')[0].replace(/[^a-zA-Z0-9-]/g,'').slice(0,48) || 'startup'}</summary>
          <pre style={{whiteSpace:'pre-wrap',textAlign:'left',padding:'12px 16px',background:'#10212b',borderRadius:8}}>{failure.replace(/data:[^\s)]+/g,'[inline module]').replace(/[\u0000-\u001f]/g,' ').slice(0,400)}</pre>
          <span>{t('Thông tin được giữ tại trình duyệt, không gửi đi. Bạn có thể gửi ảnh phần này để xác định đúng nguyên nhân.', 'This stays in your browser; nothing is sent. Share this detail to identify the actual cause.')}</span>
        </details>
        <div className="flex flex-wrap items-center justify-center gap-2" style={{ marginTop: 10 }}>
          <button onClick={requestFallback}
            disabled={fallbackRequested && !islandReady}
            style={{ ...BTN_PRIMARY, opacity: fallbackRequested && !islandReady ? 0.4 : 1 }}>
            {!fallbackRequested ? t("THỬ VÀO ĐẢO 3D", "TRY THE 3D ISLAND")
              : islandReady ? t("VÀO ĐẢO 3D", "ENTER THE 3D ISLAND") : t("ĐANG DỰNG ĐẢO", "PREPARING THE ISLAND")}
          </button>
          <button onClick={retryShip}
            style={{ ...BTN, border: '1px solid rgba(255,255,255,0.18)', color: 'rgba(255,255,255,0.72)' }}>
            {t("THỬ LẠI BẢN 3D", "RETRY 3D")}
          </button>
          {document.getElementById('orbita-fallback') && <button onClick={openBasicPortfolio} style={BTN}>{t("XEM HỒ SƠ CƠ BẢN", "OPEN BASIC PORTFOLIO")}</button>}
        </div>
      </div>
    )}
    {shipStalled && !failure && !retiring && (
      <div role="status" className="absolute inset-0 z-50 flex flex-col items-center justify-center text-center"
        style={{background:'#02040a',padding:'0 24px',gap:12}}>
        <p style={{fontSize:16,color:'#e5f3ff'}}>{t("Chưa nhận được khung hình từ buồng lái.", "No recent frames from the cockpit.")}</p>
        <p style={{maxWidth:420,fontSize:13,lineHeight:1.6,color:'rgba(255,255,255,.7)'}}>
          {t("Trang có thể đang bị quá tải hoặc tạm dừng. Bạn có thể chờ thêm, thử lại hoặc xem hồ sơ cơ bản.", "The page may be busy or paused. Keep waiting, retry, or open the basic portfolio.")}
        </p>
        <div style={{display:'flex',justifyContent:'center',gap:8,flexWrap:'wrap'}}>
          <button onClick={retryShip} style={BTN_PRIMARY}>{t("THỬ LẠI BẢN 3D", "RETRY 3D")}</button>
          <button onClick={() => { recoveryDismissedUntil.current=performance.now()+30000; setShipStalled(false) }} style={BTN}>{t("TIẾP TỤC CHỜ", "KEEP WAITING")}</button>
          {islandReady && <button onClick={enterReadyIsland} style={BTN}>{t("VÀO ĐẢO 3D", "ENTER THE 3D ISLAND")}</button>}
          {document.getElementById('orbita-fallback') && <button onClick={openBasicPortfolio} style={BTN}>{t("HỒ SƠ CƠ BẢN", "BASIC PORTFOLIO")}</button>}
        </div>
      </div>
    )}
    {shipWait && !shipSlow && !failure && !retiring && !spacePainted.current && (
      <button onClick={() => { manualRecovery.current = true; setShipSlow(true) }}
        style={{ ...BTN, position:'absolute', bottom:16, right:16, zIndex:40, padding:'7px 12px', fontSize:11, background:'rgba(4,9,18,.85)' }}>
        {t("TÙY CHỌN TẢI", "LOADING OPTIONS")}
      </button>
    )}
    {shipSlow && !islandTrouble && !failure && !retiring && !spacePainted.current && (
      <div role="status" style={{ position: 'absolute', bottom: 20, left: '50%', transform: 'translateX(-50%)', zIndex: 40, width: 'min(90vw, 520px)', padding: 14, borderRadius: 12, background: 'rgba(4,9,18,.92)', border: '1px solid rgba(127,220,255,.3)', textAlign: 'center' }}>
        <p style={{ margin: '0 0 10px', fontSize: 13, lineHeight: 1.5, color: '#d7eafa' }}>
          {t("Buồng lái đang chuẩn bị.", "The cockpit is still preparing.")} {' '}{shipActive ? t("Vừa nhận được khung hình mới.", "A new frame just arrived.") : t("Chưa nhận được khung hình gần đây.", "No recent frame has arrived.")}
          {shipParts !== null && t(' Đã chuẩn bị ' + shipParts + '/6 phần của buồng lái.', ' ' + shipParts + '/6 cockpit parts are ready.')}
          {' '}{t("Có thể tiếp tục chờ, thử lại hoặc vào đảo trực tiếp.", "Keep waiting, retry, or load the island directly.")}
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button onClick={requestFallback} disabled={fallbackRequested && !islandReady} style={{ ...BTN_PRIMARY, padding: '8px 14px', opacity: fallbackRequested && !islandReady ? 0.5 : 1 }}>
            {!fallbackRequested ? t("THỬ VÀO ĐẢO 3D", "TRY THE 3D ISLAND") : islandReady ? t("VÀO ĐẢO 3D", "ENTER THE 3D ISLAND") : t("ĐANG DỰNG ĐẢO", "PREPARING THE ISLAND")}
          </button>
          <button onClick={retryShip} style={{ ...BTN, padding: '8px 14px' }}>{t("THỬ LẠI", "RETRY")}</button>
          {!fallbackRequested && <button onClick={() => { manualRecovery.current = false; recoveryDismissedUntil.current = performance.now() + 30000; setShipSlow(false) }} style={{ ...BTN, padding: '8px 14px' }}>{t("TIẾP TỤC CHỜ", "KEEP WAITING")}</button>}
          {document.getElementById('orbita-fallback') && <button onClick={openBasicPortfolio} style={{ ...BTN, padding: '8px 14px' }}>{t("HỒ SƠ CƠ BẢN", "BASIC PORTFOLIO")}</button>}
        </div>
      </div>
    )}
    {/* The island can be ready before the cockpit has finished its own
        assembly, and the visitor used to have no way to stop waiting for the
        part he did not ask for. This appears only when the island has really
        painted, so it can never skip into an empty scene. */}
    {islandReady && !spacePainted.current && !failure && !retiring && !(shipSlow && fallbackRequested && !spacePainted.current) && (
      <div className="absolute z-40 flex flex-col items-center" style={{ bottom: 22, left: '50%', transform: 'translateX(-50%)', gap: 6 }}>
        <button onClick={enterReadyIsland}
          style={{ ...BTN_PRIMARY, padding: '11px 20px' }}>
          {t("VÀO ĐẢO NGAY", "ENTER THE ISLAND NOW")}
        </button>
        <span style={{ fontSize: 11, letterSpacing: '0.1em', color: 'rgba(255,255,255,0.55)' }}>
          {t("hòn đảo đã dựng xong · bỏ qua phần còn lại của buồng lái", "The island is ready. You can skip the rest of the cockpit sequence.")}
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
        <p>{t("Đảo 3D chưa dựng xong.", "The 3D island is not ready yet.")}</p>
        <div className="flex flex-wrap justify-center gap-2" style={{ marginTop: 10 }}>
          <button onClick={() => window.location.reload()}
            style={{ ...BTN, padding: '9px 16px', border: '1px solid rgba(255,255,255,0.25)', color: 'rgba(255,255,255,0.75)' }}>
            {t("THỬ LẠI BẢN 3D", "RETRY 3D")}
          </button>
          {document.getElementById('orbita-fallback') && <button onClick={openBasicPortfolio} style={{ ...BTN, padding: '9px 16px' }}>{t("HỒ SƠ CƠ BẢN", "BASIC PORTFOLIO")}</button>}
        </div>
      </div>
    )}
  </div>
}

function Minimap({ mark }: { mark?: string | null }) {
  const arrow = useRef<SVGGElement>(null)
  const guide = useRef<SVGLineElement>(null)
  const marked = mark ? EXHIBIT_LIST.find((e) => e.id === mark) : null
  useEffect(() => {
    let raf = 0
    const loop = () => {
      const a = arrow.current
      const x = (player.pos.x / DISC_R) * 48
      const z = (player.pos.z / DISC_R) * 48
      if (a) {
        a.setAttribute('transform', `translate(${x.toFixed(2)} ${z.toFixed(2)}) rotate(${((-player.yaw * 180) / Math.PI).toFixed(1)})`)
      }
      if (guide.current && marked) {
        guide.current.setAttribute('x1', x.toFixed(2))
        guide.current.setAttribute('y1', z.toFixed(2))
        guide.current.setAttribute('x2', ((marked.x / DISC_R) * 48).toFixed(2))
        guide.current.setAttribute('y2', ((marked.z / DISC_R) * 48).toFixed(2))
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [marked])
  return (
    <svg viewBox="-56 -56 112 112" className="h-32 w-32 sm:h-36 sm:w-36" style={{ filter: 'drop-shadow(0 12px 28px rgba(0,0,0,0.58))' }}>
      <defs>
        <radialGradient id="orb-fov-cone" cx="50%" cy="100%" r="100%">
          <stop offset="0%" stopColor="rgba(143,242,213,0.34)" />
          <stop offset="100%" stopColor="rgba(143,242,213,0)" />
        </radialGradient>
      </defs>
      <circle r="52" fill="rgba(5,13,22,0.82)" stroke="rgba(154,214,204,0.38)" strokeWidth="0.85" />
      <circle r="35" fill="none" stroke="rgba(154,214,204,0.16)" strokeWidth="0.45" strokeDasharray="1.6 2.4" />
      <circle r="17" fill="none" stroke="rgba(154,214,204,0.18)" strokeWidth="0.45" />
      <line x1="-50" y1="0" x2="50" y2="0" stroke="rgba(154,214,204,0.08)" strokeWidth="0.4" />
      <line x1="0" y1="-50" x2="0" y2="50" stroke="rgba(154,214,204,0.08)" strokeWidth="0.4" />
      {marked && (
        <line ref={guide} stroke={marked.color} strokeWidth="0.8" strokeDasharray="2 2" opacity="0.72" />
      )}
      {EXHIBIT_LIST.map((e) => (
        <g key={e.id}>
          <circle cx={(e.x / DISC_R) * 48} cy={(e.z / DISC_R) * 48} r={e.id === 'orb' ? 3.2 : 2.3} fill={e.color} opacity={0.95} />
          <circle cx={(e.x / DISC_R) * 48} cy={(e.z / DISC_R) * 48} r={e.id === 'orb' ? 5.6 : 4.2} fill="none" stroke={e.color} strokeWidth="0.45" opacity={0.4} />
          {e.id === mark && (
            <circle cx={(e.x / DISC_R) * 48} cy={(e.z / DISC_R) * 48} r={8.6} fill="none" stroke="#f5fcf9" strokeWidth={1.0} opacity={0.92} />
          )}
        </g>
      ))}
      <g ref={arrow}>
        <path d="M0 0 L-11 -22 A24 24 0 0 1 11 -22 Z" fill="url(#orb-fov-cone)" />
        <path d="M0 -4.8 L3.0 3.0 L0 1.4 L-3.0 3.0 Z" fill="#f6fcf9" stroke="rgba(2,8,14,0.7)" strokeWidth="0.45" />
      </g>
      <text y="-45.5" textAnchor="middle" fontSize="4.6" fill="rgba(218,242,235,0.68)" letterSpacing="1.2">
        N
      </text>
    </svg>
  )
}

function IslandIndex({ mark, onMark, onClose }: {
  mark: string | null
  onMark: (id: string) => void
  onClose: () => void
}) {
  return (
    <div style={PANEL_BOX} className="text-white">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 8, borderBottom: '1px solid rgba(154,214,204,0.18)' }}>
        <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.24em', color: '#8ff2d5' }}>MỤC LỤC TRIỂN LÃM</div>
        <button onClick={onClose} style={{ fontSize: 11, letterSpacing: '0.08em', color: 'rgba(220,238,234,0.72)', cursor: 'pointer', background: 'none', border: 0, padding: '2px 4px' }}>ĐÓNG ✕</button>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 8 }}>
        {EXHIBIT_LIST.map((e) => {
          const dist = Math.round(Math.hypot(e.x - player.pos.x, e.z - player.pos.z))
          const isMarked = e.id === mark
          return (
            <button
              key={e.id}
              onClick={() => { onMark(isMarked ? '' : e.id); }}
              style={{
                display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                padding: '7px 8px', borderRadius: 4, textAlign: 'left', fontSize: 12.5,
                cursor: 'pointer', border: 0,
                borderLeft: isMarked ? `2px solid ${e.color}` : '2px solid transparent',
                background: isMarked ? 'rgba(143,242,213,0.10)' : 'transparent',
                color: '#eef6f4',
              }}
            >
              <span style={{ width: 7, height: 7, borderRadius: 999, background: e.color, flexShrink: 0 }} />
              <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <span style={{ color: 'rgba(244,250,248,0.95)', fontWeight: isMarked ? 700 : 500 }}>{e.name}</span>
                <span style={{ fontSize: 10.5, color: 'rgba(186,214,210,0.58)' }}>{ISLAND_FACTS[e.id] ?? ''}</span>
              </span>
              <span style={{ marginLeft: 'auto', fontSize: 11, fontVariantNumeric: 'tabular-nums', color: isMarked ? e.color : 'rgba(200,224,220,0.5)', flexShrink: 0 }}>
                {dist}m
              </span>
            </button>
          )
        })}
      </div>
      <p style={{ marginTop: 9, paddingTop: 7, borderTop: '1px solid rgba(154,214,204,0.12)', fontSize: 10.5, lineHeight: 1.5, color: 'rgba(196,220,216,0.52)' }}>
        Chọn một công trình để kẻ hướng dẫn trên la bàn · Nhấn M để thu gọn.
      </p>
    </div>
  )
}

/** Only view activity wakes the reticle; hovering a rotating app does not.
 * DOM opacity updates avoid a React render on every mouse event/frame. */
function AimReticle({hover,panel}:{hover:boolean,panel:boolean}) {
  const ref=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    let frame=0,last=performance.now(),yaw=player.yaw,pitch=player.pitch
    const wake=()=>{last=performance.now();if(ref.current)ref.current.style.opacity='1'}
    const move=(event:PointerEvent)=>{if(event.movementX||event.movementY)wake()}
    const update=()=>{
      const now=performance.now()
      if(Math.abs(player.yaw-yaw)+Math.abs(player.pitch-pitch)>.00001){wake();yaw=player.yaw;pitch=player.pitch}
      if(ref.current)ref.current.style.opacity=String(Math.max(.12,1-Math.max(0,now-last-1600)/900))
      frame=requestAnimationFrame(update)
    }
    frame=requestAnimationFrame(update)
    window.addEventListener('pointerdown',wake)
    window.addEventListener('pointermove',move)
    return()=>{cancelAnimationFrame(frame);window.removeEventListener('pointerdown',wake);window.removeEventListener('pointermove',move)}
  },[])
  return <div ref={ref} data-world-reticle style={{position:'absolute',left:'50%',top:'50%',transform:'translate(-50%,-50%)',transition:'opacity 120ms ease',width:hover?30:panel?8:6,height:hover?30:panel?8:6,borderRadius:999,border:hover?'1.5px solid rgba(156,240,220,.95)':'1px solid rgba(242,250,248,.8)',background:hover?'rgba(143,242,213,.14)':'rgba(246,252,250,.85)',boxShadow:hover?'0 0 18px rgba(143,242,213,.45)':'0 0 6px rgba(0,0,0,.55)'}} />
}

function Hud() {
  const [indexOpen, setIndexOpen] = useState(false)
  const [mark, setMark] = useState<string | null>(null)
  const hover = useStore((s) => s.hover)
  const toast = useStore((s) => s.toast)
  const touch = useStore((s) => s.touch)
  const panel = useStore((s) => s.panel)
  const paused = useStore((s) => s.paused)
  const liveApp = useStore((s) => s.liveApp)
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
      const target=e.target
      if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || (target instanceof HTMLElement && (target.isContentEditable || target.closest('input,textarea,select,[role="textbox"]'))) || useStore.getState().paused) return
      if (e.code !== 'KeyM' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      const st = useStore.getState()
      if (st.phase !== 'playing' || st.panel || st.paused) return
      setIndexOpen((v) => !v)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  // Close the index on every immersive mode transition.
  useEffect(() => { if (!active) setIndexOpen(false) }, [active])

  return (
    <div className="pointer-events-none absolute inset-0 z-20 text-white">
      {/* Crosshair remains active while aiming at an anchored 3D EditorialDossier during locked look. */}
      {(active || Boolean(panel)) && !touch && !freeMouse && !paused && !focus && visit === 'out' && (
        <AimReticle hover={Boolean(hover)} panel={Boolean(panel)} />
      )}
      {/* Clear, quiet indicator only when desktop visitor is in free drag-look mode. */}
      {freeMouse && !touch && !paused && liveApp == null && visit === 'out' && (
        <button
          type="button"
          onClick={enableLockedLook}
          style={{
            position: 'absolute', top: 16, left: 16, pointerEvents: 'auto', cursor: 'pointer',
            padding: '7px 12px', borderRadius: 4, fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
            color: '#d8efe9', background: 'rgba(6,16,24,0.82)',
            border: '1px solid rgba(154,214,204,0.34)', borderLeft: '2px solid #8ff2d5',
            backdropFilter: 'blur(8px)',
          }}
        >
          KÉO CHUỘT ĐỂ NHÌN · BẬT KHÓA CHUỘT
        </button>
      )}
      {/* Brief feathered visual whisper paired with the live region below. */}
      {toast && !paused && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute', left: '50%', bottom: 26, transform: 'translateX(-50%)',
            padding: '8px 16px', borderRadius: 4, maxWidth: 'min(88vw, 460px)',
            textAlign: 'center', fontSize: 12.5, letterSpacing: '0.03em', color: '#eef7f5',
            background: 'linear-gradient(90deg, rgba(6,15,24,0.88), rgba(10,23,34,0.90), rgba(6,15,24,0.88))',
            borderLeft: '2px solid #8ff2d5', boxShadow: '0 10px 30px rgba(0,0,0,0.48)',
            pointerEvents: 'none', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}
        >
          {toast}
        </div>
      )}
      {/* SpatialHint is attached to the targeted object; keep its text for assistive technology. */}
      {active && hover && <span className="sr-only" role="status">{hover.label} {hover.hint}</span>}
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
      {active && (indexOpen || touch) && <div style={{ position:'absolute', top:16, right:16, pointerEvents:'none' }}>
        <button
          onClick={() => setIndexOpen((v) => !v)}
          className="block"
          style={{ pointerEvents: 'auto' }}
          aria-label="Mở mục lục đảo"
        >
          {indexOpen ? <Minimap mark={mark} /> : <span style={{ display:'grid', placeItems:'center', width:42, height:42, border:'1px solid #94c6d788', background:'#0b1926aa', borderRadius:4, fontSize:20 }}>⌖</span>}
          <span className="block text-center text-[10px] tracking-[0.25em] text-white/45" style={{ marginTop: 4 }}>
            {touch ? 'MỤC LỤC' : 'M · MỤC LỤC'}
          </span>
        </button>
      </div>}
      {active && indexOpen && (
        <IslandIndex mark={mark} onMark={setMark} onClose={() => setIndexOpen(false)} />
      )}
      <span className="sr-only">Di chuyển bằng W A S D; nhìn hoặc chạm để chọn; nhấn E hoặc click để mở hồ sơ.</span>
      <span className="sr-only" role="status" aria-live="polite">{toast}</span>
    </div>
  )
}

export function PanelView() {
  // The readable HTML alternative is focus-revealed for keyboard and assistive
  // users; the normal visual controls stay in the 3D scene.
  const id = useStore((s) => s.panel)
  const [reading, setReading] = useState(false)
  const {panel,selectedProject,setSelectedProject}=useDossierContent()
  useEffect(() => setReading(false), [id])
  if (!id||!panel) return null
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
      <button type="button" onFocus={() => setReading(true)} onClick={() => setReading(true)}
        style={{ position:'absolute', width:1, height:1, padding:0, overflow:'hidden', clipPath:'inset(50%)', whiteSpace:'nowrap' }}>
        Mở bản đọc hồ sơ có thể dùng bàn phím
      </button>
      {reading && <section aria-label={`Bản đọc ${panel.title}`} style={{ position:'absolute', top:16, left:16, width:'min(90vw, 480px)', maxHeight:'85vh', overflowY:'auto', pointerEvents:'auto', background:'#07111f', color:'#f6faff', padding:22, borderRadius:14, border:`1px solid ${panel.accent}`, boxShadow:'0 8px 28px #000a', fontFamily:'system-ui, sans-serif' }}>
        {selectedProject && <button type="button" onClick={()=>setSelectedProject(null)} style={BTN}>← Danh mục</button>}
        <p style={{ color:panel.accent }}>{panel.kicker}</p>
        <h2>{panel.title}</h2><p>{panel.subtitle}</p>
        {panel.body.map((text,i) => <p key={i}>{text}</p>)}
        <ul>{panel.stats.map((stat,i) => <li key={i}><strong>{stat.v}</strong> {stat.k}</li>)}</ul>
        {panel.action && <p><a href={panel.action.url} target="_blank" rel="noopener noreferrer" style={{color:panel.accent}}>{panel.action.label}</a></p>}
        <h3>KHÁM PHÁ</h3>
        <ul>{panel.items.map((item,i) => <li key={i} style={{marginBottom:10}}>
          {item.projectId ? <button type="button" onClick={()=>setSelectedProject(item.projectId!)} style={{...BTN,color:panel.accent}}>{item.name} →</button> : item.url ? <a href={item.url} target="_blank" rel="noopener noreferrer" style={{color:panel.accent}}>{item.name}</a> : <strong>{item.name}</strong>}
          {' · '}{item.meta}{item.desc && ` · ${item.desc}`}
        </li>)}</ul>
        <button type="button" onClick={() => setReading(false)} style={{ ...BTN, background:'#142a39' }}>ẨN BẢN ĐỌC</button>
      </section>}
      <button type="button" className="sr-only" onFocus={() => setReading(true)} onClick={() => closePanel(true)}>Đóng hồ sơ (Esc hoặc E)</button>
    </div>
  )
}

function Paused() {
  const paused = useStore((s) => s.paused)
  const panel = useStore((s) => s.panel)
  const phase = useStore((s) => s.phase)
  if (!paused || panel || phase !== 'playing') return null
  return (
    <div
      className="absolute inset-0 z-30 flex cursor-pointer items-center justify-center text-white"
      style={{ background: 'radial-gradient(ellipse at center, rgba(6,14,24,0.68), rgba(2,5,11,0.84))', backdropFilter: 'blur(8px)' }}
      onClick={resumeGame}
    >
      <div
        className="text-center"
        style={{
          padding: '30px 38px', maxWidth: 'min(90vw, 480px)',
          borderLeft: '2px solid rgba(143,242,213,0.82)',
          background: 'linear-gradient(155deg, rgba(11,24,34,0.86), rgba(4,10,18,0.92))',
          boxShadow: '0 26px 68px rgba(0,0,0,0.58)',
        }}
      >
        <div style={{ fontSize: 10.5, letterSpacing: '0.28em', color: '#8ff2d5', fontWeight: 700 }}>MENNIVERSE  /  TẠM DỪNG</div>
        <div className="font-display text-4xl font-bold" style={{ marginTop: 8, color: '#f5fbf9' }}>Sẵn sàng tiếp tục</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 22 }}>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); resumeGame() }}
            style={{ ...BTN_PRIMARY, borderColor: '#8ff2d5', background: 'rgba(143,242,213,0.16)', color: '#effcf8', borderRadius: 4, padding: '11px 22px' }}
          >
            TIẾP TỤC · KHÓA CHUỘT
          </button>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); enableFreeLook() }}
            style={{ ...BTN, borderColor: 'rgba(204,228,224,0.32)', color: 'rgba(228,242,239,0.86)', borderRadius: 4, padding: '11px 18px' }}
          >
            KÉO CHUỘT ĐỂ NHÌN
          </button>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 7, marginTop: 22, fontSize: 11, color: 'rgba(208,228,224,0.62)' }}>
          <Kbd>W</Kbd><Kbd>A</Kbd><Kbd>S</Kbd><Kbd>D</Kbd><span>di chuyển</span>
          <span>·</span><Kbd>E</Kbd><span>mở / đóng hồ sơ</span>
          <span>·</span><Kbd>M</Kbd><span>bản đồ</span>
          <span>·</span><Kbd>I</Kbd><span>giới thiệu</span>
          <span>·</span><Kbd>U</Kbd><span>âm thanh</span>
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
  const liveApp = useStore((s) => s.liveApp)
  const paused = useStore((s) => s.paused)
  const focus = useShow((s) => s.focus)
  const visit = useOrbVisit((s) => s.mode)
  const active = touch && phase === 'playing' && !panel && !paused && liveApp == null && !focus && visit === 'out'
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
    <div className="absolute inset-0 z-30 select-none" style={{pointerEvents:'none'}}>
      <div
        className="absolute bottom-8 left-6 h-32 w-32 rounded-full border border-white/25 bg-white/5 backdrop-blur-sm"
        style={{ touchAction: 'none', pointerEvents:'auto' }}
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
      <div className="absolute bottom-10 right-6 flex flex-col gap-3" style={{pointerEvents:'auto'}}>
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

export function Overlay({ onSpacePresented, onSpaceUnavailable, directIsland=false }: SpaceEntryCallbacks) {
  const [handoffFlash, setHandoffFlash] = useState(false)
  const [shipRetained,setShipRetained] = useState(true)
  const retireShip = useCallback(()=>{(window as unknown as {__orbitaEarlyShip?:{remove:()=>void}}).__orbitaEarlyShip?.remove();setShipRetained(false)},[])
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
      {!directIsland && (phase === 'intro' || shipRetained) &&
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
