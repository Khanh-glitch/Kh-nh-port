import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { Bloom, ChromaticAberration, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, ToneMappingMode, Effect, EffectAttribute } from 'postprocessing'
import * as THREE from 'three'
import { useStore, toast } from '../store'
import { Sky } from './Sky'
import { Phenomena, SUN_DIR } from './Phenomena'
import { Platform } from './Platform'
import { Player } from './Player'
import { OrbSpace } from './orbSpace'
import { useOrbVisit } from './orbVisit'
import { useShow } from '../stage/showState'
import { Exhibits } from './Exhibits'
import { player } from '../world'
import { SPAWN, EYE } from '../layout'
import { highGuard } from '../highGuard'
import { perfLadder, RUNG_CONCESSIONS, type PerfRung } from '../perfLadder'
import { RealityHost } from '../reality/RealityHost'
import { PANELS, type PanelContent, type PanelId } from '../content'
import { closePanel, requestLock } from './Player'
import { Hit } from './Hit'
import { openExternal, NGAY_MAI_CUE, NGAY_MAI_VIDEO_ID, HEX_MAIN_STAGE_VIDEO_SRC } from '../layout'
import { loadYouTubeAPI, type YTPlayer } from '../stage/showState'
import { useReality } from '../reality/state'
import { music } from '../reality/music'
import { audio } from '../audio'
import { campusVideo } from '../reality/kit'
import { FONT } from '../gfx'
import { EXHIBITS } from '../layout'
import { SPATIAL_FONT } from './Label'
import { isLiveSdfText } from './prewarm-materials'

function Lights({ shadowEdge = 2048 }: { shadowEdge?: 2048 | 1024 }) {
  const light = useRef<THREE.DirectionalLight>(null)
  const target = useMemo(() => new THREE.Object3D(), [])
  useEffect(() => {
    const l = light.current
    if (!l || l.shadow.mapSize.x === shadowEdge) return
    l.shadow.mapSize.set(shadowEdge, shadowEdge)
    l.shadow.map?.dispose()
    l.shadow.map = null
  }, [shadowEdge])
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

// YouTube is cross-origin and cannot be sampled as a WebGL texture. Instead,
// keep the official iframe *behind* the canvas and punch through exactly where
// the existing scene depth buffer contains the campus screen. Foreground
// opaque geometry, including its alpha-tested holes, stays in front of it.
class HexDepthPortalEffect extends Effect {
  constructor(camera: THREE.Camera) {
    const inverseStage = new THREE.Matrix4().compose(
      new THREE.Vector3(EXHIBITS.stage.x, 0, EXHIBITS.stage.z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), EXHIBITS.stage.rotY),
      new THREE.Vector3(1, 1, 1),
    ).invert()
    super('HexDepthPortal', `
      uniform mat4 portalProjectionInverse;
      uniform mat4 portalCameraWorld;
      uniform mat4 portalStageInverse;
      void mainImage(const in vec4 color, const in vec2 uv, const in float depth, out vec4 result) {
        vec4 view = portalProjectionInverse * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
        vec4 local = portalStageInverse * portalCameraWorld * vec4(view.xyz / view.w, 1.0);
        bool onScreen = depth < 1.0 && abs(local.z + 3.52) < 0.015
          && abs(local.x) < 4.8 && abs(local.y - 4.4) < 2.7;
        result = onScreen ? vec4(0.0) : color;
      }`, {
      blendFunction: BlendFunction.SRC,
      attributes: EffectAttribute.DEPTH,
      uniforms: new Map([
        ['portalProjectionInverse', new THREE.Uniform(camera.projectionMatrixInverse)],
        ['portalCameraWorld', new THREE.Uniform(camera.matrixWorld)],
        ['portalStageInverse', new THREE.Uniform(inverseStage)],
      ]),
    })
  }
}

const officialYoutubeMode = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('hexOfficialYoutube') === '1'

function Post({ low, filmPasses = true, bloomLevels, portalOnly = false }: { low: boolean; filmPasses?: boolean; bloomLevels?: number; portalOnly?: boolean }) {
  const { camera } = useThree()
  const phase = useReality(s => s.phase)
  const track = useReality(s => s.track)
  const portal = useMemo(() => new HexDepthPortalEffect(camera), [camera])
  useEffect(() => () => portal.dispose(), [portal])
  const showPortal = officialYoutubeMode && track === 'ngay-mai' && (phase === 'sweep' || phase === 'active')
  const ca = useMemo(() => new THREE.Vector2(0.0007, 0.0009), [])
  if (portalOnly && !showPortal) return null
  return (
    <EffectComposer multisampling={portalOnly || low ? 0 : 4} enableNormalPass={false}>
      {!portalOnly && <Bloom intensity={low ? 0.9 : 1.25} luminanceThreshold={0.82} luminanceSmoothing={0.25} mipmapBlur radius={0.78} levels={bloomLevels ?? (low ? 5 : 8)} />}
      {!portalOnly && <ChromaticAberration offset={ca} radialModulation modulationOffset={0.35} blendFunction={low ? BlendFunction.SKIP : BlendFunction.NORMAL} />}
      {!portalOnly && filmPasses && <Noise opacity={0.035} blendFunction={BlendFunction.SOFT_LIGHT} />}
      {!portalOnly && filmPasses && <Vignette offset={0.25} darkness={0.55} />}
      {!portalOnly && <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />}
      {showPortal && <primitive object={portal} />}
    </EffectComposer>
  )
}


/**
 * FIRST-LANDING GPU PREP — no spaceship UI and no altered visible scene.
 *
 * The public intro camera orbits at radius 88. On "BƯỚC VÀO", the camera
 * crosses previously unseen close-up geometry and world shadows. Render
 * those ACTUAL source meshes from the descent and spawn camera positions
 * into a private target while the intro remains open. Keep shader programs,
 * VAOs and textures resident; force a GPU fence, then let Colossus prewarm.
 *
 * Every render owns its private camera; no live sun/actor transform changes.
 * Reusing this subsystem from the user's existing spaceship prototype will
 * require NO recreation of ORBITA's models or quality settings.
 */
function LandingGpuPreflight() {
  const {gl,scene}=useThree()
  useLayoutEffect(()=>{
    const enabled=new URLSearchParams(location.search).get('landingGpuPreflight')!=='off'
    const info={
      enabled,status:enabled?'scheduled':'disabled',passes:0,
      compiled:false,gpuSynced:false,maxCpuDrawMs:0,
      longestInputWaitMs:0,error:'',renderer:'',
    }
    ;(window as unknown as {__orbitaLandingPrewarm:typeof info}).__orbitaLandingPrewarm=info
    if(!enabled)return
    let disposed=false
    let timer=0
    const target=new THREE.WebGLRenderTarget(320,180,{depthBuffer:true,stencilBuffer:false})
    target.texture.colorSpace=gl.outputColorSpace
    const withTarget=(fn:()=>void)=>{
      const oldTarget=gl.getRenderTarget()
      const viewport=gl.getViewport(new THREE.Vector4()).clone()
      const scissor=gl.getScissor(new THREE.Vector4()).clone()
      const test=gl.getScissorTest()
      const xr=gl.xr.enabled
      const clear=gl.autoClear
      try{
        gl.xr.enabled=false
        gl.autoClear=true
        gl.setRenderTarget(target)
        gl.setViewport(0,0,320,180)
        gl.setScissorTest(false)
        fn()
      } finally {
        gl.setRenderTarget(oldTarget)
        gl.setViewport(viewport)
        gl.setScissor(scissor)
        gl.setScissorTest(test)
        gl.xr.enabled=xr
        gl.autoClear=clear
      }
    }
    const cancelled=()=>disposed||useStore.getState().phase!=='intro'
    const healthyPaint=async()=>{
      let previous=0,consecutive=0
      const started=performance.now()
      while(!cancelled()){
        const t=await new Promise<number>(resolve=>requestAnimationFrame(resolve))
        const dt=previous?t-previous:0
        previous=t
        await new Promise<void>(resolve=>window.setTimeout(resolve,0))
        if(cancelled())return false
        const pending=(navigator as Navigator & {
          scheduling?:{isInputPending?:()=>boolean}
        }).scheduling?.isInputPending?.()??false
        const healthy=document.visibilityState==='visible'&&!pending&&dt>0&&dt<100
        consecutive=healthy?consecutive+1:0
        if(consecutive>=2){
          info.longestInputWaitMs=Math.max(info.longestInputWaitMs,
            Math.round(performance.now()-started))
          return true
        }
        if(performance.now()-started>3500)return false
      }
      return false
    }
    const makeCamera=(descent:boolean)=>{
      const cam=new THREE.PerspectiveCamera(72,320/180,.1,9000)
      if(descent){
        cam.position.set(SPAWN.x,24,SPAWN.z+34)
        cam.lookAt(0,4,0)
      }else{
        cam.position.copy(player.pos)
        cam.position.y=EYE
        cam.rotation.set(player.pitch,player.yaw,0,'YXZ')
      }
      cam.updateMatrixWorld(true)
      return cam
    }
    const work=async()=>{
      try{
        info.status='waiting-for-healthy-frame'
        if(!await healthyPaint()){info.status='skipped-busy-or-entered';return}
        const ctx=gl.getContext()
        const dbg=ctx.getExtension('WEBGL_debug_renderer_info')
        info.renderer=String(ctx.getParameter(dbg?.UNMASKED_RENDERER_WEBGL??ctx.RENDERER))
        // An already overloaded software renderer should not have more
        // first-visit work piled onto it. It remains fully functional.
        if(/SwiftShader|Software|llvmpipe/i.test(info.renderer)){
          info.status='skipped-software-renderer'
          return
        }
        const cameras=[makeCamera(true),makeCamera(false)]
        info.status='compiling-close-view'
        await gl.compileAsync(scene,cameras[1])
        info.compiled=true
        for(const camera of cameras){
          info.status=info.passes===0?'preparing-descent':'preparing-spawn'
          if(!await healthyPaint()){info.status='skipped-busy-or-entered';return}
          const start=performance.now()
          withTarget(()=>{gl.clear(true,true,false);gl.render(scene,camera)})
          info.passes++
          info.maxCpuDrawMs=Math.max(info.maxCpuDrawMs,Math.round(performance.now()-start))
        }
        if(cancelled()){info.status='skipped-entered';return}
        // Async readback of the final privately rendered frame proves that
        // previous geometry/shadow commands were GPU-scheduled and completed.
        if(typeof gl.readRenderTargetPixelsAsync==='function'){
          info.status='gpu-pending'
          let fence:Promise<unknown>=Promise.resolve()
          withTarget(()=>{fence=gl.readRenderTargetPixelsAsync(target,0,0,1,1,new Uint8Array(4))})
          await fence
          info.gpuSynced=true
          info.status='ready'
        }else{
          gl.getContext().flush()
          info.status='submitted-no-fence'
        }
      }catch(e){
        info.error=String(e)
        info.status='failed'
        console.warn('[ORBITA] first-landing GPU preflight failed; original scene intact',e)
      }finally{
        target.dispose()
      }
    }
    timer=window.setTimeout(()=>{void work()},0)
    return()=>{
      disposed=true
      clearTimeout(timer)
      if(info.status!=='ready'&&info.status!=='failed')info.status='cancelled'
      target.dispose()
    }
  },[gl,scene])
  return null
}

/**
 * Real island readiness: only after Suspense resolved and the renderer has
 * submitted actual scene frames, not after a timer or a synthetic percentage.
 * This is intentionally independent of optional HEX/robot shader prewarm.
 */
/**
 * A second full-speed WebGL render loop behind HX-9 burns GPU budget while
 * providing no visible pixels. Keep every island object and quality setting:
 * submit only the preparation frames actually needed, at an adaptive cadence.
 * Returning to "playing" restores the original unconstrained render loop.
 */
// Stop the island's render loop while the browser tab is hidden, but keep the
// actual scene and user state mounted. R3F's setFrameloop resets its Clock;
// preserve elapsed time explicitly so returning doesn't jump animations or
// feed a background-sized delta into physics.
function TabVisibilityRender({ mode }: { mode: 'demand' | 'always' }) {
  const { clock, setFrameloop, invalidate } = useThree()
  const probe = useRef({state:'active', mode, frames:0, elapsed:0, resumedAtElapsed:0})
  const probing = new URLSearchParams(window.location.search).get('tabVisibilityProbe') === '1'
  useFrame(() => {
    if (probing) { probe.current.frames++; probe.current.elapsed=clock.elapsedTime }
  })
  useEffect(() => {
    probe.current.mode = mode
    if (probing) (window as unknown as {__orbitaTabVisibility?:typeof probe.current}).__orbitaTabVisibility=probe.current
    let suspended = false
    let elapsed = 0
    const sync = () => {
      if (document.hidden && !suspended) {
        elapsed = clock.elapsedTime
        setFrameloop('never')
        clock.elapsedTime = elapsed
        suspended = true
        if (probing) { probe.current.state='hidden'; probe.current.elapsed=elapsed }
      } else if (!document.hidden && suspended) {
        setFrameloop(mode)
        clock.elapsedTime = elapsed
        clock.oldTime = performance.now()
        suspended = false
        if (probing) { probe.current.state='active'; probe.current.elapsed=elapsed; probe.current.resumedAtElapsed=elapsed }
        invalidate()
      }
    }
    document.addEventListener('visibilitychange', sync)
    sync()
    return () => {
      document.removeEventListener('visibilitychange', sync)
      if (probing) delete (window as unknown as {__orbitaTabVisibility?:unknown}).__orbitaTabVisibility
    }
  }, [clock, setFrameloop, invalidate, mode, probing])
  return null
}

function HiddenIslandScheduler({ preparing }: { preparing: boolean }) {
  const invalidate = useThree(state => state.invalidate)
  useEffect(() => {
    if (!preparing) {
      ;(window as unknown as {__orbitaHiddenRenderBudget?:unknown})
        .__orbitaHiddenRenderBudget = {status:'suspended'}
      return
    }
    let cancelled = false
    let handle = 0
    let ticks = 0
    let last = 0
    let maxDelay = 0
    const tick = () => {
      if (cancelled) return
      const now = performance.now()
      if (document.hidden) {
        last = 0
        handle = window.setTimeout(tick, 500)
        return
      }
      if (last) maxDelay = Math.max(maxDelay, now - last)
      last = now
      const inputPending=(navigator as Navigator & {scheduling?:{isInputPending?:()=>boolean}}).scheduling?.isInputPending?.()??false
      const owner=window as unknown as {__orbitaShipGpuReleased?:boolean;__orbitaIslandLaunchRequested?:boolean}
      if(!inputPending||owner.__orbitaShipGpuReleased||owner.__orbitaIslandLaunchRequested){invalidate();ticks++}
      // One hidden island render every ~90 ms instead of ~16.7 ms.
      // If the browser is already missing deadlines, leave longer gaps for HX-9.
      const health=(window as unknown as {__orbitaSpaceFrameHealth?:{averageMs:number;maxMs:number;at:number}}).__orbitaSpaceFrameHealth
      const delay = owner.__orbitaShipGpuReleased?25:owner.__orbitaIslandLaunchRequested?85:health && now-health.at<3000 && (health.averageMs>27 || health.maxMs>90) ? 260 : maxDelay > 140 ? 180 : 110
      ;(window as unknown as {__orbitaHiddenRenderBudget?:unknown})
        .__orbitaHiddenRenderBudget = {status:'preparing',framesRequested:ticks,
          cadenceMs:delay,lastRequestedAt:Math.round(now)}
      handle = window.setTimeout(tick, delay)
      if (ticks % 20 === 0) maxDelay = 0
    }
    handle = window.setTimeout(tick, 0)
    return () => { cancelled = true; window.clearTimeout(handle) }
  },[preparing,invalidate])
  return null
}

/**
 * Await the actual composer's shader variants before
 * the first hidden island draw. compileAsync alone does not help if render()
 * consumes those same programs while compilation is still pending.
 *
 * Only the hidden main scene is held. Sky baking, React mounting and useFrame
 * preparation continue. No drawable, material or quality setting is changed.
 */
function IslandShaderPreparation({settled}:{settled:boolean}) {
  const {gl,scene,invalidate}=useThree()
  const settledRef=useRef(settled)
  settledRef.current=settled
  useLayoutEffect(()=>{
    if(new URLSearchParams(location.search).get('entryAsyncCompile')==='0')return
    const report={status:'waiting-for-scene',sceneDraws:0,submitMs:0,waitMs:0,error:'',preparedObjects:0,totalObjects:0}
    ;(window as unknown as {__orbitaEntryShaders?:typeof report}).__orbitaEntryShaders=report
    if(!gl.extensions.has('KHR_parallel_shader_compile')){
      report.status='unsupported'
      return
    }
    let disposed=false
    let timeout=0
    let nextBatch=0
    let pendingBatch:(()=>void)|null=null
    let compilationFailed:((reason:unknown)=>void)|null=null
    const scheduleBatch=(task:()=>void)=>{
      pendingBatch=task
      window.clearTimeout(nextBatch)
      if (!document.hidden) nextBatch=window.setTimeout(()=>{
        const run=pendingBatch
        pendingBatch=null
        run?.()
      },(window as unknown as {__orbitaShipGpuReleased?:boolean;__orbitaIslandLaunchRequested?:boolean}).__orbitaShipGpuReleased?0:(window as unknown as {__orbitaIslandLaunchRequested?:boolean}).__orbitaIslandLaunchRequested?10:30)
    }
    const onVisibility=()=>{
      window.clearTimeout(nextBatch)
      window.clearTimeout(timeout)
      if (!document.hidden && !disposed) {
        if (report.status==='compiling' && compilationFailed)
          timeout=window.setTimeout(()=>compilationFailed?.('Shader completion timed out'),90000)
        if (pendingBatch) scheduleBatch(pendingBatch)
      }
    }
    document.addEventListener('visibilitychange',onVisibility)
    const original=gl.render
    const guarded:typeof gl.render=function(object,view){
      if(object!==scene || useStore.getState().phase!=='intro'){
        original.call(gl,object,view)
        return
      }
      // Only visible island resources can block the entry gate.
      if(!settledRef.current)return
      if(report.status==='waiting-for-scene'){
        report.status='compiling'
        const start=performance.now()
        const failed=(error:unknown)=>{
          if(disposed)return
          window.clearTimeout(timeout)
          report.status='failed'
          report.error=String(error)
          pendingBatch=null
          invalidate()
        }
        compilationFailed=failed
        // This call is inside the composer's real render target, so output
        // color space, tone mapping, lights and environment match first use.
        // It changes neither framebuffer nor scene visibility.
        if (!document.hidden) timeout=window.setTimeout(()=>failed('Shader completion timed out'),90000)
        const target=gl.getRenderTarget()
        const face=gl.getActiveCubeFace(), mip=gl.getActiveMipmapLevel()
        const stack:THREE.Object3D[]=[scene]
        const queue:THREE.Object3D[]=[]
        let cursor=0
        const submit=()=>{
          if(disposed || report.status!=='compiling')return
          if(document.hidden){scheduleBatch(submit);return}
          const batch=new THREE.Group()
          const began=performance.now()
          const health=(window as unknown as {__orbitaSpaceFrameHealth?:{averageMs:number;maxMs:number;at:number}}).__orbitaSpaceFrameHealth
          const batchLimit=(window as unknown as {__orbitaShipGpuReleased?:boolean}).__orbitaShipGpuReleased?24:health && performance.now()-health.at<3000 && health.averageMs>27 ? 4 : 8
          while(cursor<queue.length && batch.children.length<batchLimit &&
              performance.now()-began<3){
            const node=queue[cursor++]
            // A shallow compilation view retains the actual geometry,
            // instancing, skinning and material flags without copying buffers
            // or reparenting an object in the live world.
            const leaf=Object.create(node) as THREE.Object3D
            leaf.children=[]
            batch.children.push(leaf)
          }
          const previous=gl.getRenderTarget()
          const previousFace=gl.getActiveCubeFace(), previousMip=gl.getActiveMipmapLevel()
          const viewport=gl.getViewport(new THREE.Vector4())
          const scissor=gl.getScissor(new THREE.Vector4())
          const scissorTest=gl.getScissorTest()
          let pending:Promise<unknown>
          try {
            gl.setRenderTarget(target,face,mip)
            pending=gl.compileAsync(batch,view,scene)
            report.submitMs+=performance.now()-began
          }catch(error){failed(error);return}
          finally {
            gl.setRenderTarget(previous,previousFace,previousMip)
            gl.setViewport(viewport)
            gl.setScissor(scissor)
            gl.setScissorTest(scissorTest)
          }
          void pending.then(()=>{
            if(disposed || report.status!=='compiling')return
            report.preparedObjects+=batch.children.length
            if(cursor<queue.length){scheduleBatch(submit);return}
            window.clearTimeout(timeout)
            report.waitMs=performance.now()-start
            report.status='ready'
            queue.length=0;stack.length=0
            invalidate()
          },failed)
        }
        // Discover once in bounded slices, giving progress an actual total
        // without adding a second synchronous traversal of the whole island.
        const discover=()=>{
          if(disposed || report.status!=='compiling')return
          if(document.hidden){scheduleBatch(discover);return}
          const began=performance.now()
          let visited=0
          while(stack.length && visited++<128 && performance.now()-began<3){
            const node=stack.pop()!
            if(!node.visible)continue
            for(let i=node.children.length-1;i>=0;i--)stack.push(node.children[i])
            // Text prepares its own atlas/outline when genuinely rendered; do not
            // trigger its lazy material getter from this isolated shader pass.
            if(!isLiveSdfText(node) && (node as THREE.Mesh).material)queue.push(node)
          }
          if(stack.length){scheduleBatch(discover);return}
          report.totalObjects=queue.length
          scheduleBatch(submit)
        }
        scheduleBatch(discover)
        return
      }
      if(report.status==='compiling')return
      // A failed preparation falls back to the original real render. It
      // never marks a timer, a compile, or a fullscreen pass as island-ready.
      original.call(gl,object,view)
      report.sceneDraws++
    }
    gl.render=guarded
    return ()=>{
      disposed=true
      window.clearTimeout(timeout)
      window.clearTimeout(nextBatch)
      pendingBatch=null
      document.removeEventListener('visibilitychange',onVisibility)
      if(gl.render===guarded)gl.render=original
      report.status='disposed'
    }
  },[gl,scene,invalidate])
  return null
}

function entrySceneHasDrawn() {
  const prep=(window as unknown as {__orbitaEntryShaders?:{status:string;sceneDraws:number}})
    .__orbitaEntryShaders
  return !prep || prep.status==='unsupported' || prep.sceneDraws>=2
}

function IslandFirstPaintGate({ onReady }: { onReady: () => void }) {
  const { gl } = useThree()
  const done = useRef(false)
  const goodFrames = useRef(0)
  useFrame(() => {
    if (done.current) return
    const ctx=gl.getContext()
    const rendered=gl.info.render.frame
    const connected=gl.domElement.isConnected
    const valid=entrySceneHasDrawn() && connected && gl.domElement.width>0 &&
      gl.domElement.height>0 && !ctx.isContextLost() && rendered>=2 &&
      (gl.info.programs?.length??0)>0
    goodFrames.current=valid?goodFrames.current+1:0
    const diag=window as unknown as {__orbitaIslandFirstPaint?:unknown}
    diag.__orbitaIslandFirstPaint={
      status:valid?'confirming-render':'rendering',
      frames:rendered,
      goodFrames:goodFrames.current,
      shaderPrograms:gl.info.programs?.length??0,
    }
    if(goodFrames.current<2)return
    done.current=true
    diag.__orbitaIslandFirstPaint={
      status:'preparing-visible-quality',frames:rendered,
      shaderPrograms:gl.info.programs?.length??0,
    }
    onReady()
  })
  return null
}

/**
 * A frame at DPR 0.5 is a preview, not evidence that the full-quality
 * framebuffer is ready. Render at the actual visitor DPR while still
 * hidden, then suspend the island renderer to return GPU time to HX-9.
 */
function IslandVisibleQualityGate({onReady}:{onReady:()=>void}) {
  const {gl}=useThree()
  const complete=useRef(false)
  const stable=useRef(0)
  const lastFrame=useRef(0)
  useFrame(state=>{
    if(complete.current)return
    const rendered=gl.info.render.frame
    const dpr=state.viewport.dpr
    const sufficientSize=gl.domElement.width>=Math.floor(state.size.width*dpr)-2 &&
      gl.domElement.height>=Math.floor(state.size.height*dpr)-2
    const valid=entrySceneHasDrawn() && gl.domElement.isConnected && !gl.getContext().isContextLost() &&
      rendered>lastFrame.current && sufficientSize &&
      (gl.info.programs?.length??0)>0
    lastFrame.current=rendered
    stable.current=valid?stable.current+1:0
    const diag=window as unknown as {__orbitaIslandFirstPaint?:unknown}
    diag.__orbitaIslandFirstPaint={
      status:'confirming-visible-quality',
      frames:rendered,goodFrames:stable.current,dpr,
      width:gl.domElement.width,height:gl.domElement.height,
      shaderPrograms:gl.info.programs?.length??0,
    }
    if(stable.current<3)return
    complete.current=true
    diag.__orbitaIslandFirstPaint={
      status:'ready',frames:rendered,dpr,
      width:gl.domElement.width,height:gl.domElement.height,
      shaderPrograms:gl.info.programs?.length??0,
    }
    useStore.getState().setReady()
    onReady()
  })
  return null
}

function PerfTierMeter() {
  useFrame((_, delta) => perfLadder.record(delta))
  return null
}

function HighGateMeter() {
  useFrame((state, delta) => {
    highGuard.record(delta, useStore.getState().quality, state.gl)
  })
  return null
}


// ===========================================================================
// Nội dung gộp từ scene/FloatingPanel.tsx và stage/VideoSurface.tsx.
//
// Cả hai nằm trong module này thay vì file riêng vì một lý do hạ tầng, không
// phải thẩm mỹ: bản standalone ở gốc repo chạy bằng import map nhúng với BỘ
// MODULE CỐ ĐỊNH (64 slot). Một file mới không có slot thì vite build được mà
// publish thì không — `sync-standalone-from-source.mjs` ném
// "missing embedded module". Thêm slot là thay đổi hạ tầng publish; gộp vào
// module đã có slot là thay đổi cục bộ.
// ===========================================================================
/**
 * Island dossiers are anchored spatial surfaces (FloatingPanel below). The
 * legacy painter remains here solely for the offline panel-render audit; it is
 * not mounted as the runtime interface. The new surfaces use readable DOM text
 * projected into the scene on physical 3D frames. As CSS3D, their text cannot be
 * occluded by arbitrary WebGL geometry, so the controls stay as a fallback.
 */

const PANEL_H = 1280
const DISTANCE = 2.4

/** A row that leads somewhere. The painter reports where it drew each one so
 *  the panel can put a real 3D target over exactly that row. */
export interface PanelRowLink {
  index: number
  url: string
  host: string
  label: string
  /** Top and bottom of the row in the offline audit canvas. */
  y0: number
  y1: number
}

export function drawPanel(
  ctx: CanvasRenderingContext2D,
  p: PanelContent,
  w: number,
  h: number,
  rowLinks?: PanelRowLink[],
) {
  ctx.clearRect(0, 0, w, h)
  // Glass, not a card: the fill fades out at every edge so the panel has no
  // hard rectangle against the sky. This is why the stage's veil reads as
  // "floating" and a bordered div never does.
  const edge = ctx.createLinearGradient(0, 0, w, 0)
  edge.addColorStop(0, 'rgba(6,9,20,0)')
  edge.addColorStop(0.07, 'rgba(6,9,20,0.78)')
  edge.addColorStop(0.93, 'rgba(6,9,20,0.78)')
  edge.addColorStop(1, 'rgba(6,9,20,0)')
  // Alpha mask built as its own gradient. The stops must go from transparent to
  // OPAQUE to transparent: `destination-in` multiplies the canvas alpha by the
  // source alpha, so an alpha-0 stop at the top erases the whole panel there.
  // (An earlier version of this drew the vertical fade as a combined alpha+colour
  // gradient with OPAQUE stops at 5% and 95%, which is why only the top of the
  // card survived in the first render.)
  ctx.fillStyle = edge
  ctx.fillRect(0, 0, w, h)
  const fade = ctx.createLinearGradient(0, 0, 0, h)
  fade.addColorStop(0, 'rgba(0,0,0,0)')
  fade.addColorStop(0.045, 'rgba(0,0,0,1)')
  fade.addColorStop(0.955, 'rgba(0,0,0,1)')
  fade.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.globalCompositeOperation = 'destination-in'
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'source-over'

  const L = 78
  const R = w - 78
  const A = p.accent

  // accent bar + kicker. The bar is drawn after the title is wrapped, so it can
  // bracket the whole title: on the one card whose title runs to two lines it
  // used to stop halfway down and read as an unfinished bracket.
  ctx.fillStyle = A
  ctx.font = `700 21px ${FONT}`
  ctx.textAlign = 'left'
  ctx.fillStyle = A
  ctx.fillText(p.kicker, L, 104)

  // title (wrapped, 2 lines max)
  ctx.fillStyle = '#fff'
  ctx.font = `800 70px ${FONT}`
  ctx.shadowColor = A
  ctx.shadowBlur = 26
  const title = p.title
  const words = title.split(' ')
  let line = ''
  const lines: string[] = []
  for (const wd of words) {
    const test = line ? line + ' ' + wd : wd
    if (ctx.measureText(test).width > R - L && line) {
      lines.push(line)
      line = wd
    } else line = test
  }
  if (line) lines.push(line)
  ctx.fillStyle = A
  ctx.fillRect(L - 26, 84, 4, 132 + Math.max(0, Math.min(lines.length, 2) - 1) * 76)
  lines.slice(0, 2).forEach((t, i) => ctx.fillText(t, L, 196 + i * 76))
  ctx.shadowBlur = 0

  // subtitle
  ctx.font = `500 27px ${FONT}`
  ctx.fillStyle = 'rgba(255,255,255,0.82)'
  let y = 196 + lines.slice(0, 2).length * 76 + 34
  y = wrap(ctx, p.subtitle, L, y, R - L, 36)

  // body
  ctx.font = `400 23px ${FONT}`
  ctx.fillStyle = 'rgba(255,255,255,0.62)'
  y += 12
  for (const b of p.body) y = wrap(ctx, b, L, y, R - L, 31) + 10

  // stats — each one is a fact with a number in it, so only draw what exists
  if (p.stats.length) {
    y += 4
    const colW = (R - L - 24) / 3
    p.stats.forEach((s, i) => {
      ctx.fillStyle = A
      ctx.font = `800 46px ${FONT}`
      ctx.fillText(s.v, L + i * (colW + 12), y + 44)
      // 0.45 white over the glass landed near 4:1 against the sky behind it —
      // readable on a desk, not on a card seen from three metres away.
      ctx.fillStyle = 'rgba(255,255,255,0.58)'
      ctx.font = `600 16px ${FONT}`
      wrap(ctx, s.k.toUpperCase(), L + i * (colW + 12), y + 74, colW, 20)
    })
    y += 116
  }

  // items
  // There used to be a grey word here — "DỰ ÁN" on eleven cards and "LIÊN HỆ"
  // on the twelfth — announcing what the numbered list below already is, and
  // saying the wrong thing on the film, song and product cards. It is gone,
  // and the space it took keeps the last row clear of the close strip.
  y += 10
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'
  ctx.lineWidth = 2
  // Row height is MEASURED, not assumed. A fixed 96 px row overlapped the moment
  // a name wrapped or a description ran to two lines, and the collision showed
  // up on three of the four panels in the first render.
  // If any row in this card goes somewhere, every row keeps that same right
  // column, so the sentences end on one line instead of two different ones.
  const hasLinks = p.items.some((it) => it.url)
  for (let i = 0; i < p.items.length; i++) {
    const it = p.items[i]
    const rowTop = y
    ctx.beginPath()
    ctx.moveTo(L, y)
    ctx.lineTo(R, y)
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.34)'
    ctx.font = `700 18px ${FONT}`
    ctx.fillText(String(i + 1).padStart(2, '0'), L, y + 34)
    ctx.fillStyle = '#fff'
    ctx.font = `600 25px ${FONT}`
    const afterName = wrap(ctx, it.name, L + 48, y + 36, R - L - 48, 30)
    // The kind label is optional: where it would only repeat the row's own
    // name in another language, the row goes straight to its sentence.
    if (it.meta) {
      ctx.fillStyle = A
      ctx.font = `700 15px ${FONT}`
      ctx.fillText(it.meta.toUpperCase(), L + 48, afterName + 12)
    }
    ctx.fillStyle = 'rgba(255,255,255,0.55)'
    ctx.font = `400 20px ${FONT}`
    const descY = it.meta ? afterName + 40 : afterName + 12
    // The destination is printed in the right margin, so that column stays
    // clear on every row of the card — a sentence that ran under
    // "↗ github.com" read as if the two were one line.
    const descW = R - L - 48 - (hasLinks ? 170 : 0)
    const afterDesc = it.desc ? wrap(ctx, it.desc, L + 48, descY, descW, 26) : descY
    // A row with nothing under its label does not need the height of a row
    // that has a sentence there. Two of the film rows are name-and-kind.
    y = Math.max(y + (it.desc ? 88 : 72), afterDesc + (it.desc ? 10 : 26))
    // A row with a destination says where it goes, on the meta line, where
    // nothing else can reach it. Without the printed host the row looked like
    // a link and did nothing; the target under it was invisible.
    if (it.url) {
      const mail = it.url.startsWith('mailto:')
      const host = it.url.replace(/^https?:\/\/(www\.)?/, '').replace(/^mailto:/, '').split('/')[0]
      ctx.textAlign = 'right'
      // The host is the only thing on the row that says the row goes
      // somewhere; at 0.42 it read as a smudge. It now sits above the
      // description in weight, not below it.
      ctx.fillStyle = 'rgba(255,255,255,0.60)'
      ctx.font = `600 15px ${FONT}`
      // A mailto row is already named by its address, so it says what the
      // arrow does instead of repeating the address. A bare arrow on its own
      // read as a stray mark in the right margin.
      ctx.fillText(mail ? '↗ gửi thư' : `↗ ${host}`, R, afterName + 12)
      ctx.textAlign = 'left'
      rowLinks?.push({ index: i, url: it.url, host, label: it.name, y0: rowTop, y1: y })
    }
  }
  ctx.beginPath()
  ctx.moveTo(L, y)
  ctx.lineTo(R, y)
  ctx.stroke()

  // footer hint — always drawn, unless the last rule would actually sit on it.
  // The old test reserved 80 px whether or not the card needed it, which
  // silently dropped the only way out of the two fullest cards.
  if (y < h - 56) {
    ctx.fillStyle = 'rgba(255,255,255,0.52)'
    ctx.font = `600 18px ${FONT}`
    ctx.textAlign = 'center'
    ctx.fillText('ESC để đóng · hoặc nhìn ra ngoài tấm bảng', w / 2, h - 40)
    ctx.textAlign = 'left'
  }
  return y
}

/**
 * How tall this card should be, in canvas pixels.
 *
 * A card used to be 1280 px no matter what it held, so a two-row card floated
 * as a slab with four hundred pixels of nothing under the last rule. The
 * painter now says where it stopped and the card ends 76 px below that. The
 * performance gallery keeps the old height: that exhibit has its own
 * presentation coming, and it must not move until then.
 */
export function cardHeightFor(id: string, bottom: number) {
  if (id === 'orb') return PANEL_H
  return Math.max(560, Math.min(PANEL_H, Math.ceil((bottom + 76) / 2) * 2))
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number) {
  const words = text.split(' ')
  let line = ''
  for (const wd of words) {
    const test = line ? line + ' ' + wd : wd
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y)
      y += lh
      line = wd
    } else line = test
  }
  if (line) {
    ctx.fillText(line, x, y)
    y += lh
  }
  return y
}

// The visible dossier is scene geometry; Overlay supplies keyboard and assistive access.
function PanelButton({ id, x, y, width, caption, accent, onClick }: {
  id: string; x: number; y: number; width: number; caption: string; accent: string; onClick: () => void
}) {
  return <group position={[x, y, 0.065]}>
    <mesh><boxGeometry args={[width, 0.18, 0.06]} /><meshStandardMaterial color="#122c3c" metalness={0.45} roughness={0.5} /></mesh>
    <mesh position={[-width / 2 + 0.015, 0, 0.04]}><boxGeometry args={[0.018, 0.14, 0.025]} /><meshBasicMaterial color={accent} toneMapped={false} /></mesh>
    <Text font={SPATIAL_FONT} position={[0, 0, 0.04]} fontSize={0.055} maxWidth={width - 0.06} textAlign="center" color="#f4faff">{caption}</Text>
    <Hit id={`panel-${id}`} label={caption} hint="Chọn" maxDist={10} size={[width, 0.2, 0.15]} position={[0, 0, 0.04]} onClick={onClick} />
  </group>
}

export function FloatingPanel() {
  const id = useStore((s) => s.panel)
  const { camera, size } = useThree()
  const group = useRef<THREE.Group>(null)
  const reveal = useRef(0)
  const anchor = useRef({ pos: new THREE.Vector3(), rotY: 0 })
  const [sheet, setSheet] = useState<'intro' | 'items'>('intro')
  const [page, setPage] = useState(0)
  const narrow = size.width < 680
  const panel = id ? PANELS[id as PanelId] : null

  useEffect(() => {
    if (!panel) return
    setSheet('intro')
    setPage(0)
    const dir = new THREE.Vector3()
    camera.getWorldDirection(dir)
    dir.y = 0
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1)
    dir.normalize()
    anchor.current.pos.set(camera.position.x + dir.x * DISTANCE, camera.position.y + 0.05, camera.position.z + dir.z * DISTANCE)
    anchor.current.rotY = Math.atan2(dir.x, dir.z) + Math.PI
    if (group.current) {
      group.current.position.copy(anchor.current.pos)
      group.current.rotation.set(0, anchor.current.rotY, 0)
    }
    reveal.current = 0
  }, [panel, camera])

  useFrame((_, dt) => {
    if (!group.current || !panel) return
    reveal.current = THREE.MathUtils.damp(reveal.current, 1, 9, dt)
    const fov = camera instanceof THREE.PerspectiveCamera ? camera.fov : 58
    const visibleWidth = 2 * DISTANCE * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * size.width / Math.max(1, size.height)
    const fit = Math.min(1, visibleWidth * 0.94 / (narrow ? 1.55 : 3.05))
    group.current.scale.setScalar((0.92 + reveal.current * 0.08) * fit)
  })

  if (!panel) return null
  const pages = Math.max(1, Math.ceil(panel.items.length / 3))
  const shownItems = panel.items.slice(page * 3, page * 3 + 3)
  return (
    <group ref={group} position={anchor.current.pos} rotation={[0, anchor.current.rotY, 0]}>
      {/* Solid frames and luminous rails have actual depth, independent from the text surfaces. */}
      {(narrow ? [0] : [-0.72, 0.72]).map((x) => (
        <group key={x} position={[x, 0, -0.08]} rotation={[0, x === 0 ? 0 : x < 0 ? 0.075 : -0.075, 0]}>
          <mesh><boxGeometry args={[1.43, 2.03, 0.1]} /><meshStandardMaterial color="#07101d" metalness={0.7} roughness={0.3} /></mesh>
          {[-0.73, 0.73].map((rail) => <mesh key={rail} position={[rail, 0, 0.06]}><boxGeometry args={[0.018, 1.9, 0.025]} /><meshBasicMaterial color={panel.accent} toneMapped={false} /></mesh>)}
          <mesh position={[0, -1.04, 0.02]}><boxGeometry args={[1.05, 0.025, 0.1]} /><meshBasicMaterial color={panel.accent} toneMapped={false} /></mesh>
        </group>
      ))}
      {(!narrow || sheet === 'intro') && <group position={[narrow ? 0 : -0.72, 0, 0]} rotation={[0, narrow ? 0 : 0.075, 0]}>
        <Suspense fallback={null}>
          <Text font={SPATIAL_FONT} position={[-0.61, 0.87, 0.02]} anchorX="left" fontSize={0.055} maxWidth={1.2} color={panel.accent}>{panel.kicker}</Text>
          <Text font={SPATIAL_FONT} position={[-0.61, 0.72, 0.02]} anchorX="left" anchorY="top" fontSize={0.12} maxWidth={1.22} color="#f6faff">{panel.title}</Text>
          <Text font={SPATIAL_FONT} position={[-0.61, 0.40, 0.02]} anchorX="left" anchorY="top" fontSize={0.07} maxWidth={1.22} lineHeight={1.2} color="#dce7f1">{panel.subtitle}</Text>
          {panel.body.map((text, i) => <Text key={i} font={SPATIAL_FONT} position={[-0.61, 0.16 - i * 0.16, 0.02]} anchorX="left" anchorY="top" fontSize={0.06} maxWidth={1.2} lineHeight={1.2} color="#bacada">{text}</Text>)}
          {panel.stats.map((stat, i) => <group key={i} position={[-0.60, -0.15 - i * 0.18, 0.02]}>
            <mesh position={[0, 0, 0]}><boxGeometry args={[0.018, 0.13, 0.025]} /><meshBasicMaterial color={panel.accent} /></mesh>
            <Text font={SPATIAL_FONT} position={[0.04, 0.035, 0.02]} anchorX="left" fontSize={0.075} color={panel.accent}>{stat.v}</Text>
            <Text font={SPATIAL_FONT} position={[0.04, -0.045, 0.02]} anchorX="left" fontSize={0.05} maxWidth={1.1} color="#b8ccd9">{stat.k}</Text>
          </group>)}
          {panel.action && <PanelButton id="action" x={0} y={narrow ? -0.72 : -0.82} width={1.22} caption={panel.action.label} accent={panel.accent} onClick={() => openExternal(panel.action!.url)} />}
          {narrow && <PanelButton id="items" x={0} y={-0.94} width={1.22} caption="KHÁM PHÁ" accent={panel.accent} onClick={() => setSheet('items')} />}
          <PanelButton id="close-intro" x={0.49} y={0.86} width={0.32} caption="ĐÓNG" accent={panel.accent} onClick={() => closePanel(true)} />
        </Suspense>
      </group>}
      {(!narrow || sheet === 'items') && <group position={[narrow ? 0 : 0.72, 0, 0]} rotation={[0, narrow ? 0 : -0.075, 0]}>
        <Suspense fallback={null}>
          <Text font={SPATIAL_FONT} position={[-0.60, 0.85, 0.03]} anchorX="left" fontSize={0.07} color={panel.accent}>KHÁM PHÁ</Text>
          <PanelButton id="close" x={0.49} y={0.85} width={0.32} caption="ĐÓNG" accent={panel.accent} onClick={() => closePanel(true)} />
          {shownItems.map((item, i) => <group key={`${page}:${i}`} position={[0, 0.51 - i * 0.45, 0.035]}>
            <mesh><boxGeometry args={[1.23, 0.38, 0.045]} /><meshStandardMaterial color="#102434" metalness={0.38} roughness={0.55} /></mesh>
            <Text font={SPATIAL_FONT} position={[-0.56, 0.13, 0.04]} anchorX="left" fontSize={0.042} maxWidth={1.1} color={panel.accent}>{`${String(page * 3 + i + 1).padStart(2, '0')} / ${item.meta}`}</Text>
            <Text font={SPATIAL_FONT} position={[-0.56, 0.045, 0.04]} anchorX="left" fontSize={0.075} maxWidth={1.12} color="#f6faff">{item.name}</Text>
            {item.desc && <Text font={SPATIAL_FONT} position={[-0.56, -0.035, 0.04]} anchorX="left" anchorY="top" fontSize={0.045} maxWidth={1.12} lineHeight={1.15} color="#b5c5d3">{item.desc}</Text>}
            {item.url && <><Text font={SPATIAL_FONT} position={[0.53, -0.13, 0.04]} anchorX="right" fontSize={0.045} color={panel.accent}>MỞ</Text><Hit id={`panel-item-${page * 3 + i}`} label={item.name} hint="Mở liên kết" maxDist={10} size={[1.23, 0.38, 0.12]} position={[0, 0, 0.04]} onClick={() => openExternal(item.url!)} /></>}
          </group>)}
          {narrow && <PanelButton id="intro" x={-0.4} y={-0.90} width={0.42} caption="TRỞ LẠI" accent={panel.accent} onClick={() => setSheet('intro')} />}
          {pages > 1 && <>
            <PanelButton id="prev" x={narrow ? 0 : -0.40} y={-0.90} width={0.30} caption="TRƯỚC" accent={panel.accent} onClick={() => setPage((page - 1 + pages) % pages)} />
            <Text font={SPATIAL_FONT} position={[narrow ? 0.25 : 0, -0.90, 0.10]} fontSize={0.05} color="#b8ccd9">{`${page + 1} / ${pages}`}</Text>
            <PanelButton id="next" x={0.45} y={-0.90} width={0.30} caption="TIẾP" accent={panel.accent} onClick={() => setPage((page + 1) % pages)} />
          </>}
        </Suspense>
      </group>}
    </group>
  )
}

// Hints belong to the object being looked at, not to a fixed HUD card.
function SpatialHint() {
  const hover = useStore(s => s.hover)
  const panel = useStore(s => s.panel)
  const paused = useStore(s => s.paused)
  const liveApp = useStore(s => s.liveApp)
  const touch = useStore(s => s.touch)
  const phase = useStore(s => s.phase)
  const focus = useShow(s => s.focus)
  const visit = useOrbVisit(s => s.mode)
  const group = useRef<THREE.Group>(null)
  const cameraPosition = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera }) => {
    if (!group.current || !hover?.point) return
    group.current.position.set(hover.point[0], hover.point[1] + 0.3, hover.point[2])
    group.current.quaternion.copy(camera.quaternion)
    camera.getWorldPosition(cameraPosition)
    group.current.scale.setScalar(THREE.MathUtils.clamp(cameraPosition.distanceTo(group.current.position) / 5, 0.65, 5))
  })
  if (!hover?.point || !hover.label || panel || paused || liveApp != null || focus || visit !== 'out' || phase !== 'playing') return null
  return <group ref={group}>
    <mesh position={[0, 0, -0.015]}><boxGeometry args={[1.08, 0.29, 0.035]} /><meshBasicMaterial color="#071421" /></mesh>
    <mesh position={[-0.54, 0, 0]}><boxGeometry args={[0.012, 0.27, 0.025]} /><meshBasicMaterial color="#7fdcff" toneMapped={false} /></mesh>
    <Suspense fallback={null}>
      <Text font={SPATIAL_FONT} position={[-0.48, 0.065, 0.02]} anchorX="left" fontSize={0.055} maxWidth={0.94} color="white">{hover.label.replace(/[→↗▶]/g, '>').replace(/✓/g, 'OK')}</Text>
      <Text font={SPATIAL_FONT} position={[-0.48, -0.045, 0.02]} anchorX="left" fontSize={0.042} maxWidth={0.94} color="#9fe9ff">{`${touch ? 'CHẠM' : 'CLICK'} · ${hover.hint || (hover.hasPanel ? 'Mở hồ sơ' : 'Tương tác')}${!touch && hover.hasPanel ? ' · E: hồ sơ' : ''}`.replace(/[→↗▶]/g, '>').replace(/✓/g, 'OK')}</Text>
    </Suspense>
  </group>
}

// A short spatial orientation, placed once after landing. The ordinary touch
// controls and recovery UI remain as accessible fallbacks.
function SpatialWelcome() {
  const phase = useStore(s => s.phase)
  const touch = useStore(s => s.touch)
  const panel = useStore(s => s.panel)
  const [shown, setShown] = useState(false)
  const { camera } = useThree()
  const group = useRef<THREE.Group>(null)
  useEffect(() => {
    if (phase !== 'playing') return
    const timer = window.setTimeout(() => setShown(true), 3600)
    return () => window.clearTimeout(timer)
  }, [phase])
  useEffect(() => {
    if (!shown || panel) return
    const dir = new THREE.Vector3()
    camera.getWorldDirection(dir)
    dir.y = 0
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1)
    dir.normalize()
    if (group.current) {
      group.current.position.set(camera.position.x + dir.x * 3, camera.position.y - 0.55, camera.position.z + dir.z * 3)
      group.current.rotation.y = Math.atan2(dir.x, dir.z) + Math.PI
    }
    const off = () => setShown(false)
    const key = (event: KeyboardEvent) => {
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) off()
    }
    const timer = window.setTimeout(off, 12000)
    window.addEventListener('keydown', key)
    window.addEventListener('pointerdown', off)
    return () => { window.clearTimeout(timer); window.removeEventListener('keydown', key); window.removeEventListener('pointerdown', off) }
  }, [shown, camera, panel])
  if (!shown || panel) return null
  const steps = touch
    ? [['01', 'NHÌN', 'Kéo màn hình'], ['02', 'DI CHUYỂN', 'Dùng điều khiển cảm ứng'], ['03', 'KHÁM PHÁ', 'Đứng gần rồi chạm']]
    : [['01', 'DI CHUYỂN', 'W · A · S · D'], ['02', 'QUAN SÁT', 'Di chuột để nhìn'], ['03', 'KHÁM PHÁ', 'Click hoặc E để mở']]
  return <group ref={group}>
    {steps.map((step, i) => <group key={step[0]} position={[(i - 1) * 0.72, 0, -Math.abs(i - 1) * 0.08]} rotation={[0, (1 - i) * 0.10, 0]}>
      <mesh><boxGeometry args={[0.66, 0.43, 0.06]} /><meshStandardMaterial color="#071827" metalness={0.65} roughness={0.4} /></mesh>
      <mesh position={[0, -0.22, 0.04]}><boxGeometry args={[0.62, 0.014, 0.02]} /><meshBasicMaterial color="#7fdcff" toneMapped={false} /></mesh>
      <Suspense fallback={null}>
        <Text font={SPATIAL_FONT} position={[0, 0.08, 0.04]} fontSize={0.052} maxWidth={0.58} color="#7fdcff">{`${step[0]} / ${step[1]}`}</Text>
        <Text font={SPATIAL_FONT} position={[0, -0.07, 0.04]} fontSize={0.048} maxWidth={0.58} textAlign="center" color="#f7fbff">{step[2]}</Text>
      </Suspense>
    </group>)}
  </group>
}

/**
 * One video surface, for the island stage and for the HEX campus stage.
 *
 * WHY THIS IS ONE COMPONENT AND NOT TWO
 *
 * The island stage already renders a YouTube IFrame Player onto its LED wall by
 * projecting a DOM layer through a CSS homography — that is the only permitted
 * way to show a YouTube stream (their terms and CORS both rule out sampling it
 * into a texture). The HEX campus stage needs the owner's video on its backdrop
 * screen, and it needs it to behave like the *song's* screen, not the island's.
 *
 * Building a second player would have been the bug the owner warned about: two
 * YouTube players alive at once, one belonging to a stage that is no longer on
 * screen. So there is exactly one mounted player at a time, chosen by a single
 * source of truth, and its whole lifetime is owned by `useVideoSurface`:
 *
 *   · island stage  → show.clip.yt      (existing behaviour, unchanged)
 *   · HEX reality   → NGAY_MAI_VIDEO_ID (only while the reality is open)
 *   · nothing       → the player is destroyed and the iframe removed
 *
 * The last case is the important one. When HEX retracts, the campus screen must
 * go back to being a procedural backdrop, and no iframe may be left floating
 * over a stage the visitor has left. `active` is derived from the reality phase
 * every frame, so a retract cannot be missed.
 */

/** Where the HEX campus stage screen is, in island world space. */
const HEX_STAGE = EXHIBITS.stage
const HEX_SCREEN_LOCAL: [number, number, number] = [0, 4.4, -3.52]
const HEX_SCREEN_W = 9.6
const HEX_SCREEN_H = 5.4

export type VideoSurfaceHost = 'stage' | 'hex'

export function useVideoSurface(host: VideoSurfaceHost, hostEl: HTMLElement | null) {
  const phase = useReality((s) => s.phase)
  const track = useReality((s) => s.track)
  const [state, setState] = useState<'off' | 'loading' | 'playing' | 'blocked' | 'error'>('off')
  const player = useRef<YTPlayer | null>(null)
  const token = useRef(0)

  // The id this surface should be showing right now, or null.
  const videoId = useMemo(() => {
    if (host === 'stage') return null // the island stage keeps its own clip logic
    if (phase !== 'ignite' && phase !== 'sweep' && phase !== 'active') return null
    return track === 'ngay-mai' ? NGAY_MAI_VIDEO_ID : null
  }, [host, phase, track])

  const startAt = host === 'hex' ? NGAY_MAI_CUE : 0
  const muted = useStore((s) => s.muted)

  useEffect(() => {
    if (!hostEl || !videoId) return
    const mine = ++token.current
    let cancelled = false
    setState('loading')
    // YouTube can remain indefinitely in an unstarted/buffering state
    // without dispatching onAutoplayBlocked (network policy, codec or bot
    // checks). Offer a real user-gesture recovery instead of a silent screen.
    const startTimer = window.setTimeout(() => {
      if (!cancelled && mine === token.current) setState(previous => previous === 'loading' ? 'blocked' : previous)
    }, 12000)
    const el = document.createElement('div')
    hostEl.appendChild(el)
    loadYouTubeAPI()
      .then((YT) => {
        if (cancelled || mine !== token.current) return
        player.current = new YT.Player(el, {
          width: 1280,
          height: 720,
          videoId,
          host: 'https://www.youtube-nocookie.com',
          playerVars: {
            autoplay: 1,
            controls: 1,
            rel: 0,
            playsinline: 1,
            start: startAt,
            iv_load_policy: 3,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            origin: location.origin,
          },
          events: {
            onReady: (e: { target: YTPlayer }) => {
              if (cancelled || mine !== token.current) return
              // The official video is the only audio source for this song.
              if (useStore.getState().muted) e.target.mute()
              else { e.target.unMute(); e.target.setVolume(85) }
              e.target.playVideo()
            },
            onStateChange: (e: { data: number }) => {
              if (cancelled || mine !== token.current) return
              if (e.data === 1) setState('playing')
              else if (e.data === 2) setState('blocked')
              else if (e.data === 0) {
                music.ended = true
              }
            },
            onAutoplayBlocked: () => !cancelled && mine === token.current && setState('blocked'),
            onError: () => !cancelled && mine === token.current && setState('error'),
          },
        })
      })
      .catch(() => !cancelled && mine === token.current && setState('error'))
    return () => {
      cancelled = true
      window.clearTimeout(startTimer)
      token.current++
      try {
        player.current?.destroy()
      } catch {
        /* noop */
      }
      player.current = null
      el.remove()
      setState('off')
    }
  }, [hostEl, videoId, startAt])

  useEffect(() => {
    try { if (muted) player.current?.mute(); else player.current?.unMute() } catch { /* player may be loading */ }
  }, [muted])

  // Leaving HEX must stop the audio-less player immediately, not on the next
  // rebuild of the effect.
  useEffect(() => {
    if (videoId) return
    try {
      player.current?.destroy()
    } catch {
      /* noop */
    }
    player.current = null
  }, [videoId])

  return { state, videoId, resume: () => {
    try {
      if (!useStore.getState().muted) player.current?.unMute()
      player.current?.playVideo()
    } catch { setState('error') }
  } }
}

/**
 * The owner's HEX video link.
 *
 * A Drive URL is a viewer page, not a media file, so it cannot feed a
 * VideoTexture. It is offered as an explicit link from the campus stage instead
 * of being silently dropped — the visitor can always reach the real footage.
 */
export function HexStageVideoLink() {
  const phase = useReality((s) => s.phase)
  const track = useReality((s) => s.track)
  const ref = useRef<THREE.Group>(null)
  useFrame((s, dt) => {
    const m = ref.current
    if (!m) return
    const want = phase !== 'idle' && track === 'mua-ha' ? 1 : 0
    m.scale.setScalar(THREE.MathUtils.damp(m.scale.x, Math.max(0.001, want), 6, dt))
    m.visible = m.scale.x > 0.01
    if (m.visible) m.position.y = 1.55 + Math.sin(s.clock.elapsedTime * 0.8) * 0.03
  })
  return <group ref={ref} position={[HEX_STAGE.x, 1.55, HEX_STAGE.z]} rotation={[0, HEX_STAGE.rotY, 0]} visible={false}>
    <mesh onClick={() => openExternal(HEX_MAIN_STAGE_VIDEO_SRC)}><boxGeometry args={[2.4, 0.6, 0.08]} /><meshStandardMaterial color="#081421" metalness={0.45} roughness={0.4} /></mesh>
    <mesh position={[0, -0.3, 0.06]}><boxGeometry args={[2.35, 0.015, 0.02]} /><meshBasicMaterial color="#7fdcff" /></mesh>
    <Suspense fallback={null}>
      <Text font={SPATIAL_FONT} position={[0, 0.10, 0.06]} fontSize={0.14} color="white">MỞ VIDEO GỐC</Text>
      <Text font={SPATIAL_FONT} position={[0, -0.12, 0.06]} fontSize={0.09} color="#a6c8d7">Drive · phát toàn màn hình</Text>
    </Suspense>
  </group>
}

/** Release pointer lock deliberately so an embedded player's controls can be
 * operated when the browser blocks autoplay. No persistent DOM overlay. */
function HexPlayerControls() {
  const phase = useReality((s) => s.phase)
  if (phase !== 'sweep' && phase !== 'active') return null
  return <group position={[HEX_STAGE.x, 0, HEX_STAGE.z]} rotation={[0, HEX_STAGE.rotY, 0]}>
    <Hit id="hex-video-controls" label="Điều khiển video" hint="Nhả chuột để bấm phát trên màn hình"
      maxDist={28} size={[3.5, 0.7, 0.4]} position={[0, 1.0, -3.0]}
      onClick={() => {
        useStore.getState().setFree(true)
        if (document.pointerLockElement) document.exitPointerLock()
        window.dispatchEvent(new Event('orbita-hex-video-interact'))
        toast('Bấm video để điều khiển · nhấn Esc để trở lại')
      }} />
  </group>
}

/** World-space rectangle of the HEX campus screen, for the DOM projection. */
export function hexScreenCorners(): [number, number, number][] {
  const hw = HEX_SCREEN_W / 2
  const hh = HEX_SCREEN_H / 2
  const [lx, ly, lz] = HEX_SCREEN_LOCAL
  const c = Math.cos(HEX_STAGE.rotY)
  const s = Math.sin(HEX_STAGE.rotY)
  const toWorld = (x: number, y: number, z: number): [number, number, number] => [
    HEX_STAGE.x + (lx + x) * c + (lz + z) * s,
    y,
    HEX_STAGE.z - (lx + x) * s + (lz + z) * c,
  ]
  return [
    toWorld(-hw, ly + hh, 0),
    toWorld(hw, ly + hh, 0),
    toWorld(-hw, ly - hh, 0),
    toWorld(hw, ly - hh, 0),
  ]
}

export { HEX_SCREEN_LOCAL, HEX_SCREEN_H, HEX_SCREEN_W }

/** Original local screen footage uses the existing screen's real depth buffer.
 * Mùa Hạ's video is muted; its separate audio is managed by Music. Nếu Ngày
 * Mai uses the supplied original lyric video as its only audio/video source. */
function HexLocalVideo() {
  const phase = useReality(s => s.phase)
  const track = useReality(s => s.track)
  const playing = (phase === 'sweep' || phase === 'active') &&
    (track === 'mua-ha' || (track === 'ngay-mai' && !officialYoutubeMode))
  const media = useMemo(() => {
    const video = document.createElement('video')
    video.preload = 'auto'
    video.playsInline = true
    const texture = new THREE.VideoTexture(video)
    texture.colorSpace = THREE.SRGBColorSpace
    return { video, texture }
  }, [])
  const source = useRef<MediaElementAudioSourceNode | null>(null)
  useEffect(() => {
    if (!playing || !track) return
    const video = media.video
    const summer = track === 'mua-ha'
    video.muted = summer
    video.defaultMuted = summer
    video.src = summer ? './portfolio/films/mua-ha.mp4' : './portfolio/films/ngay-mai.mp4'
    campusVideo.texture = media.texture
    if (!summer) {
      audio.prepare()
      audio.setMuted(useStore.getState().muted)
      source.current ??= audio.ctx.createMediaElementSource(video)
      source.current.connect(audio.master)
      music.followVideo(video, NGAY_MAI_CUE)
      video.onended = () => { music.ended = true }
    }
    const sync = () => {
      const target = summer ? 114 + music.elapsed : NGAY_MAI_CUE
      if (Number.isFinite(video.duration) && target < video.duration &&
          Math.abs(video.currentTime - target) > (summer ? 1.5 : 0.1)) video.currentTime = target
    }
    video.addEventListener('loadedmetadata', sync, { once: !summer })
    const retry = () => {
      if (!video.paused) return
      if (!summer && audio.ctx.state === 'suspended') void audio.ctx.resume().catch(() => {})
      void video.play().catch(() => {})
    }
    void video.play().catch(() => { if (!summer) toast('Bấm hoặc nhấn phím để phát video Nếu ngày mai', 4000) })
    window.addEventListener('pointerdown', retry)
    window.addEventListener('keydown', retry)
    const timer = summer ? window.setInterval(sync, 2000) : undefined
    return () => {
      if (timer !== undefined) clearInterval(timer)
      video.removeEventListener('loadedmetadata', sync)
      window.removeEventListener('pointerdown', retry)
      window.removeEventListener('keydown', retry)
      if (!summer) { music.unfollowVideo(video); source.current?.disconnect() }
      video.onended = null
      if (campusVideo.texture === media.texture) campusVideo.texture = null
      video.pause()
      video.removeAttribute('src')
      video.load()
    }
  }, [playing, media, track])
  useEffect(() => () => media.texture.dispose(), [media])
  return null
}

/**
 * Projects a YouTube player onto the HEX campus stage screen.
 *
 * The DOM layer is only appended while the reality is open. That single rule is
 * what keeps the two worlds from leaking into each other: the island's LED wall
 * is invisible during HEX, so its player is suspended by its own visibility
 * check; and this layer cannot outlive `phase !== 'idle'`, so closing HEX can
 * never leave a video floating over the campus.
 */
export function HexVideoLayer() {
  const phase = useReality((s) => s.phase)
  const track = useReality((s) => s.track)
  const { gl, camera } = useThree()
  const dom = useMemo(() => {
    const d = document.createElement('div')
    Object.assign(d.style, {
      position: 'absolute',
      left: '0',
      top: '0',
      width: '1280px',
      height: '720px',
      transformOrigin: '0 0',
      pointerEvents: 'none',
      opacity: '0',
      visibility: 'hidden',
      background: '#000',
      overflow: 'hidden',
    })
    const h = document.createElement('div')
    Object.assign(h.style, { width: '100%', height: '100%', pointerEvents: 'none', filter: 'saturate(1.08) contrast(1.04)' })
    d.appendChild(h)
    return { d, h }
  }, [])
  // Load the API ahead of the user's sheet click, so playback does not wait
  // for a late script request after the browser's gesture window has expired.
  useEffect(() => { void loadYouTubeAPI().catch(() => {}) }, [])
  const inHex = phase === 'ignite' || phase === 'sweep' || phase === 'active'
  const wanted = inHex && track === 'ngay-mai'
  useEffect(() => {
    const parent = gl.domElement.parentElement
    if (!parent || !wanted) return
    // Controls remain clickable if the browser blocks unmuted autoplay.
    const canvas = gl.domElement
    const previous = { position: canvas.style.position, zIndex: canvas.style.zIndex }
    dom.d.style.pointerEvents = 'auto'
    dom.h.style.pointerEvents = 'auto'
    dom.d.style.zIndex = '0'
    canvas.style.position = 'relative'
    canvas.style.zIndex = '1'
    parent.appendChild(dom.d)
    return () => {
      dom.d.remove()
      canvas.style.position = previous.position
      canvas.style.zIndex = previous.zIndex
    }
  }, [gl, dom, wanted])
  useEffect(() => {
    if (!wanted) return
    const canvas = gl.domElement
    const prior = canvas.style.pointerEvents
    const release = () => { canvas.style.pointerEvents = 'none' }
    // Esc ends the video hand-off for real: the cursor goes away and the hand
    // goes back to the look control, or the pause screen offers one click to
    // get it back. Leaving it in free-cursor mode was a dead end.
    const restore = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      canvas.style.pointerEvents = prior
      if (!useStore.getState().freeMouse) return
      useStore.getState().setFree(false)
      requestLock()
    }
    window.addEventListener('orbita-hex-video-interact', release)
    window.addEventListener('keydown', restore)
    return () => {
      window.removeEventListener('orbita-hex-video-interact', release)
      window.removeEventListener('keydown', restore)
      canvas.style.pointerEvents = prior
    }
  }, [gl, wanted])
  const yt = useVideoSurface('hex', wanted && track === 'ngay-mai' ? dom.h : null)
  useEffect(() => {
    if (!wanted || track !== 'ngay-mai' || (yt.state !== 'blocked' && yt.state !== 'error')) return
    const parent = gl.domElement.parentElement
    if (!parent) return
    // The video is behind the canvas; recovery controls must be above it.
    const button = document.createElement('button')
    button.textContent = yt.state === 'blocked' ? '▶ Phát video và âm thanh' : 'Mở video gốc trên YouTube ↗'
    button.style.cssText = 'position:fixed;left:50%;bottom:32px;transform:translateX(-50%);z-index:10000;padding:12px 18px;background:#111;color:white;border:1px solid white;border-radius:8px;pointer-events:auto;cursor:pointer;font:600 16px sans-serif'
    button.onclick = () => yt.state === 'blocked' ? yt.resume() : openExternal('https://youtu.be/179btG24VE8?t=82')
    document.body.appendChild(button)
    const original = document.createElement('button')
    original.textContent = 'Mở YouTube ↗'
    original.style.cssText = 'position:fixed;right:16px;bottom:32px;z-index:10000;padding:12px 16px;background:#111;color:white;border:1px solid white;border-radius:8px;pointer-events:auto;cursor:pointer;font:600 14px sans-serif'
    original.onclick = () => openExternal('https://youtu.be/179btG24VE8?t=82')
    if (yt.state === 'blocked') document.body.appendChild(original)
    return () => { button.remove(); original.remove() }
  }, [wanted, track, yt.state, gl])
  const corners = useMemo(
    () => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    [],
  )
  const local = useMemo(() => hexScreenCorners(), [])
  useFrame(() => {
    const w = dom.d
    if (!w.parentElement) return
    const cw = gl.domElement.clientWidth
    const ch = gl.domElement.clientHeight
    const pts: number[] = []
    let behind = false
    for (let i = 0; i < 4; i++) {
      const v = corners[i].set(local[i][0], local[i][1], local[i][2])
      const cam = v.clone().applyMatrix4(camera.matrixWorldInverse).z
      if (cam > -0.2) behind = true
      v.project(camera)
      pts.push(((v.x + 1) / 2) * cw, ((1 - v.y) / 2) * ch)
    }
    const dx = camera.position.x - HEX_STAGE.x
    const dz = camera.position.z - HEX_STAGE.z
    const localZ = dx * Math.sin(HEX_STAGE.rotY) + dz * Math.cos(HEX_STAGE.rotY)
    if (behind || localZ < HEX_SCREEN_LOCAL[2] || Math.hypot(dx, dz) > 85) {
      w.style.visibility = 'hidden'
      w.style.opacity = '0'
      return
    }
    // Build the same homography the island LED uses: map the source 1280x720
    // rectangle onto the four projected corners.
    const [x0, y0, x1, y1, x2, y2, x3, y3] = pts
    const W = 1280
    const H = 720
    const src = [
      [0, 0],
      [W, 0],
      [0, H],
      [W, H],
    ]
    const dst = [
      [x0, y0],
      [x1, y1],
      [x2, y2],
      [x3, y3],
    ]
    const m = homography(src, dst)
    if (!m) {
      w.style.visibility = 'hidden'
      return
    }
    w.style.visibility = 'visible'
    w.style.opacity = '1'
    w.style.transform = `matrix3d(${m.join(',')})`
  })
  return null
}

/** 3x3 projective map from four src points to four dst points (row-major, 8 dof). */
function homography(src: number[][], dst: number[][]): number[] | null {
  const A: number[][] = []
  const b: number[] = []
  for (let i = 0; i < 4; i++) {
    const [u, v] = src[i]
    const [x, y] = dst[i]
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x])
    b.push(x)
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y])
    b.push(y)
  }
  // Gaussian elimination with partial pivoting.
  const n = 8
  for (let col = 0; col < n; col++) {
    let piv = col
    for (let r = col + 1; r < n; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r
    if (Math.abs(A[piv][col]) < 1e-9) return null
    ;[A[col], A[piv]] = [A[piv], A[col]]
    ;[b[col], b[piv]] = [b[piv], b[col]]
    const d = A[col][col]
    for (let c = col; c < n; c++) A[col][c] /= d
    b[col] /= d
    for (let r = 0; r < n; r++) {
      if (r === col) continue
      const f = A[r][col]
      if (!f) continue
      for (let c = col; c < n; c++) A[r][c] -= f * A[col][c]
      b[r] -= f * b[col]
    }
  }
  const h = b
  // CSS matrix3d is column-major: columns (h11 h21 h31 h41) ...
  return [h[0], h[3], 0, h[6], h[1], h[4], 0, h[7], 0, 0, 1, 0, h[2], h[5], 0, 1]
}

export function Experience() {
  const [islandPrepared, setIslandPrepared] = useState(false)
  const [islandVisibleQualityReady, setIslandVisibleQualityReady] = useState(false)
  const directIsland = new URLSearchParams(location.search).get('world')==='island'
  const [shipGpuReleased, setShipGpuReleased] = useState(() => directIsland || (window as unknown as {__orbitaShipGpuReleased?:boolean}).__orbitaShipGpuReleased===true)
  useEffect(() => {
    const sync=()=>setShipGpuReleased(directIsland || (window as unknown as {__orbitaShipGpuReleased?:boolean}).__orbitaShipGpuReleased===true)
    window.addEventListener('orbita-ship-gpu-released',sync)
    sync()
    return ()=>window.removeEventListener('orbita-ship-gpu-released',sync)
  }, [])
  const [exhibitsReady, setExhibitsReady] = useState(false)
  const [skyReady, setSkyReady] = useState(false)
  // The campus replaces the island outright. Two exhibits kept showing through
  // it — the performance photos around the orb and the event photos on the main
  // stage's wings, both of them transparent plates the campus geometry could not
  // occlude. Their whole subtree leaves the draw list while the campus is up; it
  // comes back on retract, so nothing is unmounted or rebuilt.
  const realityPhase = useReality((s) => s.phase)
  const campusUp = realityPhase === 'sweep' || realityPhase === 'active'
  const quality = useStore((s) => s.quality)
  const phase = useStore((s) => s.phase)
  // Allocate the full alternate reality only near its real piano entrance.
  const [realityReady,setRealityReady]=useState(false)
  useEffect(()=>{
    if(realityReady||phase!=='playing')return
    let timer=0
    const wait=()=>{
      const landing=(window as unknown as {__orbitaLanding?:{active:boolean}}).__orbitaLanding
      const near=Math.hypot(player.pos.x-EXHIBITS.piano.x,player.pos.z-EXHIBITS.piano.z)<32
      if(realityPhase!=='idle'||(!document.hidden&&landing?.active===false&&near))setRealityReady(true)
      else timer=window.setTimeout(wait,200)
    }
    wait()
    return ()=>window.clearTimeout(timer)
  },[phase,realityPhase,realityReady])
  const low = quality !== 'high'
  const performanceMode = quality === 'performance'
  const rung: PerfRung = useSyncExternalStore(
    performanceMode ? perfLadder.subscribe.bind(perfLadder) : () => () => {},
    () => performanceMode ? perfLadder.rung : 0,
    () => 0,
  )
  const concessions = RUNG_CONCESSIONS[performanceMode ? rung : 0]
  useEffect(() => { if (!performanceMode) perfLadder.reset() }, [performanceMode])
  // DIAGNOSTIC ONLY: compare first-laser GPU scheduling with/without the
  // composer. Normal portfolio path always retains Bloom/AA/tonemapping.
  const postProbeOff = typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('colossusPostProbe') === 'off'

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.code !== 'KeyQ' && e.code !== 'KeyH') || e.repeat || useStore.getState().phase !== 'playing') return
      if (e.code === 'KeyH') {
        const verdict = highGuard.tryEnable()
        if (verdict.ok) { useStore.getState().setQuality('high'); toast('Chất lượng: HIGH') }
        else if (verdict.reason) toast(verdict.reason, 3200)
        return
      }
      const current = useStore.getState().quality
      if (current === 'low') {
        const verdict = highGuard.tryEnable()
        if (verdict.ok) {
          useStore.getState().setQuality('high')
          toast('Chất lượng: HIGH')
        } else {
          perfLadder.reset()
          useStore.getState().setQuality('performance')
          toast(verdict.reason ? `${verdict.reason} Chuyển sang PERFORMANCE.` : 'Chất lượng: PERFORMANCE — tự đo', 3600)
        }
      } else if (current === 'high') {
        perfLadder.reset()
        useStore.getState().setQuality('performance')
        toast('Chất lượng: PERFORMANCE — tự đo')
      } else {
        highGuard.resetToLow()
        useStore.getState().setQuality('low')
        toast('Chất lượng: LOW')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <Canvas
      // Prepare at DPR 0.5 first, then render at the original visible DPR
      // before READY. Once confirmed, demand mode releases hidden GPU time
      // to HX-9, with no visible-resolution framebuffer jump on reveal.
      frameloop={phase === 'intro' ? 'demand' : 'always'}
      dpr={!directIsland && phase === 'intro' && (!islandPrepared || !shipGpuReleased) ? 0.5 : low ? concessions.renderScale : [1, 1.6]}
      shadows="percentage"
      camera={{ fov: 72, near: 0.1, far: 9000, position: [0, 17, 88] }}
      gl={{ antialias: false, powerPreference: 'high-performance', toneMapping: THREE.NoToneMapping, stencil: false }}
      onCreated={({gl}) => {
        gl.domElement.addEventListener('webglcontextlost', () => {
          ;(window as unknown as {__orbitaIslandContextLost?:boolean}).__orbitaIslandContextLost=true
          window.dispatchEvent(new Event('orbita-island-context-lost'))
        }, {once:true})
        const query=new URLSearchParams(window.location.search)
        gl.debug.checkShaderErrors = query.get('shaderDebug')==='1' ||
          (query.get('entryAsyncCompile')==='0' && query.get('shaderDebug')!=='0')
      }}
    >
      <TabVisibilityRender mode={phase === 'intro' ? 'demand' : 'always'} />
      {(!directIsland || new URLSearchParams(location.search).get('entryAsyncCompile')==='1') && <IslandShaderPreparation settled={exhibitsReady && skyReady} />}
      <HiddenIslandScheduler preparing={phase === 'intro' && (!islandPrepared || (shipGpuReleased && !islandVisibleQualityReady))} />
      <HighGateMeter />
      {performanceMode && <PerfTierMeter />}
      <Suspense fallback={null}>
        <Sky onEnvironmentReady={() => setSkyReady(true)} />
        <Lights shadowEdge={concessions.shadowMapSize} />
        {/* Explicit diagnostics only: a full-scene compile and two extra
            private draws on the warp path can otherwise contend with HX-9. */}
        {islandPrepared && phase === 'intro' &&
          new URLSearchParams(window.location.search).get('landingGpuPreflight') === 'on' &&
          <LandingGpuPreflight />}
        <Phenomena />
        <Platform />
        <group visible={!campusUp}>
          <Exhibits staged={phase === 'intro'} onAllMounted={() => setExhibitsReady(true)} />
        </group>
        <Player />
        {/* Không gian riêng của gallery: dựng ở gốc của cảnh, không thuộc đảo. */}
        <OrbSpace entry={[EXHIBITS.orb.x, 6.8, EXHIBITS.orb.z]} />
        {exhibitsReady && realityReady && <RealityHost />}
        <FloatingPanel />
        <SpatialHint />
        <SpatialWelcome />
        <HexLocalVideo />
        {officialYoutubeMode && <HexVideoLayer />}
        <HexStageVideoLink />
        {officialYoutubeMode && <HexPlayerControls />}
        <Post low={low} portalOnly={postProbeOff} filmPasses={!concessions.dropFilmPasses} bloomLevels={performanceMode ? concessions.bloomLevels : undefined} />
        {exhibitsReady && skyReady &&
          <IslandFirstPaintGate onReady={() => setIslandPrepared(true)} />}
        {islandPrepared && shipGpuReleased && !islandVisibleQualityReady &&
          <IslandVisibleQualityGate onReady={() => setIslandVisibleQualityReady(true)} />}
      </Suspense>
    </Canvas>
  )
}
