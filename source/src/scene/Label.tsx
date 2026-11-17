import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FONT, canvasTex } from '../gfx'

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

// Bảng tên lơ lửng, luôn xoay về phía người xem, mờ dần khi quá gần/quá xa.
export function Label({ title, sub, color = '#ffffff', position = [0, 0, 0], scale = 1, fadeNear = 4, fadeFar = 85, visible = true }: Props) {
  const ref = useRef<THREE.Mesh>(null)
  const { tex, aspect } = useMemo(() => {
    const W = 1024
    const H = 256
    const { tex } = canvasTex(W, H, (ctx) => {
      ctx.clearRect(0, 0, W, H)
      ctx.textAlign = 'center'
      ctx.shadowColor = color
      ctx.shadowBlur = 24
      ctx.fillStyle = '#fff'
      // Fit the complete landmark name into its physical display texture.
      // A fixed 96px title clipped "CENTRAL INFORMATION STATION".
      const drawFitted = (value: string, weight: number, initialSize: number, y: number) => {
        const text = value.toUpperCase()
        let size = initialSize
        ctx.font = `${weight} ${size}px ${FONT}`
        while (size > 46 && ctx.measureText(text).width > W - 100) {
          size -= 2
          ctx.font = `${weight} ${size}px ${FONT}`
        }
        ctx.fillText(text, W / 2, y, W - 100)
      }
      drawFitted(title, 700, 96, sub ? 118 : 150)
      if (sub) {
        ctx.shadowBlur = 10
        ctx.fillStyle = color
        drawFitted(sub, 500, 40, 188)
      }
      ctx.shadowBlur = 0
      ctx.fillStyle = color
      ctx.fillRect(W / 2 - 120, 214, 240, 4)
    })
    return { tex, aspect: W / H }
  }, [title, sub, color])
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const wp = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ camera }) => {
    const m = ref.current
    if (!m) return
    m.getWorldPosition(wp)
    const dx = camera.position.x - wp.x
    const dz = camera.position.z - wp.z
    m.rotation.y = Math.atan2(dx, dz)
    const d = Math.hypot(dx, camera.position.y - wp.y, dz)
    if (mat.current) {
      mat.current.opacity = THREE.MathUtils.smoothstep(d, fadeNear * 0.6, fadeNear) * (1 - THREE.MathUtils.smoothstep(d, fadeFar * 0.6, fadeFar))
    }
  })

  return (
    <mesh ref={ref} position={position} scale={scale} visible={visible} renderOrder={5}>
      <planeGeometry args={[4 * aspect * 0.5, 4 * 0.5]} />
      <meshBasicMaterial ref={mat} map={tex} transparent depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} />
    </mesh>
  )
}
