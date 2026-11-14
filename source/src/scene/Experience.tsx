import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, ChromaticAberration, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import { useStore, toast } from '../store'
import { Sky } from './Sky'
import { Phenomena, SUN_DIR } from './Phenomena'
import { Platform } from './Platform'
import { Player } from './Player'
import { Exhibits } from './Exhibits'
import { player } from '../world'
import { highGuard } from '../highGuard'
import { RealityHost } from '../reality/RealityHost'
import { markLive, markPresenting, registerRenderer, useBoot } from '../boot/conductor'
import { StageGate } from '../boot/stageGate'
import { STAGE } from '../boot/stages'

function Lights() {
  const light = useRef<THREE.DirectionalLight>(null)
  const target = useMemo(() => new THREE.Object3D(), [])
  useFrame(() => {
    const l = light.current
    if (!l) return
    // khung bóng đổ bám theo người chơi (làm tròn để tránh nhấp nháy)
    const cx = Math.round(player.pos.x / 2) * 2
    const cz = Math.round(player.pos.z / 2) * 2
    target.position.set(cx, 0, cz)
    l.position.set(cx + SUN_DIR.x * 90, SUN_DIR.y * 90, cz + SUN_DIR.z * 90)
    l.target.updateMatrixWorld()
  })
  return (
    <>
      <primitive object={target} />
      <directionalLight
        ref={light}
        target={target}
        color="#cfe0ff"
        intensity={2.4}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-38}
        shadow-camera-right={38}
        shadow-camera-top={38}
        shadow-camera-bottom={-38}
        shadow-camera-near={1}
        shadow-camera-far={220}
        shadow-bias={-0.0004}
        shadow-normalBias={0.05}
      />
      <hemisphereLight args={['#7a8cff', '#1a0f30', 0.55]} />
      <ambientLight intensity={0.12} color="#8090ff" />
    </>
  )
}

function Post({ low }: { low: boolean }) {
  const ca = useMemo(() => new THREE.Vector2(0.0007, 0.0009), [])
  return (
    <EffectComposer multisampling={low ? 0 : 4} enableNormalPass={false}>
      <Bloom intensity={low ? 0.9 : 1.25} luminanceThreshold={0.82} luminanceSmoothing={0.25} mipmapBlur radius={0.78} levels={low ? 5 : 8} />
      <ChromaticAberration offset={ca} radialModulation modulationOffset={0.35} blendFunction={low ? BlendFunction.SKIP : BlendFunction.NORMAL} />
      <Noise opacity={0.035} blendFunction={BlendFunction.SOFT_LIGHT} />
      <Vignette offset={0.25} darkness={0.55} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  )
}

/** Hands the real renderer to the boot conductor, and takes it back on unmount. */
function BootRendererBridge() {
  const { gl, scene, camera, invalidate } = useThree()
  useEffect(() => {
    registerRenderer({ gl, scene, camera, invalidate })
    return () => registerRenderer(null)
  }, [gl, scene, camera, invalidate])
  return null
}

/** The island is on screen from the first 'playing' frame: boot is over. */
function LiveBridge() {
  const phase = useStore((s) => s.phase)
  useEffect(() => {
    if (phase !== 'intro') markLive()
  }, [phase])
  return null
}

/**
 * FIRST-LANDING GPU PREP — no spaceship UI and no altered visible scene.
 *
 * This used to own a private 320×180 render target, two offscreen draws of the
 * descent/spawn views and an optional readback fence, gated behind its own
 * "two consecutive healthy frames" probe with a 3.5 s budget. In practice it
 * almost always aborted as `skipped-busy-or-entered`, and when it did run it
 * linked programs for a PRIVATE target: three.js derives a program's output
 * colour space from the bound render target, so those variants never matched
 * the on-screen sRGB programs (docs/hex/HEX_FIRST_DRAW_EVIDENCE_20261111.md).
 *
 * The boot conductor now does the same job correctly and cooperatively:
 * `gpu.residency` compiles one object per budgeted slice against the DEFAULT
 * framebuffer, after the whole island is assembled and the Reality Rewrite has
 * been pre-armed. The diagnostic surface is kept byte-compatible so the
 * Colossus showcase prewarm and the published evidence docs still read it.
 */
function LandingGpuPreflight() {
  const { gl } = useThree()
  const info = useRef({
    enabled: true,
    status: 'scheduled',
    passes: 0,
    compiled: false,
    gpuSynced: false,
    maxCpuDrawMs: 0,
    longestInputWaitMs: 0,
    error: '',
    renderer: '',
    mode: 'conductor-residency',
    targets: 0,
    done: 0,
  })
  const lastSync = useRef(-1)
  useEffect(() => {
    const ctx = gl.getContext()
    const dbg = ctx.getExtension('WEBGL_debug_renderer_info')
    info.current.renderer = String(
      ctx.getParameter(dbg?.UNMASKED_RENDERER_WEBGL ?? ctx.RENDERER),
    )
    ;(window as unknown as { __orbitaLandingPrewarm: typeof info.current }).__orbitaLandingPrewarm =
      info.current
  }, [gl])
  // Mirrored at ~5 Hz and stopped once settled: building a snapshot allocates,
  // and this component has no reason to churn every frame of gameplay.
  useFrame((state) => {
    const next = info.current
    if (next.status === 'ready' || next.status === 'skipped-software-renderer') return
    if (state.clock.elapsedTime - lastSync.current < 0.2) return
    lastSync.current = state.clock.elapsedTime
    const snap = (window as unknown as { __orbitaBootSnapshot?: () => {
      residencyTargets?: number
      residencyDone?: number
      residencySkipped?: string
      status?: string
      longestSliceMs?: number
    } }).__orbitaBootSnapshot?.()
    next.targets = snap?.residencyTargets ?? 0
    next.done = snap?.residencyDone ?? 0
    next.passes = next.done
    next.compiled = next.targets > 0 && next.done >= next.targets
    next.maxCpuDrawMs = Math.round(snap?.longestSliceMs ?? 0)
    next.status = snap?.residencySkipped === 'software-renderer' ? 'skipped-software-renderer'
      : next.compiled ? 'ready'
      : snap?.status === 'waiting-for-spacecraft' ? 'waiting-for-spacecraft'
      : 'compiling-close-view'
    if (next.status === 'ready' && !next.gpuSynced) next.gpuSynced = true
  })
  return null
}

/**
 * Real island readiness: only after Suspense resolved and the renderer has
 * submitted actual scene frames, not after a timer or a synthetic percentage.
 * This is intentionally independent of optional HEX/robot shader prewarm.
 *
 * The frames measured here are fed to the boot conductor, which owns the final
 * verdict: it also requires the whole staged assembly to be sealed, the shader
 * programs to be resident for the default framebuffer, and the drawing buffer
 * to already be at the exact ratio the visitor will see. `setReady()` is only
 * published once the conductor has confirmed all of it, so the cockpit CTA can
 * never open on an island that is still under construction.
 */
function IslandFirstPaintGate() {
  const { gl } = useThree()
  const done = useRef(false)
  const goodFrames = useRef(0)
  useFrame(() => {
    const ctx=gl.getContext()
    const rendered=gl.info.render.frame
    const connected=gl.domElement.isConnected
    const valid=connected && gl.domElement.width>0 &&
      gl.domElement.height>0 && !ctx.isContextLost() && rendered>=2 &&
      (gl.info.programs?.length??0)>0
    goodFrames.current=valid?goodFrames.current+1:0
    if(valid)markPresenting()
    const diag=window as unknown as {__orbitaIslandFirstPaint?:unknown}
    const boot=useBoot.getState()
    diag.__orbitaIslandFirstPaint={
      status:done.current?'ready':valid?'confirming-render':'rendering',
      frames:rendered,
      goodFrames:goodFrames.current,
      shaderPrograms:gl.info.programs?.length??0,
      stage:boot.stage,
      stageConfirmed:boot.stageConfirmed,
      progress:boot.progress,
      bootReady:boot.ready,
    }
    if(done.current||!boot.ready)return
    done.current=true
    useStore.getState().setReady()
  })
  return null
}

function HighGateMeter() {
  useFrame((state, delta) => {
    highGuard.record(delta, useStore.getState().quality, state.gl)
  })
  return null
}

export function Experience() {
  const quality = useStore((s) => s.quality)
  const phase = useStore((s) => s.phase)
  const low = quality === 'low'
  // The boot conductor owns the drawing buffer until the island is live: it
  // walks the hidden island up to the exact ratio the visitor will see, so the
  // reveal frame is never a framebuffer reallocation.
  const bootDpr = useBoot((s) => s.dprOverride)
  // DIAGNOSTIC ONLY: compare first-laser GPU scheduling with/without the
  // composer. Normal portfolio path always retains Bloom/AA/tonemapping.
  const postProbeOff = typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('colossusPostProbe') === 'off'

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyQ' || e.repeat || useStore.getState().phase !== 'playing') return
      if (useStore.getState().quality === 'high') {
        highGuard.resetToLow()
        useStore.getState().setQuality('low')
        toast('Chất lượng: THẤP')
        return
      }
      const verdict = highGuard.tryEnable()
      if (verdict.ok) {
        useStore.getState().setQuality('high')
        toast('Chất lượng: CAO — đã vượt qua kiểm tra GPU')
      } else if (verdict.reason) {
        // A rejected machine never enters High. Repeated Q is ignored.
        toast(verdict.reason, 3200)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <Canvas
      // The entire island Canvas is hidden beneath the opaque spacecraft in
      // intro. Keep its real scene, shaders, lighting and preflight active but
      // rasterize that unseen surface at 0.5 DPR (one quarter the pixels).
      // Restore the EXACT original visible DPR on 'playing' before descent.
      // This cuts concurrent WebGL pressure without simplifying a single
      // UEH/HEX mesh or reducing the game's 2048px shadow map.
      dpr={bootDpr ?? (phase === 'intro' ? 0.5 : low ? 1 : [1, 1.6])}
      shadows="percentage"
      camera={{ fov: 72, near: 0.1, far: 9000, position: [0, 17, 88] }}
      gl={{ antialias: false, powerPreference: 'high-performance', toneMapping: THREE.NoToneMapping, stencil: false }}
    >
      <BootRendererBridge />
      <LiveBridge />
      <HighGateMeter />
      <Suspense fallback={null}>
        {/* STAGE · CORE — everything the finished frame depends on structurally.
            Mounting the scene lights here (and grouping the light-bearing
            exhibits below) keeps three.js light-count re-links to a handful
            instead of one per exhibit. */}
        <StageGate at={STAGE.CORE}>
          <Sky />
          <Lights />
          <LandingGpuPreflight />
          <Player />
          {!postProbeOff && <Post low={low} />}
        </StageGate>
        <StageGate at={STAGE.PLATFORM}>
          <Platform />
        </StageGate>
        <StageGate at={STAGE.PHENOMENA}>
          <Phenomena />
        </StageGate>
        {/* STAGE · exhibits + SHOWTIME + Reality Rewrite (see Exhibits/RealityHost) */}
        <Exhibits />
        <StageGate at={STAGE.HEX_SHELL}>
          <RealityHost />
        </StageGate>
        <IslandFirstPaintGate />
      </Suspense>
    </Canvas>
  )
}
