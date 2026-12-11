import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { DISC_R, EXHIBITS } from '../layout'

type Renderable = THREE.Mesh | THREE.Points | THREE.Line | THREE.Sprite

export const MINI_RADIUS = 1.72
export const MINI_SCALE = MINI_RADIUS / DISC_R
export const MINI_Y = 1.48

/** A scaled mirror of the actual mounted island, not hand-built landmarks.
 * Geometry, textures, surface materials, bones and instance data are shared with the
 * source. Object3D transforms are copied. Point-size shaders receive the same
 * uniform scale (WebGL point sizes otherwise ignore the model matrix). No duplicate game/audio logic,
 * reduced-resolution models, recursive miniature, or extra media players.
 * Shared resources belong to the source and MUST NOT be disposed here.
 */
export function IslandMiniature() {
 const scene = useThree(s => s.scene)
 const root = useMemo(() => new THREE.Group(), [])
 const pointMaterials = useMemo(() => new Map<THREE.Material,THREE.Material>(), [])
 const scaledPoints=(material:THREE.Material):THREE.Material=>{
  const existing=pointMaterials.get(material);if(existing)return existing
  const adapted=material.clone()
  if((material as THREE.ShaderMaterial).isShaderMaterial){
   const a=adapted as THREE.ShaderMaterial,b=material as THREE.ShaderMaterial
   a.uniforms=b.uniforms // retain live source animation, never mutate its uniforms
   const end=a.vertexShader.lastIndexOf('}')
   a.vertexShader=a.vertexShader.slice(0,end)+`gl_PointSize *= ${MINI_SCALE.toFixed(12)};`+a.vertexShader.slice(end)
  }else if((material as THREE.PointsMaterial).isPointsMaterial)(adapted as THREE.PointsMaterial).size=(material as THREE.PointsMaterial).size*MINI_SCALE
  pointMaterials.set(material,adapted);return adapted
 }
 const copies = useRef(new Map<Renderable, Renderable>())
 const sourceInverse = useMemo(() => new THREE.Matrix4(), [])
 const position = useMemo(() => new THREE.Vector3(), [])
 const lastScan = useRef(-Infinity)
 const sourceRef=useRef<THREE.Object3D|null>(null)
 const sourceNodesUpdated=useRef(0)
 const visibility=useRef(new Map<THREE.Object3D,boolean>())
 const probing=useMemo(()=>new URLSearchParams(location.search).has('stationQA'),[])
 useEffect(() => { root.name = 'station-island-miniature'; root.userData.islandMiniature = true; return () => { root.clear(); copies.current.clear();visibility.current.clear();sourceRef.current=null;for(const m of pointMaterials.values())m.dispose();pointMaterials.clear() } }, [root])
 useFrame(({ camera, clock }) => {
  // Hidden while far away, never downgrade the real island's render quality.
  const near = Math.hypot(camera.position.x-EXHIBITS.station.x,camera.position.z-EXHIBITS.station.z)<26
  root.visible=near
  if(!near)return
  const source=sourceRef.current?.parent?sourceRef.current:scene.getObjectByName('menniverse-island-source')
  sourceRef.current=source||null
  if(!source)return

  if(clock.elapsedTime-lastScan.current>.75){
   lastScan.current=clock.elapsedTime
   const live=new Set<Renderable>()
   const visit=(object:THREE.Object3D)=>{
    if(object===root||object.userData.islandMiniature||object.userData.miniatureExclude)return
    if((object as THREE.Mesh).isMesh || (object as THREE.Points).isPoints || (object as THREE.Line).isLine || (object as THREE.Sprite).isSprite){
     const mesh=object as Renderable;live.add(mesh)
     if(!copies.current.has(mesh)){
      let copy:Renderable
      if((mesh as THREE.InstancedMesh).isInstancedMesh){
       const instanced=mesh as THREE.InstancedMesh
       const m=new THREE.InstancedMesh(instanced.geometry,instanced.material,instanced.count)
       m.instanceMatrix=instanced.instanceMatrix;m.instanceColor=instanced.instanceColor;copy=m
      }else if((mesh as THREE.SkinnedMesh).isSkinnedMesh){
       const skinned=mesh as THREE.SkinnedMesh,m=new THREE.SkinnedMesh(skinned.geometry,skinned.material)
       m.bindMode=skinned.bindMode;m.bind(skinned.skeleton,skinned.bindMatrix);copy=m
      }else if((mesh as THREE.Points).isPoints)copy=new THREE.Points(mesh.geometry,(mesh as THREE.Points).material)
      else if((mesh as THREE.LineSegments).isLineSegments)copy=new THREE.LineSegments(mesh.geometry,(mesh as THREE.Line).material)
      else if((mesh as THREE.LineLoop).isLineLoop)copy=new THREE.LineLoop(mesh.geometry,(mesh as THREE.Line).material)
      else if((mesh as THREE.Line).isLine)copy=new THREE.Line(mesh.geometry,(mesh as THREE.Line).material)
      else if((mesh as THREE.Sprite).isSprite)copy=new THREE.Sprite((mesh as THREE.Sprite).material)
      else copy=new THREE.Mesh(mesh.geometry,(mesh as THREE.Mesh).material)
      copy.matrixAutoUpdate=false;copy.frustumCulled=false;copy.name='mini:'+mesh.name
      root.add(copy);copies.current.set(mesh,copy)
     }
    }
    for(const child of object.children)visit(child)
   }
   visit(source)
   visibility.current.clear()
   for(const [original,copy] of copies.current)if(!live.has(original)){root.remove(copy);copies.current.delete(original)}
  }
  // One parent-first source pass. Never recurse into our own thousands of
  // mirrored leaves, and never walk each leaf's ancestor chain a second time.
  source.updateWorldMatrix(true,false)
  sourceInverse.copy(source.matrixWorld).invert()
  sourceNodesUpdated.current=0
  visibility.current.clear()
  const updateSource=(object:THREE.Object3D,parentVisible:boolean)=>{
   if(object===root||object.userData.islandMiniature||object.userData.miniatureExclude)return
   const visible=parentVisible&&object.visible
   // No mirror leaf in a hidden branch can contribute pixels. Missing entries
   // below read as false; when revealed, refresh the whole branch immediately.
   if(!visible)return
   object.updateWorldMatrix(false,false,true)
   visibility.current.set(object,visible);sourceNodesUpdated.current++
   for(const child of object.children)updateSource(child,visible)
  }
  updateSource(source,true)
  for(const [original,copy] of copies.current){
   const visible=visibility.current.get(original)??false
   copy.visible=visible
   if(!visible)continue
   // Reuse the real mesh's existing conservative bounds. Deformed/skinned
   // and instanced copies keep the original uncullable safety path because
   // their own aggregate bounds can become stale as shared buffers animate.
   const mesh=original as THREE.Mesh
   copy.frustumCulled=!!mesh.isMesh && !(mesh as THREE.InstancedMesh).isInstancedMesh &&
    !(mesh as THREE.SkinnedMesh).isSkinnedMesh && !(mesh as THREE.BatchedMesh).isBatchedMesh &&
    !mesh.morphTargetInfluences && original.frustumCulled
   copy.geometry=original.geometry;copy.material=(original as THREE.Points).isPoints?(Array.isArray(original.material)?original.material.map(scaledPoints):scaledPoints(original.material)):original.material
   if((original as THREE.Mesh).morphTargetInfluences){(copy as THREE.Mesh).morphTargetInfluences=(original as THREE.Mesh).morphTargetInfluences;(copy as THREE.Mesh).morphTargetDictionary=(original as THREE.Mesh).morphTargetDictionary}
   copy.matrix.multiplyMatrices(sourceInverse,original.matrixWorld)
   copy.matrixWorldNeedsUpdate=true;copy.renderOrder=original.renderOrder;copy.layers.mask=original.layers.mask
   copy.castShadow=original.castShadow;copy.receiveShadow=original.receiveShadow
   if((original as THREE.Sprite).isSprite)(copy as THREE.Sprite).center.copy((original as THREE.Sprite).center)
   if((original as THREE.InstancedMesh).isInstancedMesh){
    const a=original as THREE.InstancedMesh,b=copy as THREE.InstancedMesh
    b.count=a.count;b.instanceMatrix=a.instanceMatrix;b.instanceColor=a.instanceColor;b.morphTexture=a.morphTexture
   }
  }
  root.getWorldPosition(position)
  if(probing){
   ;(window as unknown as {__orbitaMiniature?:unknown}).__orbitaMiniature={meshes:copies.current.size,sourceNodesUpdated:sourceNodesUpdated.current,excludedMirrorLeaves:copies.current.size,scale:MINI_SCALE,radius:MINI_RADIUS,source:source.name,recursive:false,sharedGeometry:[...copies.current].every(([a,b])=>a.geometry===b.geometry),sharedMaterials:[...copies.current].filter(([a])=>!(a as THREE.Points).isPoints).every(([a,b])=>a.material===b.material),pointSizeScale:MINI_SCALE}
  }
 })
 return <primitive object={root} scale={MINI_SCALE} dispose={null} />
}
