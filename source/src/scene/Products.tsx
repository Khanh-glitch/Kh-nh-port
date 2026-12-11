import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html, Text } from '@react-three/drei'
import * as THREE from 'three'
import { EXHIBITS, openExternal } from '../layout'
import { audio, type Bus } from '../audio'
import { openPanel, closeLiveApp, enableFreeLook } from './Player'
import { useStore } from '../store'
import { canvasRef } from '../world'
import { beamGeometry, beamMaterial, rbox } from '../gfx'
import { Hit } from './Hit'
import {PlayableCover} from './playableCover'
import {clickLocalFrame} from './localFrameInput'
import { OpticalSparkles } from './SpatialGlass'
import { Label, SPATIAL_FONT } from './Label'
import { PadRing, mats, useWorldColliders, worldPos } from './common'

const ex = EXHIBITS.products
const R = 4.7
/** Original content stays on rotating physical glass. Selection pauses motion,
 * loads only requested apps. A cooperative, origin-checked bridge can accept
 * crosshair input. Otherwise an explicit second press grants native browser
 * input on that same physical screen, with a visible way back to the world. */
export const APPS: {
  name: string
  sub: string
  color: string
  tag: string
  headline: string
  facts: string[]
  live: string
  projectId: string | null
  landscape?: boolean
  poster:string
  local?:string
  external?:boolean
}[] = [
  {name:'Heroes Assemble',sub:'Đấu trường · bản chơi trực tiếp',color:'#62ead4',tag:'GAME TRÌNH DUYỆT',headline:'HEROES ASSEMBLE',facts:[],
    poster:'heroes',landscape:true,live:'https://heroes-assemble.onrender.com/',projectId:'heroes-assemble'},
  {name:'RAGNAROK',sub:'The Last Island · VEYRA',color:'#ffb84d',tag:'GAME TRÌNH DUYỆT',headline:'RAGNAROK',facts:[],poster:'ragnarok',landscape:true,
    live:'https://soul-of-hero.vercel.app/',projectId:'ragnarok-the-last-island'},
  {name:'RIPPLE',sub:'Stillwater',color:'#fbd563',tag:'GAME TRÌNH DUYỆT',headline:'RIPPLE',facts:[],
    poster:'ripple',local:'./assets/apps/ripple/index.html',live:'https://ripple-five-xi.vercel.app/',projectId:'ripple'},
  {name:'MathPath',sub:'Nền tảng học Toán',color:'#38d9ff',tag:'HỌC TOÁN',headline:'MATHPATH',facts:[],
    poster:'mathpath',external:true,live:'https://mathpath.mencan308.workers.dev/',projectId:'mathpath'},
  {name:'APEX CHAOS',sub:'Đấu trường trình duyệt',color:'#9a6bff',tag:'GAME TRÌNH DUYỆT',headline:'APEX CHAOS',facts:[],
    poster:'apex',live:'https://apex-chaos.pages.dev/',projectId:'apex-chaos'},
]

export function Products() {
  const {gl}=useThree()
  // A stable CSS3D portal owns ALL five pages. Appending individual Html roots
  // to a concurrently reconciled Canvas parent could detach its first page.
  const phase=useStore(s=>s.phase)
  const previewPortal=useMemo(()=>{
    const host=document.createElement('div')
    host.dataset.productPreviews='true'
    // Html children carry their own z-index (up to 45). A positioned stacking
    // context contains them BELOW the early cockpit (25), even during prewarm.
    // Start hidden before attachment so no first-commit paint can leak out.
    host.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden;isolation:isolate;z-index:0;display:none'
    return {current:host}
  },[])
  useLayoutEffect(()=>{
    // Hide paint, NOT the app lifetime: all iframe DOM/src/session remain intact.
    // visibility alone is insufficient: Html sets visibility on descendants.
    previewPortal.current.style.display=phase==='playing'?'block':'none'
  },[phase,previewPortal])
  useEffect(()=>{
    const host=previewPortal.current
    gl.domElement.parentNode?.appendChild(host)
    return()=>host.remove()
  },[gl])
  const busRef = useRef<Bus | null>(null)
  const ring = useRef<THREE.Group>(null)
  const holo = useRef<THREE.Mesh>(null)
  const holo2 = useRef<THREE.Mesh>(null)
  const rings = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)]
  const phones = useRef<(THREE.Group | null)[]>([])
  const screens = useRef<(HTMLDivElement | null)[]>([])
  const frames = useRef<(HTMLIFrameElement | null)[]>([])
  const phonePos = useMemo(() => new THREE.Vector3(), [])
  const cameraPos = useMemo(() => new THREE.Vector3(), [])
  const phoneNormal = useMemo(() => new THREE.Vector3(), [])
  const phoneToCamera = useMemo(() => new THREE.Vector3(), [])
  const phoneRotation = useMemo(() => new THREE.Quaternion(), [])
  // Do not recursively start more remote previews when this world is embedded.
  const nestedPhone = new URLSearchParams(window.location.search).has('orbita-phone')
  const selectionOrigin=useRef(new THREE.Vector3())
  const bridgeReady=useRef(new Set<number>())
  const st = useRef({ ringAngle: 0 }).current
  const liveApp = useStore((s) => s.liveApp)
  const panelOpen=useStore(s=>s.panel!==null)
  // At most the selected original app runs. Unselected remote games cannot
  // be reliably suspended by postMessage without cooperation, so release them.
  const [nativeInput,setNativeInput]=useState<number|null>(null)
  const priorFree=useRef(false)
  useEffect(()=>{if(liveApp!==nativeInput&&nativeInput!==null){setNativeInput(null);useStore.getState().setFree(priorFree.current)}},[liveApp,nativeInput])
  const previewsEnabled=!nestedPhone
  const activity=useRef<boolean|null>(null)
  const beam = useMemo(() => beamGeometry(5.4, 0.45, 0.45, 20), [])
  const beamMat = useMemo(() => beamMaterial('#5dffb0', 1.1), [])

  useWorldColliders(ex, [{ type: 'circle', x: 0, z: 0, r: 1.7 }])
  useEffect(() => {
    busRef.current = audio.createBus('products', worldPos(ex, 0, 3.5, 0), { ref: 4, rolloff: 1.4, maxDist: 70, reverb: 0.3, gain: 0.8 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const reclaimPassiveFocus = () => {
    // Passive previews cannot steal focus; explicit native input is exempt.
    if(nativeInput===null&&(frames.current.some(frame=>frame && frame===document.activeElement)||(!document.hidden&&!document.hasFocus()&&document.activeElement===document.body))){
      (document.activeElement as HTMLElement).blur()
      canvasRef.el?.focus({preventScroll:true})
    }
  }
  useEffect(()=>{
    const receive=(e:MessageEvent)=>{
      const i=frames.current.findIndex(f=>f?.contentWindow===e.source)
      if(i<0||!APPS[i].live||e.origin!==new URL(APPS[i].live!).origin)return
      if(e.data?.type==='ORBITA_SPATIAL_READY')bridgeReady.current.add(i)
    }
    window.addEventListener('message',receive)
    return()=>window.removeEventListener('message',receive)
  },[])
  useEffect(()=>{
    let timer=0
    const check=()=>{window.clearTimeout(timer);timer=window.setTimeout(reclaimPassiveFocus,0)}
    window.addEventListener('blur',check)
    return()=>{window.removeEventListener('blur',check);window.clearTimeout(timer)}
  },[])

  const select = (i: number, hit?:THREE.Intersection) => {
    // MathPath alone is owner-approved external navigation; do not mount its
    // broken iframe or alter selection/input behavior of the other four apps.
    if(APPS[i].external){openExternal(APPS[i].live);return}
    const already=useStore.getState().liveApp===i
    if(!already){
      selectionOrigin.current.copy(cameraPos)
      useStore.getState().setLiveApp(i)
      useStore.getState().setPaused(false)
      audio.uiOpen()
      return
    }
    const app=APPS[i]
    if(!hit)return
    const local=hit.object.worldToLocal(hit.point.clone())
    const w=app.landscape?2.92:1.42,h=app.landscape?1.42:2.92
    const x=THREE.MathUtils.clamp(local.x/w+.5,0,1),y=THREE.MathUtils.clamp(.5-local.y/h,0,1)
    if(app.local){const frame=frames.current[i];if(frame)clickLocalFrame(frame,x,y);return}
    if(!bridgeReady.current.has(i)){
      priorFree.current=useStore.getState().freeMouse
      setNativeInput(i);enableFreeLook()
      return
    }
    frames.current[i]?.contentWindow?.postMessage({type:'ORBITA_SPATIAL_INPUT',action:'click',x,y},new URL(app.live!).origin)
  }

  useFrame((state, dt) => {
    reclaimPassiveFocus()
    const t = state.clock.elapsedTime
    const cam = state.camera.position
    const dx = cam.x - ex.x
    const dz = cam.z - ex.z
    const playing=useStore.getState().phase==='playing'&&!useStore.getState().paused&&dx*dx+dz*dz<18*18
    if(activity.current!==playing){
      activity.current=playing
      APPS.forEach((app,i)=>{if(app.live)frames.current[i]?.contentWindow?.postMessage({type:'ORBITA_SPATIAL_ACTIVITY',active:playing&&liveApp===i},new URL(app.live).origin)})
    }
    // Fixed angular velocity: no atan2(camera), no facing/chasing the visitor.
    if(liveApp==null)st.ringAngle+=Math.min(dt,.05)*.12
    else {
      const moved=cam.distanceToSquared(selectionOrigin.current)>2.5*2.5
      if(moved)closeLiveApp()
    }
    if(ring.current)ring.current.rotation.y=st.ringAngle

    state.camera.getWorldPosition(cameraPos)
    phones.current.forEach((g, i) => {
      if (!g) return
      // CSS3D elements otherwise show through the back of the physical phone.
      // Static original project covers use the same physical glass when idle.
      const screen = screens.current[i]
      if (screen) {
        g.getWorldPosition(phonePos)
        g.getWorldQuaternion(phoneRotation)
        phoneNormal.set(0, 0, 1).applyQuaternion(phoneRotation)
        // The anchored native reader has priority over CSS3D compositing,
        // but its open/close must not destroy the live page or its state.
        screen.style.visibility = !panelOpen && phoneNormal.dot(phoneToCamera.subVectors(cameraPos, phonePos)) > 0 ? 'visible' : 'hidden'
      }
      // Explicitly selected glass enlarges in place, never turns toward the visitor.
      const selected = liveApp === i
      const s = liveApp === i ? 1.3 : 0.88
      g.scale.setScalar(g.scale.x + (s - g.scale.x) * (1 - Math.exp(-5 * dt)))
      const y = (selected ? 0.5 : 0) + (liveApp===i?0:Math.sin(t * 1.1 + i * 1.7) * 0.12)
      g.position.y += (y - g.position.y) * (1 - Math.exp(-5 * dt))
    })
    if (holo.current) holo.current.rotation.set(t * 0.4, t * 0.6, 0)
    if (holo2.current) holo2.current.rotation.set(-t * 0.7, t * 0.3, t * 0.5)
    rings.forEach((r, i) => {
      if (r.current) r.current.rotation.set(Math.PI / 2 + Math.sin(t * 0.5 + i) * 0.5, t * (0.5 + i * 0.25), i)
    })
  })

  return (
    <group position={[ex.x, 0, ex.z]}>
      <PadRing radius={7.2} color={ex.color} />
      <PadRing radius={5.1} color="#ffffff" y={0.08} tube={0.03} intensity={1.2} />
      <Label title="Product Lab" sub="Web Tools · Digital Products" color={ex.color} position={[0, 8.6, 0]} scale={1.1} />

      <mesh position={[0, 0.3, 0]} material={mats.darkMetal} castShadow receiveShadow>
        <cylinderGeometry args={[1.5, 1.8, 0.6, 40]} />
      </mesh>
      <mesh position={[0, 0.65, 0]} material={mats.lacquer}>
        <cylinderGeometry args={[1.0, 1.35, 0.14, 40]} />
      </mesh>
      <PadRing radius={1.45} color={ex.color} y={0.6} tube={0.04} />
      <mesh position={[0, 0.75, 0]} geometry={beam} material={beamMat} />

      <group position={[0, 3.8, 0]}>
        <mesh ref={holo}>
          <icosahedronGeometry args={[1.15, 1]} />
          <meshBasicMaterial color={new THREE.Color('#5dffb0').multiplyScalar(2.2)} wireframe toneMapped={false} />
        </mesh>
        <mesh ref={holo2}>
          <octahedronGeometry args={[0.55, 0]} />
          <meshBasicMaterial color={new THREE.Color('#5dffb0').multiplyScalar(2)} toneMapped={false} transparent opacity={0.6} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        {rings.map((r, i) => (
          <mesh key={i} ref={r}>
            <torusGeometry args={[1.6 + i * 0.3, 0.015, 8, 100]} />
            <meshBasicMaterial color={new THREE.Color('#9ff').multiplyScalar(2.4)} toneMapped={false} />
          </mesh>
        ))}
        <OpticalSparkles count={70} scale={[3.4, 6, 3.4]} size={4} speed={0.5} color="#5dffb0" position={[0, -1, 0]} />
        <pointLight color="#5dffb0" intensity={60} distance={14} decay={2} />
      </group>

      <group ref={ring} name="product-carousel" position={[0, 4.0, 0]}>
        {APPS.map((a, i) => {
          const ang = (i / APPS.length) * Math.PI * 2
          const showWeb = previewsEnabled && liveApp===i && !a.external && !!a.live && !nestedPhone
          const frameUrl=a.local??a.live
          const poster='./assets/media/product-covers/'+a.poster+'.webp'
          const gw=a.landscape?2.92:1.42,gh=a.landscape?1.42:2.92
          const vw=a.landscape?740:360,vh=a.landscape?360:740
          const bw=a.landscape?3.2:1.56,bh=a.landscape?1.56:3.2
          return (
            <group key={a.name} position={[Math.sin(ang) * R, 0, Math.cos(ang) * R]} rotation={[0, ang, 0]}>
              <group name={`product-phone-${i}`} ref={(r) => { phones.current[i] = r }}>
                <mesh position={[0, 0, -0.012]} geometry={rbox(bw+.06, bh+.06, 0.16, 0.24)}>
                  <meshBasicMaterial color={new THREE.Color(a.color).multiplyScalar(1.7)} toneMapped={false} />
                </mesh>
                <mesh geometry={rbox(bw, bh, 0.18, 0.22)} material={mats.lacquer} castShadow />
                <mesh position={[0, 0, 0.095]}>
                  <planeGeometry args={[gw, gh]} />
                  <meshBasicMaterial color="#05080c" toneMapped={false} />
                </mesh>
                {!showWeb && <Html portal={previewPortal} ref={el=>{screens.current[i]=el}} transform pointerEvents="none" position={[0,0,.14]} distanceFactor={400*gw/vw} zIndexRange={[45,0]} style={{width:vw,height:vh,overflow:'hidden'}}>
                  <PlayableCover poster={poster} title={a.headline} caption={a.external?"Mở website MathPath ↗ · Tab mới":"Tâm ngắm · Bấm để khởi chạy"} eyebrow={a.tag} index={String(i+1).padStart(2,'0')+' / 05'} accent={a.color}/>
                </Html>}
                {showWeb && frameUrl && (
                  <Html portal={previewPortal} name="product-live-surface" ref={el=>{screens.current[i]=el}} transform pointerEvents={nativeInput===i?'auto':'none'} position={[0,0,.14]} distanceFactor={400*gw/vw} zIndexRange={[45,0]} style={{width:vw,height:vh,borderRadius:12,overflow:'hidden',background:'#000',visibility:'hidden'}}>
                    <div inert={!a.local&&nativeInput!==i} data-phone-owner={nativeInput===i?'interactive':'preview'} style={{width:'100%',height:'100%'}}>
                      <iframe ref={el=>{frames.current[i]=el}} inert={!a.local&&nativeInput!==i} data-product-frame={i} src={frameUrl} title={a.name} tabIndex={nativeInput===i?0:-1} allow="fullscreen; gamepad" loading="eager" referrerPolicy="strict-origin-when-cross-origin" onLoad={()=>{bridgeReady.current.delete(i);const target=frames.current[i]?.contentWindow,origin=new URL(frameUrl,document.baseURI).origin;target?.postMessage({type:'ORBITA_SPATIAL_HELLO',version:1},origin);target?.postMessage({type:'ORBITA_SPATIAL_ACTIVITY',active:activity.current===true},origin)}} style={{width:'100%',height:'100%',border:0,display:'block'}} />
                    </div>
                    {nativeInput===i&&<button type="button" onClick={closeLiveApp} style={{position:'absolute',left:10,bottom:10,zIndex:10,padding:14,fontSize:20,cursor:'pointer'}}>THẢ · Trở lại đảo</button>}
                  </Html>
                )}
                <Suspense fallback={null}>
                  <Text font={SPATIAL_FONT} position={[0,gh/2+.17,.16]} fontSize={.095} color="white" material-depthWrite={false}>{a.name}</Text>
                  {liveApp===i && <Text font={SPATIAL_FONT} position={[0,-gh/2-.16,.16]} fontSize={.055} maxWidth={bw} textAlign="center" color="#fff4cf" material-depthWrite={false}>{a.local?'Tâm ngắm điều khiển trực tiếp · Esc để rời':'PLAY đã mở trang gốc · bấm tiếp để dùng input của game'}</Text>}
                </Suspense>
                {liveApp===i && <>
                  <Hit id={`product-close-${i}`} label="Thả preview" maxDist={40} hint="Tiếp tục vòng quay" size={[bw/2,.2,.03]} position={[-bw/4,-gh/2-.43,.18]} onClick={closeLiveApp}/>
                  <Hit id={`product-source-${i}`} label="Mở bản gốc ↗" maxDist={40} hint="Mở liên kết bên ngoài" size={[bw/2,.2,.03]} position={[bw/4,-gh/2-.43,.18]} onClick={()=>openExternal(a.live)}/>
                  <Suspense fallback={null}><Text font={SPATIAL_FONT} position={[-bw/4,-gh/2-.43,.17]} fontSize={.06} color="white">Thả preview</Text><Text font={SPATIAL_FONT} position={[bw/4,-gh/2-.43,.17]} fontSize={.06} color="white">Bản gốc ↗</Text></Suspense>
                </>}
                <mesh position={[0, -1.7, 0]} rotation={[0, 0, 0]}>
                  <planeGeometry args={[0.01, 0.01]} />
                  <meshBasicMaterial visible={false} />
                </mesh>
                {/* World crosshair owns every glass selection; iframe focus stays inert. */}
                <Hit id={`product-${i}`} label={`${a.name} · ${a.sub}`} hint={a.external?"Mở website MathPath ở tab mới":"Chọn để dừng vòng quay · đi xa để thả"} maxDist={40} size={[gw,gh,.02]} position={[0,0,.16]} onClick={hit=>select(i,hit)} />
              </group>
            </group>
          )
        })}
      </group>
      {/* The pedestal used to have no onClick at all: clicking the most obvious
          part of the exhibit did nothing unless the visitor happened to hit a
          screen. Open the dossier's first screen, like "E" and like a screen
          click, and keep the five screens as the explicit selection path. */}
      <Hit id="product-base" label="Product Lab" hint="Mở hồ sơ sản phẩm" maxDist={30} panel="products" shape="cylinder" size={[1.8, 1.4, 0]} position={[0, 0.7, 0]} onClick={() => openPanel('products')} />
    </group>
  )
}
