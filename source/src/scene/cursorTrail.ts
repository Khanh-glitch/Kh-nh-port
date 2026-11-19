/**
 * Dải sáng đi theo con trỏ trên mặt phẳng đang lấy nét.
 *
 * Bản gốc nằm trong thư mục chủ dự án gửi (`src/webgl/CursorTrail.ts`): một ống
 * sáng dựng lại mỗi nhịp từ quỹ đạo CatmullRom của 44 điểm gần nhất, đầu to
 * đuôi nhỏ, cộng màu. Nó là một trong những lớp làm không gian có chiều sâu —
 * con trỏ không chỉ là con trỏ, nó kéo theo một vệt sáng nằm trong không gian.
 *
 * Giữ nguyên thuật toán; chỉ đổi tên tệp theo quy ước của kho này.
 */
import * as THREE from 'three'

export class CursorTrail {
  public group: THREE.Group
  private points: THREE.Vector3[] = []
  private mesh: THREE.Mesh | null = null
  private material: THREE.MeshBasicMaterial

  private readonly maxPoints = 44
  private readonly minDistanceSq = 0.00035
  private readonly radiusHead = 0.0095
  private readonly radiusTail = 0.0008
  private readonly radialSegments = 6
  private readonly targetColor = new THREE.Color(0xb66bff)

  constructor(initialColor = '#b66bff') {
    this.group = new THREE.Group()
    this.targetColor.set(initialColor).multiplyScalar(0.95)
    this.material = new THREE.MeshBasicMaterial({
      color: this.targetColor.clone(),
      vertexColors: true,
      transparent: true,
      opacity: 0.62,
      toneMapped: false,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    })
  }

  public setColor(color: THREE.Color) {
    this.targetColor.copy(color).multiplyScalar(0.95)
    this.material.color.lerp(this.targetColor, 0.14)
  }

  public addPoint(point: THREE.Vector3): boolean {
    const last = this.points[this.points.length - 1]
    if (last && point.distanceToSquared(last) < this.minDistanceSq) return false
    const smoothed = last ? last.clone().lerp(point, 0.45) : point.clone()
    this.points.push(smoothed)
    while (this.points.length > this.maxPoints) this.points.shift()
    this.rebuildGeometry()
    return true
  }

  public tick() {
    if (this.points.length > 2) {
      this.points.shift()
      this.rebuildGeometry()
    } else if (this.points.length <= 2 && this.mesh) {
      this.mesh.geometry.dispose()
      this.group.remove(this.mesh)
      this.mesh = null
      this.points = []
    }
  }

  private rebuildGeometry() {
    if (this.points.length < 2) return
    const curve = new THREE.CatmullRomCurve3(this.points, false, 'centripetal', 0.5)
    const segments = Math.max(16, Math.min(72, this.points.length * 2))
    const pathPoints = curve.getSpacedPoints(segments)
    const ringPoints = this.radialSegments + 1

    const vertices: number[] = []
    const colors: number[] = []
    const indices: number[] = []

    const up = new THREE.Vector3(0, 0, 1)
    const tangent = new THREE.Vector3()
    const normal = new THREE.Vector3()
    const binormal = new THREE.Vector3()
    const offset = new THREE.Vector3()
    const pos = new THREE.Vector3()

    for (let i = 0; i < pathPoints.length; i += 1) {
      const t = i / Math.max(pathPoints.length - 1, 1)
      const radius = this.radiusTail + (this.radiusHead - this.radiusTail) * Math.pow(t, 1.45)
      const glow = Math.pow(t, 1.8)

      curve.getTangent(t, tangent).normalize()
      normal.crossVectors(up, tangent).normalize()
      if (normal.lengthSq() < 0.0001) normal.set(1, 0, 0)
      binormal.crossVectors(tangent, normal).normalize()

      for (let j = 0; j <= this.radialSegments; j += 1) {
        const angle = (j / this.radialSegments) * Math.PI * 2
        const cx = -Math.cos(angle) * radius
        const cy = Math.sin(angle) * radius
        offset.copy(normal).multiplyScalar(cx).addScaledVector(binormal, cy)
        pos.copy(pathPoints[i]).add(offset)
        vertices.push(pos.x, pos.y, pos.z)
        colors.push(glow, glow, glow)
      }
    }

    for (let i = 0; i < pathPoints.length - 1; i += 1) {
      for (let j = 0; j < this.radialSegments; j += 1) {
        const base = i * ringPoints + j
        indices.push(base, base + ringPoints, base + 1)
        indices.push(base + ringPoints, base + ringPoints + 1, base + 1)
      }
    }

    const geom = new THREE.BufferGeometry()
    geom.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geom.setIndex(indices)

    if (!this.mesh) {
      this.mesh = new THREE.Mesh(geom, this.material)
      this.mesh.renderOrder = 999
      this.group.add(this.mesh)
    } else {
      this.mesh.geometry.dispose()
      this.mesh.geometry = geom
    }
  }

  public dispose() {
    if (this.mesh) {
      this.mesh.geometry.dispose()
      this.group.remove(this.mesh)
      this.mesh = null
    }
    this.material.dispose()
  }
}
