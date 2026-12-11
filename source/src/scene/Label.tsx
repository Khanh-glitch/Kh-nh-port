import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { useStore } from '../store'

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

// Architectural floating wayfinding signage: feathered radial backing mist to
// protect legibility against sky glow or stage beams, luminous tapered horizon
// filament matching ShowSystem's SelectorHeader, and real depth-tested SDF type.
export function Label({ title, sub, color = '#ffffff', position = [0, 0, 0], scale = 1, fadeNear = 4, fadeFar = 85, visible = true }: Props) {
  const panelOpen=useStore(s=>s.panel!==null)
  const lastOpacity=useRef(NaN)
  const invalidateOpacity=()=>{lastOpacity.current=NaN}
  const ref = useRef<THREE.Group>(null)
  const wp = useMemo(() => new THREE.Vector3(), [])
  const parentQ = useMemo(() => new THREE.Quaternion(), [])
  const targetQ = useMemo(() => new THREE.Quaternion(), [])
  const yaw = useMemo(() => new THREE.Euler(), [])

  const mistMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        uniforms: { uOpacity: { value: 1 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          uniform float uOpacity;
          void main(){
            vec2 p = (vUv - 0.5) * 2.0;
            float d = dot(p * vec2(0.95, 1.15), p * vec2(0.95, 1.15));
            float a = pow(max(0.0, 1.0 - d), 2.1) * 0.42;
            gl_FragColor = vec4(0.01, 0.02, 0.04, a * uOpacity);
          }
        `,
      }),
    [],
  )

  const ruleMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 1 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          uniform vec3 uColor;
          uniform float uOpacity;
          void main(){
            float c = 1.0 - abs(vUv.x - 0.5) * 2.0;
            float tip = pow(max(0.0, c), 1.8);
            float center = smoothstep(0.06, 0.0, abs(vUv.x - 0.5)) * 0.55;
            gl_FragColor = vec4(mix(uColor, vec3(1.0), center), tip * 0.92 * uOpacity);
          }
        `,
      }),
    [],
  )

  useEffect(
    () => () => {
      mistMat.dispose()
      ruleMat.dispose()
    },
    [mistMat, ruleMat],
  )
  ruleMat.uniforms.uColor.value.set(color)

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
    const opacity = THREE.MathUtils.smoothstep(d, fadeNear * 0.55, fadeNear) * (1 - THREE.MathUtils.smoothstep(d, fadeFar * 0.62, fadeFar))
    group.visible = visible && !panelOpen && opacity > 0.01
    mistMat.uniforms.uOpacity.value = opacity
    ruleMat.uniforms.uOpacity.value = opacity
    if(opacity===lastOpacity.current)return
    lastOpacity.current=opacity
    group.traverse((child) => {
      const mesh = child as THREE.Mesh
      if (!mesh.isMesh || !mesh.material || Array.isArray(mesh.material)) return
      if (mesh.material === mistMat || mesh.material === ruleMat) return
      mesh.material.depthWrite = false
      mesh.material.transparent = true
      mesh.material.opacity = opacity
    })
  })

  return (
    <group ref={ref} position={position} scale={scale} visible={visible}>
      {/* Soft atmospheric contrast mist — reads as clean air, prevents bright sky blowout. */}
      <mesh position={[0, 0.02, -0.09]} material={mistMat} renderOrder={6}>
        <planeGeometry args={[5.8, 1.38]} />
      </mesh>
      {/* Tapered luminous horizon filament. */}
      <mesh position={[0, -0.34, -0.04]} material={ruleMat} renderOrder={7}>
        <planeGeometry args={[4.1, 0.022]} />
      </mesh>
      <Suspense fallback={null}>
        <Text
          onSync={invalidateOpacity}
          material-depthWrite={false}
          font={SPATIAL_FONT}
          fontSize={0.39}
          letterSpacing={0.07}
          maxWidth={7.4}
          anchorX="center"
          anchorY="middle"
          position={[0, sub ? 0.19 : 0.02, 0]}
          color="#f7fbff"
          outlineWidth={0.008}
          outlineColor="#040b14"
          outlineOpacity={0.78}
        >
          {title.toUpperCase()}
        </Text>
        {sub && (
          <Text
            onSync={invalidateOpacity}
          material-depthWrite={false}
          font={SPATIAL_FONT}
            fontSize={0.165}
            letterSpacing={0.12}
            maxWidth={6.8}
            anchorX="center"
            anchorY="middle"
            position={[0, -0.14, 0]}
            color={color}
            outlineWidth={0.004}
            outlineColor="#040b14"
            outlineOpacity={0.65}
          >
            {sub.toUpperCase()}
          </Text>
        )}
      </Suspense>
    </group>
  )
}
