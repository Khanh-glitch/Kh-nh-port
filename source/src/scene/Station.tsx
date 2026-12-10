import { Suspense, useEffect, useMemo, useRef } from 'react'
import { PanelText } from './PanelText'
import { IslandMiniature, MINI_Y } from './IslandMiniature'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { create } from 'zustand'
import { DISC_R, EXHIBIT_LIST, EXHIBITS, PROFILES, openExternal, type ExhibitId } from '../layout'
import { type PanelId } from '../content'
import { audio, type Bus } from '../audio'
import { toast } from '../store'
import { player } from '../world'
import { beamGeometry, beamMaterial, canvasTex, glowTexture, rbox } from '../gfx'
import { Hit } from './Hit'
import { Label, SPATIAL_FONT } from './Label'
import { PadRing, useWorldColliders, worldPos } from './common'
import { openPanel } from './Player'
import { kit, led } from './kit/materials'
import { TAU, latheHard, merge, placed, strut, sweep, v3 } from './kit/geo'

// ---------------------------------------------------------------------------
// MENNIVERSE CONTROL TOWER — bàn điều hướng của đảo.
// Trái tim của đảo: quảng trường tròn, bàn điều hướng giữa tâm chiếu một MÔ HÌNH TỈ LỆ THẬT của đĩa
// (toạ độ lấy từ layout.ts, vị trí & hướng nhìn của chính người xem cập nhật theo thời gian thực),
// vòng thông tin "halo" gắn trên 6 trụ cong, ba kiosk (hồ sơ · danh mục · liên kết).
// Toàn bộ dữ liệu hiển thị đến từ content.ts / layout.ts (PANELS, STUDIO, PROFILES, EXHIBITS).
// ---------------------------------------------------------------------------
const ex = EXHIBITS.station
const HOLO_R = 1.72
const HOLO_S = HOLO_R / DISC_R
const HOLO_Y = MINI_Y
const HALO_Y = 6.4
const HALO_R = 6.0
const N_PYLON = 6
const rPylon = (t: number) => 7.6 - 3.5 * Math.pow(t, 1.8)
const PANEL_OF: Record<string, PanelId> = { orb: 'orb', piano: 'piano', rubik: 'rubik', robot: 'robot', cinema: 'cinema', stage: 'stage', products: 'products', beacon: 'beacon', station: 'about' }
const NODES = EXHIBIT_LIST.filter((e) => e.id !== 'station')
const ACCENT = '#7fdcff'

export const useStation = create<{ focus: ExhibitId | null; setFocus: (f: ExhibitId | null) => void }>((set) => ({ focus: null, setFocus: (focus) => set({ focus }) }))

// Direction labels and controls are scene text and meshes rather than a
// pre-painted interface texture. The atlas floor texture remains a material.
const HALO_COPY: Record<string, [string, string]> = {
  achievements: ['UX CREATOR', 'Ý tưởng → trải nghiệm'],
  projects: ['GAME PRODUCT', 'Chơi · Phản hồi · Lặp lại'],
  domains: ['VIDEO EDITOR', 'Nhịp dựng kể câu chuyện'],
  overview: ['LÊ QUỐC KHÁNH', 'Sáng tạo có thể trải nghiệm'],
  connect: ['CÙNG LÀM ĐIỀU TIẾP THEO', 'Kết nối với Khánh'],
}

function plazaTexture() {
  const S = 2048
  const pm = S / (2 * 9.4)
  return canvasTex(S, S, (c) => {
    c.clearRect(0, 0, S, S)
    const cx = S / 2
    const ring = (r: number, w: number, col: string, a: number, dash?: number[]) => {
      c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = w; if (dash) c.setLineDash(dash)
      c.beginPath(); c.arc(cx, cx, r * pm, 0, TAU); c.stroke(); c.restore()
    }
    ring(9.2, 5, ACCENT, 0.95)
    ring(8.7, 2, '#b66bff', 0.6)
    ring(7.0, 2, ACCENT, 0.35, [pm * 0.4, pm * 0.3])
    ring(3.6, 3, ACCENT, 0.7)
    ring(3.05, 1.5, '#ffffff', 0.4)
    for (let i = 0; i < 360; i += 2) {
      const a = (i / 180) * Math.PI
      const big = i % 10 === 0
      const r0 = 8.85
      const r1 = r0 + (big ? 0.28 : 0.13)
      c.globalAlpha = big ? 0.9 : 0.4
      c.strokeStyle = ACCENT
      c.lineWidth = big ? 3 : 1.5
      c.beginPath(); c.moveTo(cx + Math.sin(a) * r0 * pm, cx - Math.cos(a) * r0 * pm); c.lineTo(cx + Math.sin(a) * r1 * pm, cx - Math.cos(a) * r1 * pm); c.stroke()
    }
    c.globalAlpha = 1
    for (const e of NODES) {
      const L = Math.hypot(e.x, e.z)
      const dx = e.x / L
      const dz = e.z / L
      c.strokeStyle = e.color
      c.lineWidth = 5
      c.globalAlpha = 0.85
      c.beginPath(); c.moveTo(cx + dx * 3.7 * pm, cx + dz * 3.7 * pm); c.lineTo(cx + dx * 8.4 * pm, cx + dz * 8.4 * pm); c.stroke()
      for (let s = 4.2; s < 8; s += 0.7) {
        c.lineWidth = 3
        c.globalAlpha = 0.9
        const px = -dz
        const pz = dx
        c.beginPath()
        c.moveTo(cx + (dx * (s - 0.18) + px * 0.2) * pm, cx + (dz * (s - 0.18) + pz * 0.2) * pm)
        c.lineTo(cx + dx * (s + 0.18) * pm, cx + dz * (s + 0.18) * pm)
        c.lineTo(cx + (dx * (s - 0.18) - px * 0.2) * pm, cx + (dz * (s - 0.18) - pz * 0.2) * pm)
        c.stroke()
      }
    }

  })
}

/** Bệ lectern: nêm extrude từ profile mặt bên, mặt trên dốc về phía người dùng (+z). */
function lectern(W: number, D: number, hf: number, hb: number) {
  const s = new THREE.Shape()
  s.moveTo(-D / 2, 0)
  s.lineTo(D / 2, 0)
  s.lineTo(D / 2, hb - 0.06)
  s.lineTo(D / 2 - 0.06, hb)
  s.lineTo(-D / 2 + 0.05, hf)
  s.lineTo(-D / 2, hf - 0.08)
  s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: W - 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 })
  g.translate(0, 0, -(W - 0.03) / 2)
  g.rotateY(Math.PI / 2)
  return g
}

const KIOSKS = [
  { id: 'dossier', th: Math.PI / 2, title: 'CREATOR / HỒ SƠ', hint: 'Học vấn · Thực hành · Định hướng' },
  { id: 'directory', th: Math.PI / 2 + TAU / 3, title: 'EXPLORE / KHÁM PHÁ', hint: 'Chọn một trải nghiệm trên đảo' },
  { id: 'network', th: Math.PI / 2 + (2 * TAU) / 3, title: 'CONNECT / KẾT NỐI', hint: 'Liên hệ và xem tác phẩm gốc' },
]
const LINKS = Object.entries(PROFILES).filter(([,p]) => p.confirmed)

export function Station() {
  const K = kit()
  const busRef = useRef<Bus | null>(null)
  const focus = useStation((s) => s.focus)
  const holo = useRef<THREE.Group>(null)
  const nodeRefs = useRef<(THREE.Group | null)[]>([])
  const marker = useRef<THREE.Mesh>(null)
  const hlRef = useRef<THREE.Mesh>(null)
  const focusRing = useRef<THREE.Mesh>(null)
  const stripMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 } },
        vertexShader: /* glsl */ `varying float vY; void main(){ vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `uniform float uTime; varying float vY; void main(){ float d = fract(vY*3.0 - uTime*0.25); float p = smoothstep(0.0,0.04,d)*(1.0-smoothstep(0.06,0.3,d)); gl_FragColor = vec4(vec3(0.45,0.88,1.0)*(0.5+p*2.4), 0.95); }`,
      }),
    [],
  )
  const holoMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { uTime: { value: 0 } },
        vertexShader: /* glsl */ `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `
          uniform float uTime; varying vec2 vP;
          float ln(float x){ return 1.0 - smoothstep(0.0, 0.035, abs(fract(x + 0.5) - 0.5)); }
          void main(){
            float r = length(vP) / ${HOLO_R.toFixed(3)};
            float g = max(ln(vP.x * 6.0), ln(vP.y * 6.0));
            float rg = ln(r * 4.0);
            float rim = smoothstep(0.93, 1.0, r) * (1.0 - smoothstep(0.995, 1.0, r));
            float a = atan(vP.y, vP.x);
            float sw = pow(max(0.0, sin(a - uTime * 0.9) * 0.5 + 0.5), 14.0) * (1.0 - r);
            float m = 1.0 - smoothstep(0.985, 1.0, r);
            float al = (0.05 + g * 0.12 + rg * 0.22 + rim * 0.9 + sw * 0.3) * m;
            gl_FragColor = vec4(vec3(0.38, 0.85, 1.0) * 1.5, al);
          }`,
      }),
    [],
  )
  const plaza = useMemo(plazaTexture, [])
  // ----- hình học tĩnh
  const G = useMemo(() => {
    const pylons: THREE.BufferGeometry[] = []
    const strips: THREE.BufferGeometry[] = []
    const dirs = (th: number) => v3(Math.sin(th), 0, Math.cos(th))
    for (let k = 0; k < N_PYLON; k++) {
      const th = Math.PI / 6 + (k * TAU) / N_PYLON
      const d = dirs(th)
      const path = (t: number) => v3(d.x * rPylon(t), 12.2 * t, d.z * rPylon(t))
      pylons.push(sweep({ path, size: (t) => [0.55 - 0.4 * t, 0.95 - 0.65 * t], exponent: 2.9, steps: 48, ring: 28 }))
      strips.push(sweep({ path: (t) => v3(d.x * (rPylon(t) - (0.55 - 0.4 * t) + 0.012), 12.2 * t, d.z * (rPylon(t) - (0.55 - 0.4 * t) + 0.012)), size: () => [0.012, 0.045], exponent: 3, steps: 48, ring: 8 }))
    }
    const rings: THREE.BufferGeometry[] = []
    for (const y of [HALO_Y - 0.78, HALO_Y + 0.78]) rings.push(latheHard([[HALO_R - 0.08, y - 0.1], [HALO_R + 0.22, y - 0.1], [HALO_R + 0.22, y + 0.1], [HALO_R - 0.08, y + 0.1], [HALO_R - 0.08, y - 0.1]], 96))
    const crown = latheHard([[3.7, 12.1], [4.55, 12.1], [4.55, 12.45], [4.3, 12.5], [3.7, 12.5], [3.7, 12.1]], 96)
    const projector = merge([
      latheHard([[2.35, 9.5], [2.85, 9.5], [2.85, 9.8], [2.35, 9.8], [2.35, 9.5]], 64),
      ...Array.from({ length: 12 }, (_, i) => placed(new THREE.CylinderGeometry(0.1, 0.13, 0.34, 12), [Math.sin((i / 12) * TAU) * 2.6, 9.4, Math.cos((i / 12) * TAU) * 2.6])),
      ...Array.from({ length: N_PYLON }, (_, k) => {
        const th = Math.PI / 6 + (k * TAU) / N_PYLON
        return strut(v3(Math.sin(th) * rPylon(0.8), 9.75, Math.cos(th) * rPylon(0.8)), v3(Math.sin(th) * 2.6, 9.65, Math.cos(th) * 2.6), 0.05, 0.04, 8)
      }),
    ])
    const ped = merge([
      latheHard([[0, 0], [2.6, 0], [2.6, 0.08], [2.2, 0.16], [2.05, 0.2], [2.05, 0.8], [2.2, 0.84], [2.2, 0.93], [1.88, 0.95], [1.88, 0.8]], 64),
      latheHard([[2.22, 0.14], [2.22, 0.2], [2.08, 0.2], [2.08, 0.14]], 64),
    ])
    const plazaDisc = merge([
      latheHard([[9.25, 0], [10.0, 0], [10.0, 0.1], [9.85, 0.14], [9.3, 0.14], [9.25, 0.1]], 128),
      latheHard([[0, 0.1], [9.25, 0.1], [9.25, 0.14], [0, 0.14]], 128),
    ])
    const ticks: THREE.BufferGeometry[] = []
    for (let i = 0; i < 72; i++) ticks.push(placed(new THREE.BoxGeometry(0.04, 0.02, i % 6 === 0 ? 0.3 : 0.14), [Math.sin((i / 72) * TAU) * 9.6, 0.145, Math.cos((i / 72) * TAU) * 9.6], [0, (i / 72) * TAU, 0]))
    return { pylons: merge(pylons), strips: merge(strips), rings, crown, projector, ped, plazaDisc, ticks: merge(ticks), lectern: lectern(0.95, 0.72, 0.86, 1.14) }
  }, [])
  const pylonMat = useMemo(() => {
    const m = K.anodized.clone()
    if (m.bumpMap) { m.bumpMap = m.bumpMap.clone(); m.bumpMap.repeat.set(2, 7); m.bumpMap.needsUpdate = true }
    m.color.set('#232a38'); m.metalness = 1; m.roughness = 0.32
    return m
  }, [K])
  const beamGeo = useMemo(() => beamGeometry(60, 0.55, 0.12, 20), [])
  const beamMat = useMemo(() => beamMaterial('#b8ecff', 0.55), [])
  const coneGeo = useMemo(() => { const g = new THREE.CylinderGeometry(1.7, 0.45, 8, 40, 1, true); g.translate(0, -4, 0); return g }, [])
  const coneMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color('#7fdcff').multiplyScalar(0.7), transparent: true, opacity: 0.045, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }), [])
  const glow = glowTexture()

  useWorldColliders(ex, [
    { type: 'circle', x: 0, z: 0, r: 2.45 },
    ...Array.from({ length: N_PYLON }, (_, k) => ({ type: 'circle' as const, x: Math.sin(Math.PI / 6 + (k * TAU) / N_PYLON) * 7.6, z: Math.cos(Math.PI / 6 + (k * TAU) / N_PYLON) * 7.6, r: 0.75 })),
    ...KIOSKS.map((k) => ({ type: 'circle' as const, x: Math.sin(k.th) * 4.7, z: Math.cos(k.th) * 4.7, r: 0.6 })),
  ])
  useEffect(() => {
    busRef.current = audio.createBus('station', worldPos(ex, 0, 2, 0), { ref: 4, rolloff: 1.2, maxDist: 70, reverb: 0.5, gain: 0.5 })
  }, [])

  const pick = (id: ExhibitId) => {
    if (useStation.getState().focus === id) { openPanel(PANEL_OF[id]); return }
    useStation.getState().setFocus(id)
    if (busRef.current) audio.cubeClick(busRef.current, 0.7)
    toast(`${EXHIBITS[id].name} — chạm lần nữa để mở hồ sơ`)
  }
  const cycle = (d: number) => {
    const cur = useStation.getState().focus
    const i = cur ? NODES.findIndex((n) => n.id === cur) : -1
    useStation.getState().setFocus(NODES[(i + d + NODES.length) % NODES.length].id)
    if (busRef.current) audio.cubeClick(busRef.current, 0.5)
  }

  const tmp = useMemo(() => new THREE.Vector3(), [])
  useFrame((state) => {
    const t = state.clock.elapsedTime
    stripMat.uniforms.uTime.value = t
    holoMat.uniforms.uTime.value = t
    beamMat.uniforms.uIntensity.value = 0.45 + Math.sin(t * 1.3) * 0.08
    coneMat.opacity = 0.04 + Math.sin(t * 2.1) * 0.008
    if (holo.current) holo.current.position.y = HOLO_Y
    if (marker.current) {
      marker.current.position.set(player.pos.x * HOLO_S, 0.50, player.pos.z * HOLO_S)
      marker.current.rotation.y = player.yaw
      const s = 1 + 0.2 * Math.sin(t * 5)
      marker.current.scale.setScalar(s)
    }
    const f = useStation.getState().focus
    nodeRefs.current.forEach((g, i) => {
      if (!g) return
      const sel = NODES[i].id === f
      g.scale.setScalar(sel ? 1.08 : 1)
    })
    if (focusRing.current) {
      focusRing.current.visible = !!f
      if (f) {
        focusRing.current.position.set(EXHIBITS[f].x * HOLO_S, 0.02, EXHIBITS[f].z * HOLO_S)
        const s = 1 + ((t * 0.9) % 1) * 1.6
        focusRing.current.scale.set(s, s, s)
        ;(focusRing.current.material as THREE.MeshBasicMaterial).opacity = 1 - ((t * 0.9) % 1)
        ;(focusRing.current.material as THREE.MeshBasicMaterial).color.set(EXHIBITS[f].color).multiplyScalar(2.2)
      }
    }
    if (hlRef.current) {
      hlRef.current.visible = !!f
      if (f) {
        const e = EXHIBITS[f]
        const L = Math.hypot(e.x, e.z)
        hlRef.current.position.set((e.x / L) * 6.1, 0.17, (e.z / L) * 6.1)
        hlRef.current.rotation.y = Math.atan2(e.x, e.z)
        ;(hlRef.current.material as THREE.MeshBasicMaterial).color.set(e.color).multiplyScalar(1.4 + 0.9 * Math.sin(t * 4))
      }
    }
    void tmp
  })

  return (
    <group position={[ex.x, 0, ex.z]}>
      <PadRing radius={10.3} color={ex.color} />
      <Label title="MENNIVERSE CONTROL TOWER" sub="UX Creator · Game Product · Video Editor" color={ex.color} position={[0, 15.4, 0]} scale={1.7} fadeFar={130} />

      {/* ---- quảng trường ---- */}
      <mesh geometry={G.plazaDisc} material={K.titanium} receiveShadow />
      <mesh position={[0, 0.141, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[9.25, 96]} />
        <meshStandardMaterial color="#0a1018" metalness={0.8} roughness={0.28} envMapIntensity={0.8} />
      </mesh>
      <mesh position={[0, 0.151, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[18.8, 18.8]} />
        <meshBasicMaterial map={plaza.tex} transparent toneMapped={false} depthWrite={false} />
      </mesh>
      <Suspense fallback={null}>
        {NODES.map((e) => {
          const length = Math.hypot(e.x, e.z)
          return <group key={e.id} position={[e.x / length * 6.1, 0.18, e.z / length * 6.1]} rotation={[-Math.PI / 2, 0, -Math.atan2(e.x, e.z)]}>
            <PanelText width={2.25} height={.65} font={SPATIAL_FONT} fontSize={0.22} color={e.color}>{e.name.toUpperCase()}</PanelText>
          </group>
        })}
        {[['N', 0, -7.7], ['E', 7.7, 0], ['S', 0, 7.7], ['W', -7.7, 0]].map(([name, x, z]) => <PanelText width={.7} height={.6} key={String(name)} font={SPATIAL_FONT} position={[Number(x), 0.18, Number(z)]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.5} color={ACCENT}>{String(name)}</PanelText>)}
      </Suspense>
      <mesh geometry={G.ticks} material={K.bronze} />
      <mesh ref={hlRef} visible={false}>
        <boxGeometry args={[0.28, 0.02, 4.8]} />
        <meshBasicMaterial toneMapped={false} />
      </mesh>

      {/* ---- bàn điều hướng ---- */}
      {/* The complete original island extends 26 m below its surface. A lower
          table leaves its uniformly-scaled underside above the glass. */}
      <mesh geometry={G.ped} scale={[1,.58,1]} material={K.gunmetal} castShadow receiveShadow />
      <mesh position={[0, 0.555, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.86, 64]} />
        <meshBasicMaterial map={plaza.tex} toneMapped={false} color="#9fd8ff" />
      </mesh>
      <mesh position={[0, 0.575, 0]} rotation={[-Math.PI / 2, 0, 0]} material={K.glassSmoke}>
        <circleGeometry args={[1.88, 64]} />
      </mesh>
      <group ref={holo} position={[0, HOLO_Y, 0]}>
        <IslandMiniature />
        <mesh position={[0,.006,0]} rotation={[-Math.PI / 2, 0, 0]} material={holoMat}>
          <circleGeometry args={[HOLO_R, 96]} />
        </mesh>
        {NODES.map((e, i) => (
          <group key={e.id} ref={(g) => { nodeRefs.current[i] = g }} position={[e.x * HOLO_S, 0, e.z * HOLO_S]}>
            <mesh position={[0, .65, 0]} material={led(e.color, 1.8)}><cylinderGeometry args={[0.007, 0.007, 0.4, 6]} /></mesh>
            <mesh position={[0, .87, 0]} material={led(e.color, 3)}><octahedronGeometry args={[0.04, 0]} /></mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} material={led(e.color, 2)}><ringGeometry args={[0.07, 0.085, 24]} /></mesh>
            <Hit id={`atlas-${e.id}`} label={e.name} hint="Chạm để xem · chạm lần nữa để mở hồ sơ" maxDist={14} size={[0.3, 0.7, 0.3]} position={[0, .75, 0]} onClick={() => pick(e.id)} />
          </group>
        ))}
        <mesh ref={marker} rotation={[0, 0, 0]}>
          <coneGeometry args={[0.035, 0.12, 4]} />
          <meshBasicMaterial color={new THREE.Color('#ffffff').multiplyScalar(3)} toneMapped={false} />
        </mesh>
        <mesh ref={focusRing} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <ringGeometry args={[0.08, 0.1, 32]} />
          <meshBasicMaterial transparent toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
        {focus && <Label title={EXHIBITS[focus].name} color={EXHIBITS[focus].color} position={[0, 1.3, 0]} scale={0.22} fadeNear={0} fadeFar={50} />}
        <sprite position={[0, 0.05, 0]} scale={[4.2, 4.2, 1]}>
          <spriteMaterial map={glow} color="#7fdcff" transparent opacity={0.14} blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
      </group>
      <Hit id="station" label="MENNIVERSE CONTROL TOWER" hint="Mở hồ sơ tổng quan" panel="about" maxDist={60} shape="cylinder" size={[2.2, .55, 0]} position={[0, .275, 0]} />
      <mesh position={[0, 9.55, 0]} geometry={coneGeo} material={coneMat} />

      {/* ---- trụ cong + vòng thông tin + vương miện ---- */}
      <mesh geometry={G.pylons} material={pylonMat} castShadow receiveShadow />
      <mesh geometry={G.strips} material={stripMat} />
      <mesh geometry={G.crown} material={K.titanium} castShadow />
      <mesh geometry={G.projector} material={K.gunmetal} castShadow />
      {Array.from({ length: 12 }, (_, i) => (
        <mesh key={i} position={[Math.sin((i / 12) * TAU) * 2.6, 9.22, Math.cos((i / 12) * TAU) * 2.6]} rotation={[Math.PI / 2, 0, 0]} material={led('#bdeaff', 3)}>
          <circleGeometry args={[0.09, 12]} />
        </mesh>
      ))}
      <mesh position={[0, 12.5, 0]} geometry={beamGeo} material={beamMat} />
      {G.rings.map((g, i) => <mesh key={i} geometry={g} material={K.titanium} castShadow />)}
      {Array.from({ length: 6 }, (_, k) => {
        const th = (k * TAU) / 6
        const key = ['achievements', 'projects', 'domains', 'overview', 'focus', 'connect'][k]
        // th=0 là hướng nam (+z); OVERVIEW nằm ở phía bắc (th=π) để người đứng giữa quảng trường nhìn thẳng vào
        const thArc = 0.9
        const copy = key === 'focus' ? ['CÔNG TRÌNH TRÊN ĐẢO', focus ? EXHIBITS[focus].name : 'Chọn một công trình'] : HALO_COPY[key]
        return (
          <group key={k}>
            <mesh position={[0, HALO_Y, 0]} rotation={[0, 0, 0]}>
              <cylinderGeometry args={[HALO_R, HALO_R, 1.4, 32, 1, true, th - thArc / 2, thArc]} />
              <meshStandardMaterial color="#071321" metalness={0.65} roughness={0.4} side={THREE.BackSide} />
            </mesh>
            <mesh position={[0, HALO_Y, 0]}>
              <cylinderGeometry args={[HALO_R + 0.1, HALO_R + 0.1, 1.4, 32, 1, true, th - thArc / 2, thArc]} />
              <meshStandardMaterial color="#091421" metalness={0.6} roughness={0.45} />
            </mesh>
            <group position={[Math.sin(th) * (HALO_R - 0.65), HALO_Y, Math.cos(th) * (HALO_R - 0.65)]} rotation={[0, th + Math.PI, 0]}>
              <mesh position={[0, 0, -.035]}><boxGeometry args={[4.6,1.3,.06]} /><meshStandardMaterial color="#071321" roughness={.7}/></mesh>
              <mesh position={[0, -0.55, 0]}><boxGeometry args={[3.8, 0.035, 0.05]} /><meshBasicMaterial color={ACCENT} toneMapped={false} /></mesh>
              <Suspense fallback={null}>
                <PanelText width={4.15} height={.26} font={SPATIAL_FONT} fontSize={0.2} position={[0, 0.33, 0.06]} color={ACCENT} anchorX="center" anchorY="middle">{copy[0]}</PanelText>
                <PanelText width={4.15} height={.56} font={SPATIAL_FONT} fontSize={0.30} position={[0, -0.04, 0.06]} color="white" anchorX="center" anchorY="middle">{copy[1]}</PanelText>
              </Suspense>
            </group>
            <Hit
              id={`halo-${key}`}
              label={copy[0]}
              hint={key==='projects'?'Khám phá bốn dự án game':key==='domains'?'Mở chương trình phim':key==='connect'?'Mở kênh liên hệ':'Mở hồ sơ chi tiết'}
              maxDist={40}
              size={[5.2, 1.4, 0.4]}
              position={[Math.sin(th) * (HALO_R - 0.1), HALO_Y, Math.cos(th) * (HALO_R - 0.1)]}
              rotation={[0, th, 0]}
              onClick={() => { const f = useStation.getState().focus; openPanel(key==='projects'?'robot':key==='domains'?'cinema':key==='connect'?'beacon':key==='achievements'?'products':key==='focus'&&f?PANEL_OF[f]:'about') }}
            />
          </group>
        )
      })}

      {/* ---- ba kiosk ---- */}
      {KIOSKS.map((k, i) => (
        <group key={k.id} position={[Math.sin(k.th) * 4.7, 0, Math.cos(k.th) * 4.7]} rotation={[0, k.th + Math.PI, 0]}>
          <mesh position={[0, 0.04, 0]} geometry={rbox(1.2, 0.08, 1.0, 0.03)} material={K.titanium} />
          <mesh position={[0, 0.08, 0]} geometry={G.lectern} material={K.anodized} castShadow receiveShadow />
          <mesh position={[0, 0.09, 0.4]} material={led(ACCENT, 1.6)}><boxGeometry args={[0.9, 0.012, 0.012]} /></mesh>
          <group position={[0, 1.04, 0.0]} rotation={[-1.0, 0, 0]}>
            <mesh position={[0, 0, -0.01]} geometry={rbox(0.86, 0.62, 0.03, 0.015)} material={K.screenGlass} />
            <mesh position={[0, 0, 0.007]}><boxGeometry args={[0.80, 0.56, 0.025]} /><meshBasicMaterial color="#071421" /></mesh>
            {i === 0 && <mesh position={[0, -0.10, 0.022]}><boxGeometry args={[0.5, 0.08, 0.025]} /><meshBasicMaterial color="#16405a" /></mesh>}
            {i === 1 && [-0.25, -0.15, 0.12].map((x, j) => <mesh key={j} position={[x, -0.12, 0.022]}><boxGeometry args={[j === 2 ? 0.28 : 0.08, 0.08, 0.025]} /><meshBasicMaterial color={j === 2 ? '#16405a' : '#223140'} /></mesh>)}
            {i === 2 && LINKS.map(([slug], j) => <mesh key={slug} position={[-0.155 + (j % 2) * 0.31, 0.12 - Math.floor(j / 2) * 0.105, 0.022]}><boxGeometry args={[0.29, 0.085, 0.025]} /><meshBasicMaterial color="#163049" /></mesh>)}
            <Suspense fallback={null}>
              <PanelText width={.56} height={.09} font={SPATIAL_FONT} position={[0, 0.225, 0.06]} fontSize={0.03} color={ACCENT}>{k.title}</PanelText>
              {i === 0 && <>
                <PanelText width={.56} height={.09} font={SPATIAL_FONT} position={[0, 0.075, 0.06]} fontSize={0.044} maxWidth={0.56} color="white">LÊ QUỐC KHÁNH</PanelText>
                <PanelText width={.56} height={.09} font={SPATIAL_FONT} position={[0, -0.10, 0.06]} fontSize={0.029} color={ACCENT}>MỞ HỒ SƠ ĐẦY ĐỦ &gt;</PanelText>
              </>}
              {i === 1 && <>
                <PanelText width={.56} height={.09} font={SPATIAL_FONT} position={[0, 0.075, 0.06]} fontSize={0.038} maxWidth={0.56} color={focus ? EXHIBITS[focus].color : 'white'}>{focus ? EXHIBITS[focus].name : 'Chạm bản đồ để bắt đầu'}</PanelText>
                <PanelText font={SPATIAL_FONT} position={[-0.25, -0.12, 0.06]} width={.07} height={.07} fontSize={0.04} color="white">‹</PanelText>
                <PanelText font={SPATIAL_FONT} position={[-0.15, -0.12, 0.06]} width={.07} height={.07} fontSize={0.04} color="white">›</PanelText>
                <PanelText font={SPATIAL_FONT} position={[0.12, -0.12, 0.06]} width={.26} height={.07} fontSize={0.025} color={ACCENT}>MỞ HỒ SƠ</PanelText>
              </>}
              {i === 2 && LINKS.map(([slug], j) => <PanelText width={.26} height={.065} key={slug} font={SPATIAL_FONT} position={[-0.155 + (j % 2) * 0.31, 0.12 - Math.floor(j / 2) * 0.105, 0.06]} fontSize={0.03} maxWidth={0.28} color="white">{slug.toUpperCase()} &gt;</PanelText>)}
            </Suspense>
            {i === 0 && <Hit id="kiosk-dossier" label="DOSSIER" hint={k.hint} panel="about" maxDist={9} size={[0.64, 0.4, 0.2]} />}
            {i === 1 && (
              <>
                <Hit id="kiosk-prev" label="Hạng mục trước" hint="Duyệt danh mục" maxDist={9} size={[0.14, 0.1, 0.2]} position={[-0.25, -0.12, 0.03]} onClick={() => cycle(-1)} />
                <Hit id="kiosk-next" label="Hạng mục tiếp" hint="Duyệt danh mục" maxDist={9} size={[0.14, 0.1, 0.2]} position={[-0.15, -0.12, 0.03]} onClick={() => cycle(1)} />
                <Hit id="kiosk-open" label="Mở hồ sơ hạng mục" hint="Mở bảng chi tiết" maxDist={9} size={[0.29, 0.1, 0.2]} position={[0.12, -0.12, 0.03]} onClick={() => { const f = useStation.getState().focus; if (f) openPanel(PANEL_OF[f]); else toast('Chọn một nút trên bàn điều hướng trước') }} />
              </>
            )}
            {i === 2 && LINKS.map(([slug, p], j) => (
              <Hit key={slug} id={`kiosk-link-${slug}`} label={slug.toUpperCase()} hint={p.confirmed ? 'Mở trang cá nhân' : 'Mở thư mục dự án'} maxDist={9} size={[0.29, 0.09, 0.2]} position={[-0.155 + (j % 2) * 0.31, 0.12 - Math.floor(j / 2) * 0.105, 0.03]} onClick={() => openExternal(p.url)} />
            ))}
          </group>
        </group>
      ))}
    </group>
  )
}
