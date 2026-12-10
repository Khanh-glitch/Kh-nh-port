import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, Sparkles, Text } from '@react-three/drei'
import * as THREE from 'three'
import { EXHIBITS } from '../layout'
import { audio, type Bus } from '../audio'
import { openPanel, resumeGame } from './Player'
import { toast, useStore } from '../store'
import { beamGeometry, beamMaterial, rbox } from '../gfx'
import { Hit } from './Hit'
import { Label, SPATIAL_FONT } from './Label'
import { PadRing, mats, useWorldColliders, worldPos } from './common'

const ex = EXHIBITS.products
const R = 4.7
/**
 * The five phone screens. `live` is the app's REAL web URL, framed in place on
 * the screen itself via drei <Html transform> (coplanar with the glass). The
 * Only the app the visitor explicitly selects is mounted. Its exit and
 * original-source controls live in the physical phone glass.
 * `null` means no public build is available, so that phone keeps its project
 * identity card and opens the dossier instead.
 */
export const APPS: {
  name: string
  sub: string
  color: string
  tag: string
  headline: string
  facts: string[]
  live: string | null
}[] = [
  { name:'EventFlow Pro',sub:'Không gian agency sự kiện',color:'#ff4fd8',tag:'MẪU THỬ QUY TRÌNH',
    headline:'VẬN HÀNH SỰ KIỆN',
    facts:['Brief khách → phạm vi','Hạng mục → bảng dự toán','Báo giá → đề xuất PDF'],
    live: null },
  { name:'MathPath',sub:'Nền tảng học Toán',color:'#38d9ff',tag:'WEB APP THẬT · WORKERS.DEV',
    headline:'HỆ THỐNG HỌC TẬP',
    facts:['Bảng tương tác Living Board','Bản đồ kỹ năng & luyện tập','mathpath.mencan308.workers.dev'],
    live: 'https://mathpath.mencan308.workers.dev/' },
  { name:'MENNIVERSE',sub:'Hồ sơ 3D tương tác',color:'#5dffb0',tag:'WEB THẬT · PAGES.DEV',
    headline:'WEBGL TƯƠNG TÁC',
    facts:['Không gian HX—9','Triển lãm 3D & HUD','menniverse.pages.dev'],
    live: 'https://menniverse.pages.dev/' },
  { name:'Ragnarok',sub:'The Last Island · VEYRA',color:'#ffb84d',tag:'WEB THẬT · GITHUB PAGES',
    headline:'THẾ GIỚI SINH TỒN',
    facts:['VEYRA · hòn đảo sinh tồn','Bản web 1 file · chơi ngay','Soul-of-Hero · GitHub Pages'],
    live: 'https://khanh-glitch.github.io/Soul-of-Hero/web/releases/SOH-GAMEPLAY-M1-M4.html' },
  { name:'APEX CHAOS',sub:'Game đấu trường trình duyệt',color:'#9a6bff',tag:'WEB THẬT · PAGES.DEV',
    headline:'GAME TRÌNH DUYỆT',
    facts:['Hệ thống đấu trường 2D','Đa nhân vật & chiến đấu','apex-chaos.pages.dev'],
    live: 'https://apex-chaos.pages.dev/' },
]

export function Products() {
  const busRef = useRef<Bus | null>(null)
  const ring = useRef<THREE.Group>(null)
  const holo = useRef<THREE.Mesh>(null)
  const holo2 = useRef<THREE.Mesh>(null)
  const rings = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)]
  const phones = useRef<(THREE.Group | null)[]>([])
  const screens = useRef<(HTMLDivElement | null)[]>([])
  const phonePos = useMemo(() => new THREE.Vector3(), [])
  const cameraPos = useMemo(() => new THREE.Vector3(), [])
  const phoneNormal = useMemo(() => new THREE.Vector3(), [])
  const phoneToCamera = useMemo(() => new THREE.Vector3(), [])
  const phoneRotation = useMemo(() => new THREE.Quaternion(), [])
  // MENNIVERSE is this same site. Prevent its embedded copy from repeatedly
  // embedding itself (or automatically loading more games inside games).
  const nestedPhone = new URLSearchParams(window.location.search).has('orbita-phone')
  const st = useRef({ sel: 0, ringAngle: 0, lastClick: -100, nextAuto: 7, last: [0, 0, 0, 0, 0], init: false }).current
  const liveApp = useStore((s) => s.liveApp)
  const phase = useStore((s) => s.phase)
  // Four independent web apps (including games and another WebGL portfolio)
  // must not all start while the island is landing and HX-9 is being freed.
  // Once nearby, keep them mounted so their real interfaces and state persist.
  const [previewsEnabled, setPreviewsEnabled] = useState(false)
  const beam = useMemo(() => beamGeometry(5.4, 0.45, 0.45, 20), [])
  const beamMat = useMemo(() => beamMaterial('#5dffb0', 1.1), [])

  useWorldColliders(ex, [{ type: 'circle', x: 0, z: 0, r: 1.7 }])
  useEffect(() => {
    busRef.current = audio.createBus('products', worldPos(ex, 0, 3.5, 0), { ref: 4, rolloff: 1.4, maxDist: 70, reverb: 0.3, gain: 0.8 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const select = (i: number) => {
    st.sel = i
    st.lastClick = performance.now() / 1000
    ;(window as unknown as {__orbitaPanelSelection?:{panel:string;index:number}})
      .__orbitaPanelSelection={panel:'products',index:i}
    const app = APPS[i]
    if (app.live && !(nestedPhone && app.name === 'MENNIVERSE')) {
      setPreviewsEnabled(true)
      // The phone shows the app's REAL web interface on its own screen (drei
      // <Html transform> coplanar with the glass), not an overlay.
      useStore.getState().setLiveApp(i)
      if (document.pointerLockElement) document.exitPointerLock()
      audio.uiOpen()
      toast(`Product Lab · ${app.name} · web thật`)
    } else {
      openPanel('products')
      toast(`Product Lab · ${app.name}`)
    }
    if (busRef.current) audio.cubeClick(busRef.current, 1.9)
  }

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    const cam = state.camera.position
    const dx = cam.x - ex.x
    const dz = cam.z - ex.z
    const landing = (window as unknown as {__orbitaLanding?:{active:boolean}}).__orbitaLanding
    if (phase === 'playing' && landing?.active === false && !previewsEnabled && dx * dx + dz * dz < 18 * 18) setPreviewsEnabled(true)
    const now = performance.now() / 1000
    if (now - st.lastClick > 12 && t > st.nextAuto && liveApp == null) {
      st.sel = (st.sel + 1) % APPS.length
      st.nextAuto = t + 7
    }
    // xoay vòng sao cho màn hình được chọn hướng về người xem
    const target = Math.atan2(dx, dz) - (st.sel * Math.PI * 2) / APPS.length
    let diff = target - st.ringAngle
    diff = Math.atan2(Math.sin(diff), Math.cos(diff))
    if (!st.init) {
      st.init = true
      st.ringAngle = target
    } else st.ringAngle += diff * (1 - Math.exp(-2.2 * dt))
    if (ring.current) ring.current.rotation.y = st.ringAngle

    state.camera.getWorldPosition(cameraPos)
    phones.current.forEach((g, i) => {
      if (!g) return
      // CSS3D elements otherwise show through the back of the physical phone.
      // Keep the iframe mounted while it turns, so its app state is preserved.
      const screen = screens.current[i]
      if (screen) {
        g.getWorldPosition(phonePos)
        g.getWorldQuaternion(phoneRotation)
        phoneNormal.set(0, 0, 1).applyQuaternion(phoneRotation)
        screen.style.visibility = phoneNormal.dot(phoneToCamera.subVectors(cameraPos, phonePos)) > 0 ? 'visible' : 'hidden'
      }
      // A phone running an app swells toward the camera so the live UI is legible.
      const selected = liveApp === i || (liveApp == null && i === st.sel)
      const s = liveApp === i ? 2.15 : i === st.sel ? 1.3 : 0.88
      g.scale.setScalar(g.scale.x + (s - g.scale.x) * (1 - Math.exp(-5 * dt)))
      const y = (selected ? 0.5 : 0) + Math.sin(t * 1.1 + i * 1.7) * 0.12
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
        <Sparkles count={70} scale={[3.4, 6, 3.4]} size={4} speed={0.5} color="#5dffb0" position={[0, -1, 0]} />
        <pointLight color="#5dffb0" intensity={60} distance={14} decay={2} />
      </group>

      <group ref={ring} position={[0, 4.0, 0]}>
        {APPS.map((a, i) => {
          const ang = (i / APPS.length) * Math.PI * 2
          const showWeb = phase === 'playing' && liveApp === i && !!a.live && !(nestedPhone && a.name === 'MENNIVERSE')
          const frameUrl = a.name === 'MENNIVERSE' && a.live ? `${a.live}?orbita-phone=1` : a.live
          return (
            <group key={a.name} position={[Math.sin(ang) * R, 0, Math.cos(ang) * R]} rotation={[0, ang, 0]}>
              <group ref={(r) => { phones.current[i] = r }}>
                <mesh position={[0, 0, -0.012]} geometry={rbox(1.62, 3.26, 0.16, 0.24)}>
                  <meshBasicMaterial color={new THREE.Color(a.color).multiplyScalar(1.7)} toneMapped={false} />
                </mesh>
                <mesh geometry={rbox(1.56, 3.2, 0.18, 0.22)} material={mats.lacquer} castShadow />
                <mesh position={[0, 0, 0.095]}>
                  <planeGeometry args={[1.42, 2.92]} />
                  <meshBasicMaterial color="#05080c" toneMapped={false} />
                </mesh>
                {!showWeb && <group position={[0, 0, 0.11]}>
                  <mesh position={[0, 0.56, 0]}><torusGeometry args={[0.3, 0.012, 8, 32]} /><meshBasicMaterial color={a.color} toneMapped={false} /></mesh>
                  <mesh position={[0, 0.56, 0]}><octahedronGeometry args={[0.12, 0]} /><meshBasicMaterial color={a.color} wireframe toneMapped={false} /></mesh>
                  <Suspense fallback={null}>
                    <Text font={SPATIAL_FONT} position={[0, -0.03, 0.01]} fontSize={0.15} maxWidth={1.2} color="white">{a.name}</Text>
                    <Text font={SPATIAL_FONT} position={[0, -0.28, 0.01]} fontSize={0.07} maxWidth={1.15} color={a.color}>{a.live ? 'CHỌN ĐỂ MỞ WEB' : 'HỒ SƠ DỰ ÁN'}</Text>
                    {!a.live && <Text font={SPATIAL_FONT} position={[0, -0.52, 0.01]} fontSize={0.06} maxWidth={1.15} textAlign="center" color="#bfccd8">Chưa có bản web công khai</Text>}
                  </Suspense>
                </group>}
                {showWeb && frameUrl && (
                  <Html ref={(el) => { screens.current[i] = el }} transform pointerEvents={liveApp === i ? 'auto' : 'none'} position={[0, 0, 0.098]} scale={0.00394} zIndexRange={[45, 0]} style={{ width: 360, height: 740, borderRadius: 12, overflow: 'hidden', background: '#000', visibility: 'hidden' }}>
                    <div style={{display:'flex',flexDirection:'column',width:'100%',height:'100%',background:'#07121b'}}>
                      <div style={{display:'flex',alignItems:'center',gap:7,padding:'0 8px',height:38,flex:'0 0 38px',background:'#10232c',borderBottom:'1px solid #8db8bf55',color:'#dceee8',font:'700 12px system-ui'}}>
                        <span style={{flex:1,minWidth:0,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{a.name}</span>
                        <a href={a.live!} target="_blank" rel="noopener noreferrer" aria-label="Mở bản gốc" style={{color:'#9fe1bf',textDecoration:'none',padding:8}}>↗</a>
                        <button type="button" aria-label="Đóng ứng dụng" onClick={()=>{useStore.getState().setLiveApp(null);resumeGame()}} style={{color:'#fff',border:'1px solid #9fb7b477',background:'#1a3439',borderRadius:2,padding:'5px 8px',cursor:'pointer',fontWeight:700}}>✕</button>
                      </div>
                      <iframe src={frameUrl} title={a.name} allow="fullscreen; autoplay; gamepad; pointer-lock; clipboard-read; clipboard-write" style={{width:'100%',minHeight:0,flex:1,border:0,display:'block'}} />
                    </div>
                  </Html>
                )}
                <mesh position={[0, -1.7, 0]} rotation={[0, 0, 0]}>
                  <planeGeometry args={[0.01, 0.01]} />
                  <meshBasicMaterial visible={false} />
                </mesh>
                <Hit id={`product-${i}`} label={`${a.name} · ${a.sub}`} hint={a.live ? 'Chạy ứng dụng thật' : 'Chọn ứng dụng'} maxDist={40} size={[1.8, 3.4, 0.6]} position={[0, 0, 0.1]} onClick={() => select(i)} />
              </group>
            </group>
          )
        })}
      </group>
      {/* The pedestal used to have no onClick at all: clicking the most obvious
          part of the exhibit did nothing unless the visitor happened to hit a
          screen. Open the dossier's first screen, like "E" and like a screen
          click, and keep the five screens as the explicit selection path. */}
      <Hit id="product-base" label="Product Lab" hint="Mở hồ sơ sản phẩm" maxDist={30} panel="products" shape="cylinder" size={[1.8, 1.4, 0]} position={[0, 0.7, 0]} onClick={() => select(0)} />
    </group>
  )
}
