import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Hit } from './Hit'
import { Label } from './Label'
import { PadRing } from './common'
import { collectScanCullMeshes, createMaterializeUniforms, patchMaterialize, updateScanCullMeshes } from './materialize'
import type { ShowcaseProps } from './ApexShowcase'
const khanUrl = new URL('assets/immersive/exhibits/heroes-khan.glb', document.baseURI).href
const duckUrl = new URL('assets/immersive/exhibits/ripple-duck.glb', document.baseURI).href

export type NativeExhibit = 'heroes' | 'ripple'
const detail = {
  heroes: { title: 'HEROES ASSEMBLE', sub: 'Thành Cát Tư Hãn · Khan', color: '#62ead4', url: khanUrl, scale: 1.42 },
  ripple: { title: 'RIPPLE', sub: 'Vịt cao su · Rubber Duck', color: '#fbd563', url: duckUrl, scale: 1.32 },
} as const
type NativeProps = ShowcaseProps & { kind: NativeExhibit; loadedRef: React.MutableRefObject<boolean> }

// Same geometry, cubic expansion and quadratic fade as RIPPLE's native land rings.
function WaterStage({ active, tap }: {active: React.MutableRefObject<boolean>; tap: React.MutableRefObject<number>}) {
  const ringA = useRef<THREE.Mesh>(null), ringB = useRef<THREE.Mesh>(null)
  const waterDisk = useRef<THREE.MeshStandardMaterial>(null)
  const target = useMemo(() => new THREE.Color(), [])
  const geometry = useMemo(() => new THREE.RingGeometry(0.88, 1, 64).rotateX(-Math.PI / 2), [])
  useFrame((s, dt) => {
    if (!active.current) return
    const t = s.clock.elapsedTime
    const last = tap.current < 0 ? Math.floor(t / 2.8) * 2.8 : tap.current
    const age = t - last
    ;[ringA.current, ringB.current].forEach((mesh, i) => {
      if (!mesh) return
      const k = (age - i * 0.17) / 0.8
      mesh.visible = k >= 0 && k < 1
      if (mesh.visible) {
        const e = 1 - Math.pow(1 - k, 3)
        mesh.scale.setScalar((0.2 + (1.2 - 0.2) * e) * (i ? 1.83 : 1.46))
        ;(mesh.material as THREE.MeshBasicMaterial).opacity = (i ? 0.42 : 0.7) * (1 - k) * (1 - k)
      }
    })
    if (age > 2.8 && tap.current >= 0) tap.current = -1
    if (waterDisk.current) {
      target.setRGB(0.021, 0.39 + Math.sin(t * 1.2) * 0.021, 0.45 + Math.sin(t * 1.2) * 0.027)
      waterDisk.current.color.lerp(target, 1 - Math.exp(-3 * dt))
    }
  })
  return <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.44, 0]}>
      <circleGeometry args={[2.29, 64]} />
      <meshStandardMaterial ref={waterDisk} color="#208a97" metalness={0.37} roughness={0.28} />
    </mesh>
    <mesh ref={ringA} name="ripple-native-ring-a" geometry={geometry} position={[0, 0.457, 0]} visible={false}>
      <meshBasicMaterial color="#fff" transparent depthWrite={false} toneMapped={false} />
    </mesh>
    <mesh ref={ringB} name="ripple-native-ring-b" geometry={geometry} position={[0, 0.455, 0]} visible={false}>
      <meshBasicMaterial color="#c6f6ff" transparent depthWrite={false} toneMapped={false} />
    </mesh>
  </group>
}

// The standalone React bridge deliberately exposes hooks, not the entire
// React package. A rejected game asset must not stop the island's root import
// or render. Catch loader failure at its source and retain the original room.
const loadedModels = new Map<string, Promise<GLTF | null>>()
function loadNativeModel(url: string) {
  let pending = loadedModels.get(url)
  if (!pending) {
    pending = new GLTFLoader().loadAsync(url).catch(error => {
      loadedModels.delete(url)
      console.warn('[Colossus] Native exhibit unavailable:', url, error)
      return null
    })
    loadedModels.set(url, pending)
  }
  return pending
}
function NativeModel({ kind, loadedRef, uniforms }: {
  kind: NativeExhibit; loadedRef: NativeProps['loadedRef']; uniforms: ReturnType<typeof createMaterializeUniforms>
}) {
  const [source, setSource] = useState<GLTF | null>(null)
  useEffect(() => {
    let active = true
    loadNativeModel(detail[kind].url).then(model => { if (active) setSource(model) })
    return () => { active = false }
  }, [kind])
  const model = useMemo(() => {
    if (!source) return null
    const root = source.scene.clone(true)
    root.traverse(o => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      const arm = (mat: THREE.Material) => patchMaterialize(mat.clone(), uniforms, kind)
      m.material = Array.isArray(m.material) ? m.material.map(arm) : arm(m.material)
      m.castShadow = true
      m.receiveShadow = true
    })
    return root
  }, [source, kind, uniforms])
  useLayoutEffect(() => {
    loadedRef.current = Boolean(model)
    return () => { loadedRef.current = false }
  }, [loadedRef, model])
  return model ? <primitive object={model} dispose={null} /> : null
}

function NativeGameShowcaseImpl({ kind, position, rotationY, summoned, scanProgressRef, scanWorldYRef, activeRef, onRequestSummon, onFocus, loadedRef }: NativeProps) {
  const data = detail[kind]
  const plinth = useRef<THREE.Group>(null), show = useRef<THREE.Group>(null)
  const title = useRef<THREE.Group>(null), turn = useRef<THREE.Group>(null)
  const scan = useRef<THREE.Mesh>(null)
  const entries = useRef<ReturnType<typeof collectScanCullMeshes> | null>(null)
  const tap = useRef(-1), spin = useRef(false), angle = useRef(0), tnow = useRef(0)
  const uniforms = useMemo(() => createMaterializeUniforms(data.color), [data.color])
  const bright = useMemo(() => new THREE.Color(data.color).multiplyScalar(2.3), [data.color])

  useFrame((s, dt) => {
    const point = scanProgressRef.current, t = s.clock.elapsedTime
    tnow.current = t
    if (!plinth.current || !show.current || !turn.current || !title.current || !scan.current) return
    const rising = THREE.MathUtils.smoothstep(point, 0.005, 0.17)
    plinth.current.visible = rising > 0.0001
    plinth.current.scale.set(rising, Math.max(rising, 0.0001), rising)
    show.current.visible = point > 0.005 && loadedRef.current
    title.current.visible = point >= 0.96 && loadedRef.current
    scan.current.visible = point > 0.01 && point < 0.999
    scan.current.position.y = Math.max(0.15, scanWorldYRef.current - position[1])
    scan.current.scale.setScalar(0.91 + 0.09 * Math.sin(t * 9))
    uniforms.uTime.value = t
    uniforms.uScanY.value = scanWorldYRef.current
    uniforms.uComplete.value = point >= 0.999 ? 1 : 0

    if (!entries.current && loadedRef.current) entries.current = collectScanCullMeshes(turn.current)
    if (entries.current && point > 0.005) {
      updateScanCullMeshes(turn.current, entries.current, scanWorldYRef.current, uniforms.uWireHeight.value, point >= 0.999)
    }
    if (!activeRef.current) {
      angle.current = 0; spin.current = false; tap.current = -1
      turn.current.rotation.set(0, 0.22, 0); turn.current.position.y = kind === 'ripple' ? 0.51 : 0.43
      return
    }
    if (kind === 'heroes') {
      if (spin.current) {
        angle.current = Math.min(Math.PI * 2, angle.current + dt * 3.5)
        if (angle.current >= Math.PI * 2) spin.current = false
      }
      turn.current.rotation.y = 0.22 + angle.current + Math.sin(t * 0.63) * 0.09
    } else {
      const since = tap.current >= 0 ? t - tap.current : 999
      const bob = since < 0.8 ? Math.sin(since / 0.8 * Math.PI) * 0.19 : 0
      turn.current.position.y = 0.49 + Math.sin(t * 1.7) * 0.075 + bob
      turn.current.rotation.set(Math.sin(t * 1.1) * 0.055, 0.32 + Math.sin(t * 0.75) * 0.28, Math.sin(t * .95) * 0.045)
    }
  })
  const interact = () => {
    if (!activeRef.current) { onRequestSummon(); return }
    onFocus?.()
    if (kind === 'heroes') { angle.current = 0; spin.current = true }
    else tap.current = tnow.current
  }
  return <group name={kind + '-showcase-root'} position={position} rotation={[0, rotationY, 0]}>
    <group ref={plinth} visible={false}>
      <PadRing radius={3.4} color={data.color} y={0.06} tube={0.045} intensity={summoned ? 2.4 : 1.1} />
      <mesh position={[0, 0.20, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[2.75, 3.05, 0.4, 40]} />
        <meshStandardMaterial color="#171b26" metalness={0.61} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.43, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.5, 0.045, 8, 64]} />
        <meshBasicMaterial color={bright} toneMapped={false} />
      </mesh>
      {kind === 'ripple' && <WaterStage active={activeRef} tap={tap} />}
    </group>
    <mesh ref={scan} position={[0, 1, 0]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
      <torusGeometry args={[2.35, 0.04, 8, 64]} />
      <meshBasicMaterial color={bright} toneMapped={false} />
    </mesh>
    <group ref={show} visible={false} name={kind + '-exhibit-content'}>
      <group ref={turn} position={[0, kind === 'ripple' ? 0.51 : 0.43, 0]} scale={data.scale}>
        <NativeModel kind={kind} loadedRef={loadedRef} uniforms={uniforms} />
      </group>
    </group>
    <group ref={title} visible={false}>
      <Label title={data.title} sub={data.sub} color={data.color} position={[0, kind === 'ripple' ? 3.85 : 5.2, 0]} scale={0.87} fadeNear={3} fadeFar={65} />
    </group>
    <Hit id={kind + '-showpiece'} label={summoned ? data.title : 'Bệ ' + data.title}
      hint={summoned ? (kind === 'ripple' ? 'Tạo sóng trên mặt nước' : 'Xoay mô hình Khan') : 'Triệu hồi bằng laser'}
      panel={kind} maxDist={40} shape="cylinder" size={[2.6, 4.6, 0]} position={[0, 2.3, 0]} onClick={interact} />
  </group>
}
export const NativeGameShowcase = memo(NativeGameShowcaseImpl)
