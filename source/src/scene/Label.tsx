import { Suspense, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'

/** Local OFL font with Vietnamese glyphs; no runtime dependency on a font CDN. */
export const SPATIAL_FONT = new URL('assets/immersive/fonts/MenniSpatial-Regular.ttf', document.baseURI).href

interface Props {
  title: string
  sub?: string
  color?: string
  position?: [number, number, number]
  scale?: number
  fadeNear?: number
  fadeFar?: number
  visible?: boolean
}

// Landmark names are real scene text on a dimensional, illuminated marker.
// The text remains in WebGL and participates in scene depth; it is not a
// rasterized canvas sign or an HTML overlay.
export function Label({ title, sub, color = '#ffffff', position = [0, 0, 0], scale = 1, fadeNear = 4, fadeFar = 85, visible = true }: Props) {
  const ref = useRef<THREE.Group>(null)
  const wp = useMemo(() => new THREE.Vector3(), [])
  const parentQ = useMemo(() => new THREE.Quaternion(), [])
  const targetQ = useMemo(() => new THREE.Quaternion(), [])
  const yaw = useMemo(() => new THREE.Euler(), [])
  useFrame(({ camera }) => {
    const group = ref.current
    if (!group) return
    group.getWorldPosition(wp)
    const dx = camera.position.x - wp.x
    const dz = camera.position.z - wp.z
    yaw.set(0, Math.atan2(dx, dz), 0)
    targetQ.setFromEuler(yaw)
    if (group.parent) {
      group.parent.getWorldQuaternion(parentQ)
      group.quaternion.copy(parentQ.invert().multiply(targetQ))
    } else group.quaternion.copy(targetQ)
    const d = Math.hypot(dx, camera.position.y - wp.y, dz)
    const opacity = THREE.MathUtils.smoothstep(d, fadeNear * 0.6, fadeNear) * (1 - THREE.MathUtils.smoothstep(d, fadeFar * 0.6, fadeFar))
    group.visible = visible && opacity > 0.01
    group.traverse((child) => {
      const mesh = child as THREE.Mesh
      if (!mesh.isMesh || !mesh.material || Array.isArray(mesh.material)) return
      mesh.material.transparent = true
      mesh.material.opacity = opacity
    })
  })
  return <group ref={ref} position={position} scale={scale} visible={visible}>
    <mesh position={[0, -0.37, -0.06]}><boxGeometry args={[3.4, 0.025, 0.06]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
    <mesh position={[-1.75, -0.37, -0.06]}><octahedronGeometry args={[0.075, 0]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
    <mesh position={[1.75, -0.37, -0.06]}><octahedronGeometry args={[0.075, 0]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
    <Suspense fallback={null}>
      <Text font={SPATIAL_FONT} fontSize={0.38} maxWidth={7.3} anchorX="center" anchorY="middle" position={[0, sub ? 0.18 : 0, 0]} color="#ffffff" outlineWidth={0.006} outlineColor="#07121d">{title.toUpperCase()}</Text>
      {sub && <Text font={SPATIAL_FONT} fontSize={0.18} maxWidth={6.8} anchorX="center" anchorY="middle" position={[0, -0.13, 0]} color={color}>{sub.toUpperCase()}</Text>}
    </Suspense>
  </group>
}
