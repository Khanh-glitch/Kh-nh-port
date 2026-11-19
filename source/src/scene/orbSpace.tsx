import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { EXHIBITS, openExternal } from '../layout'
import { Hit } from './Hit'
import { PERFORMANCE_PHOTOS, SHOWS, photoAllowed, type Photo, type Show } from '../stage/shows'
import { useShow } from '../stage/showState'
import { PROGRESS_PER_WHEEL, useOrbVisit } from './orbVisit'

/**
 * Không gian của Performance Gallery.
 *
 * Hình không gian lấy từ bản thiết kế chủ dự án gửi (SpatialStageCanvas): một
 * hành lang tối chạy theo trục Z, các tấm ảnh nổi xếp lệch nhau, một lớp khí
 * quyển phía sau và bụi sáng trôi. Ba thứ đổi theo yêu cầu:
 *
 *   1. Ảnh vòng quanh quả cầu đã bỏ; quả cầu đứng ở đầu hành lang, còn ảnh là
 *      ảnh biểu diễn của chính chủ portfolio, đặt trong các tấm nổi.
 *   2. Màu lấy từ `look` của show đang chạy trong `stage/shows.ts`.
 *   3. Ảnh lấy từ `PERFORMANCE_PHOTOS` — ảnh của chủ portfolio, không phải ảnh
 *      báo chí / khung hình video của sân khấu chính.
 *
 * Tấm ảnh là chỗ đặt ảnh: show chưa có ảnh được phép hiển thị thì khung vẫn
 * đứng đó, chỉ trống.
 *
 * Hành lang không nhìn thấy từ ngoài: nó chỉ được dựng khi khách đã bấm `E` ở
 * quả cầu, và khi ở trong thì cuộn/vuốt là đi dọc hành lang, `E` lần nữa là
 * lùi ra bằng một chuyển động. Luật phím nằm ở `./orbVisit`.
 */

const PANEL_W = 4.35
const PANEL_H = 2.75
const PANEL_GAP = 3.15
const FIRST_PANEL = 7.6
const MAX_PANELS = 8
const DUST = 220

// Đi bộ trong hành lang: mắt cao 1.72, từ sát cửa tới quá tấm cuối một nhịp.
const VISIT_EYE = 1.72
const VISIT_FROM = -(FIRST_PANEL - 4.6)
const VISIT_TO = -(FIRST_PANEL + (MAX_PANELS - 1) * PANEL_GAP + 3.4)
const VISIT_ENTER_SECONDS = 1.15
const VISIT_LEAVE_SECONDS = 0.9

// Hành lang chạy ra phía ngoài đảo (hướng từ tâm đảo qua quả cầu) để không chen
// vào các exhibit khác trên vòng đảo.
const ex = EXHIBITS.orb
export const CORRIDOR_YAW = Math.atan2(-ex.x, -ex.z)

const MOOD_FALLBACK = { background: '#06060d', blob1: '#2a1b52', blob2: '#101a3a', accent: '#b66bff' }

// một vector dùng lại: vòng lặp khung hình không được cấp phát mỗi nhịp
const tmpV = new THREE.Vector3()

export interface Mood {
  background: string
  blob1: string
  blob2: string
  accent: string
}

/** Màu của không gian = `look` của show đang chạy. */
export function moodFor(show: Show | null): Mood {
  if (!show) return MOOD_FALLBACK
  const colors = show.look.colors
  return {
    background: MOOD_FALLBACK.background,
    blob1: colors[0] ?? MOOD_FALLBACK.blob1,
    blob2: colors[1] ?? MOOD_FALLBACK.blob2,
    accent: show.look.accent || colors[0] || MOOD_FALLBACK.accent,
  }
}

/**
 * Ảnh của gallery.
 *
 * Là ảnh biểu diễn của chính chủ portfolio (`PERFORMANCE_PHOTOS`), đã lọc theo
 * MEDIA_POLICY — không phải `show.photos`: đó là tư liệu báo chí và khung hình
 * video của sân khấu chính, đúng cho trang của show, sai cho gallery này. Màu
 * thì vẫn đổi theo show đang chạy; chỉ ảnh là cố định thuộc về chủ dự án.
 */
export function panelsFor(): Photo[] {
  return PERFORMANCE_PHOTOS.filter(photoAllowed).slice(0, MAX_PANELS)
}

const PANEL_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying float vElevation;
  uniform float uTime;
  uniform float uFocus;
  void main(){
    vUv = uv;
    vec3 pos = position;
    // Trong không gian đi bộ, khoảng cách là tín hiệu chạm: tấm gần khách thì
    // phồng nhẹ lên, không cần con trỏ.
    float breath = sin(uv.x * 3.14159 + uTime * 0.6) * 0.035 * uFocus;
    pos.z += breath;
    vElevation = breath;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`

const PANEL_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  varying float vElevation;
  uniform sampler2D uTexture;
  uniform vec2 uTextureSize;
  uniform vec2 uPlaneSize;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uFocus;
  uniform float uHasTexture;
  uniform vec3 uAccent;

  vec2 coverUv(vec2 uv, vec2 texSize, vec2 planeSize){
    float rs = planeSize.x / planeSize.y;
    float ri = texSize.x / max(texSize.y, 1.0);
    return rs < ri
      ? vec2(uv.x * (ri / rs) + (1.0 - ri / rs) * 0.5, uv.y)
      : vec2(uv.x, uv.y * (rs / ri) + (1.0 - rs / ri) * 0.5);
  }

  void main(){
    vec2 uv = coverUv(vUv, uTextureSize, uPlaneSize);
    vec3 color = texture2D(uTexture, clamp(uv, 0.001, 0.999)).rgb;
    if (uHasTexture < 0.5) {
      // Khung trống khi show chưa có ảnh được phép hiển thị.
      color = vec3(0.02, 0.02, 0.035) + step(0.5, fract(vUv.y * 26.0)) * 0.014;
    }
    color += vElevation * 0.6 * uAccent;
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    color = mix(vec3(luma), color, mix(0.42, 1.0, uFocus));
    float borderX = step(vUv.x, 0.004) + step(0.996, vUv.x);
    float borderY = step(vUv.y, 0.007) + step(0.993, vUv.y);
    float border = clamp(borderX + borderY, 0.0, 1.0);
    color = mix(color, uAccent, border * (0.35 + uFocus * 0.5));
    gl_FragColor = vec4(color, uOpacity);
  }
`

const BACKDROP_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main(){
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const BACKDROP_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 uBackground;
  uniform vec3 uBlob1;
  uniform vec3 uBlob2;
  uniform vec3 uAccent;
  uniform float uTime;
  void main(){
    vec3 color = uBackground;
    float t = uTime * 0.25;
    vec2 c1 = vec2(0.5 + sin(t) * 0.16, 0.46 + cos(t * 0.8) * 0.12);
    vec2 c2 = vec2(0.34 + cos(t * 0.9) * 0.14, 0.58 + sin(t * 1.1) * 0.1);
    float b1 = smoothstep(0.80, 0.0, distance(vUv, c1));
    float b2 = smoothstep(0.72, 0.0, distance(vUv, c2));
    color = mix(color, uBlob1, b1 * 0.55);
    color = mix(color, uBlob2, b2 * 0.45);
    float horizon = smoothstep(0.5, 0.0, abs(vUv.y - 0.42));
    color += uAccent * horizon * 0.05;
    float vig = smoothstep(1.2, 0.2, length((vUv - 0.5) * vec2(1.3, 1.0)));
    color *= mix(0.5, 1.0, vig);
    gl_FragColor = vec4(color, 1.0);
  }
`

function Panel({ index, photo, accent, count }: { index: number; photo: Photo | null; accent: THREE.Color; count: number }) {
  const mesh = useRef<THREE.Mesh>(null)
  const glow = useRef<THREE.Mesh>(null)
  const [texture, setTexture] = useState<THREE.Texture | null>(null)
  const [size, setSize] = useState<[number, number]>([16, 9])
  const asked = useRef(false)

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTexture: { value: null as THREE.Texture | null },
          uTextureSize: { value: new THREE.Vector2(16, 9) },
          uPlaneSize: { value: new THREE.Vector2(PANEL_W, PANEL_H) },
          uTime: { value: 0 },
          uOpacity: { value: 0.94 },
          uFocus: { value: 0 },
          uHasTexture: { value: 0 },
          uAccent: { value: accent.clone() },
        },
        vertexShader: PANEL_VERTEX,
        fragmentShader: PANEL_FRAGMENT,
      }),
    // màu cập nhật qua uniform, không dựng lại material
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  useEffect(() => {
    material.uniforms.uAccent.value.copy(accent)
  }, [material, accent])

  // Vào ra nhiều lần thì mỗi lần dựng lại tấm ảnh; không dọn là rò rỉ GPU.
  useEffect(() => () => material.dispose(), [material])
  useEffect(() => () => texture?.dispose(), [texture])

  useEffect(() => {
    material.uniforms.uTexture.value = texture
    material.uniforms.uHasTexture.value = texture ? 1 : 0
    if (texture) material.uniforms.uTextureSize.value.set(size[0], size[1])
  }, [material, texture, size])

  // Ảnh chỉ tải khi khách đã tới gần hành lang: đảo mount sau HX-9, ảnh ở đây
  // không được làm chậm khung hình đầu.
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    material.uniforms.uTime.value = t
    const m = mesh.current
    if (m) {
      const local = m.getWorldPosition(tmpV).distanceTo(state.camera.position)
      const focus = THREE.MathUtils.clamp(1 - (local - 3.4) / 9.5, 0, 1)
      const u = material.uniforms
      u.uFocus.value += (focus - u.uFocus.value) * Math.min(1, dt * 3)
      m.rotation.y = Math.sin(t * 0.35 + index) * 0.02
      if (glow.current) {
        const gm = glow.current.material as THREE.MeshBasicMaterial
        gm.opacity = 0.04 + u.uFocus.value * 0.16
      }
    }
    if (!photo || asked.current) return
    if (state.camera.position.distanceTo(new THREE.Vector3(ex.x, 0, ex.z)) > 95) return
    asked.current = true
    // Tấm 3D dùng bản thu nhỏ; bấm vào tấm vẫn mở tệp gốc (`photo.url`).
    new THREE.TextureLoader().load(
      photo.texture ?? photo.url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace
        tex.anisotropy = 4
        const img = tex.image as { width?: number; height?: number } | undefined
        if (img?.width && img?.height) setSize([img.width, img.height])
        setTexture(tex)
      },
      undefined,
      () => undefined,
    )
  })

  const z = -(FIRST_PANEL + index * PANEL_GAP)
  const x = index % 2 === 0 ? -0.78 : 0.82
  const y = 3.05 + (index % 3 === 0 ? 0.18 : index % 3 === 1 ? -0.12 : 0.05)
  const scale = 1 - index * 0.012

  return (
    <group position={[x, y, z]}>
      <mesh ref={glow} position={[0, 0, -0.06]}>
        <planeGeometry args={[PANEL_W * 1.12, PANEL_H * 1.14]} />
        <meshBasicMaterial
          color={accent}
          transparent
          opacity={0.08}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={mesh} material={material} scale={[scale, scale, 1]}>
        <planeGeometry args={[PANEL_W, PANEL_H, 48, 32]} />
      </mesh>
      <Hit
        id={`orb-space-panel-${index + 1}`}
        label={`Performance Gallery · Tấm ${index + 1}/${count}`}
        hint={photo ? 'Mở ảnh đầy đủ trong tab mới' : 'Khung đang chờ ảnh'}
        maxDist={26}
        size={[PANEL_W * 1.05, PANEL_H * 1.05, 0.3]}
        onClick={() => photo && openExternal(photo.url)}
      />
    </group>
  )
}

export function OrbSpace() {
  const mode = useOrbVisit((s) => s.mode)
  const progress = useOrbVisit((s) => s.progress)
  const move = useOrbVisit((s) => s.move)
  const finishLeave = useOrbVisit((s) => s.finishLeave)
  const showId = useShow((s) => s.active)
  const show = useMemo(() => SHOWS.find((s) => s.id === showId) ?? SHOWS[0] ?? null, [showId])
  const photos = useMemo(() => panelsFor(), [])
  const mood = useMemo(() => moodFor(show), [show])
  const accent = useMemo(() => new THREE.Color(mood.accent), [mood.accent])
  const backdrop = useRef<THREE.Mesh>(null)
  const dustRef = useRef<THREE.Points>(null)
  const root = useRef<THREE.Group>(null)
  const { camera } = useThree()
  const rig = useRef({
    captured: false,
    fromP: new THREE.Vector3(),
    fromQ: new THREE.Quaternion(),
    t: 0,
  })

  // Cuộn hoặc vuốt là đi. Bàn phím vẫn đi được bằng phím mũi tên, cho ai quen
  // như thế, nhưng đường chính là con lăn / ngón tay.
  useEffect(() => {
    if (mode !== 'in') return
    const wheel = (e: WheelEvent) => move(e.deltaY * PROGRESS_PER_WHEEL)
    let lastY = 0
    const down = (e: TouchEvent) => {
      lastY = e.touches[0]?.clientY ?? 0
    }
    const drag = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY ?? lastY
      // Vuốt tới (ngón đi lên) là đi vào.
      move((lastY - y) * 0.0022)
      lastY = y
    }
    const key = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') move(0.03)
      if (e.code === 'ArrowDown' || e.code === 'KeyS') move(-0.03)
    }
    window.addEventListener('wheel', wheel, { passive: true })
    window.addEventListener('touchstart', down, { passive: true })
    window.addEventListener('touchmove', drag, { passive: true })
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('wheel', wheel)
      window.removeEventListener('touchstart', down)
      window.removeEventListener('touchmove', drag)
      window.removeEventListener('keydown', key)
    }
  }, [mode, move])

  // Camera do hành lang lái, không phải Player: Player đứng ngoài hoàn toàn khi
  // đang ở trong (xem `Player.tsx`).
  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const group = root.current
    if (mode === 'out' || !group) return
    const r = rig.current
    group.updateWorldMatrix(true, false)
    if (!r.captured) {
      r.captured = true
      r.fromP.copy(camera.position)
      r.fromQ.copy(camera.quaternion)
      r.t = 0
    }
    const z = VISIT_FROM + (VISIT_TO - VISIT_FROM) * progress
    const target = group.localToWorld(new THREE.Vector3(0, VISIT_EYE, z))
    const ahead = group.localToWorld(new THREE.Vector3(0, VISIT_EYE + 0.45, z - 7))
    const look = new THREE.Object3D()
    look.position.copy(target)
    look.lookAt(ahead)

    if (mode === 'in' && r.t < 1) {
      r.t = Math.min(1, r.t + dt / VISIT_ENTER_SECONDS)
      const e = r.t * r.t * (3 - 2 * r.t)
      camera.position.lerpVectors(r.fromP, target, e)
      camera.quaternion.slerpQuaternions(r.fromQ, look.quaternion, e)
    } else if (mode === 'leaving') {
      r.t = Math.min(1, r.t + dt / VISIT_LEAVE_SECONDS)
      const e = r.t * r.t * (3 - 2 * r.t)
      camera.position.lerpVectors(target, r.fromP, e)
      camera.quaternion.slerpQuaternions(look.quaternion, r.fromQ, e)
      if (r.t >= 1) finishLeave()
    } else {
      camera.position.copy(target)
      camera.quaternion.copy(look.quaternion)
    }
    void state
  })

  const backdropMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uBackground: { value: new THREE.Color(mood.background) },
          uBlob1: { value: new THREE.Color(mood.blob1) },
          uBlob2: { value: new THREE.Color(mood.blob2) },
          uAccent: { value: new THREE.Color(mood.accent) },
          uTime: { value: 0 },
        },
        vertexShader: BACKDROP_VERTEX,
        fragmentShader: BACKDROP_FRAGMENT,
        depthWrite: false,
      }),
    // màu cập nhật mỗi khung hình bên dưới
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const dust = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    const pos = new Float32Array(DUST * 3)
    for (let i = 0; i < DUST; i += 1) {
      pos[i * 3] = (Math.random() - 0.5) * 9
      pos[i * 3 + 1] = Math.random() * 7 + 0.6
      pos[i * 3 + 2] = -(FIRST_PANEL - 5 + Math.random() * (MAX_PANELS * PANEL_GAP + 6))
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return geo
  }, [])

  const dustMat = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: accent,
        size: 0.05,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [accent],
  )

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const u = backdropMat.uniforms
    u.uTime.value = t
    u.uBackground.value.set(mood.background)
    u.uBlob1.value.set(mood.blob1)
    u.uBlob2.value.set(mood.blob2)
    u.uAccent.value.set(mood.accent)
    if (backdrop.current) backdrop.current.lookAt(state.camera.position.x, backdrop.current.position.y, state.camera.position.z)
    dustMat.color.set(mood.accent)
    if (dustRef.current) dustRef.current.rotation.z = t * 0.02
  })

  // Không có cửa sổ nhìn từ ngoài: đứng trên đảo thì hành lang không tồn tại.
  if (mode === 'out') return null

  const panels: (Photo | null)[] = Array.from({ length: MAX_PANELS }, (_, i) => photos[i] ?? null)
  const endZ = -(FIRST_PANEL + MAX_PANELS * PANEL_GAP + 5)

  return (
    <group ref={root} rotation={[0, CORRIDOR_YAW, 0]}>
      <mesh ref={backdrop} position={[0, 5.4, endZ]} material={backdropMat}>
        <planeGeometry args={[32, 18]} />
      </mesh>
      <points ref={dustRef} geometry={dust} material={dustMat} />
      {panels.map((photo, i) => (
        <Panel key={photo?.url ?? `empty-${i}`} index={i} photo={photo} accent={accent} count={panels.length} />
      ))}
    </group>
  )
}
