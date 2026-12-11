import * as THREE from 'three'
import type {Interactive} from '../world'

export type PickedInteraction={it:Interactive;hit:THREE.Intersection}

/** Pick what is actually reachable along the ray, not the highest-priority
 * callback anywhere behind it. Broad dossier volumes are fallback affordances;
 * they are not opaque surfaces. Real rendered opaque geometry IS a barrier.
 * Refresh the scene on a press; hover reuses the last collected drawables. */
export class InteractionPicker {
 private opaque:THREE.Mesh[]=[]
 private collected=-Infinity
 private sphere=new THREE.Sphere()
 private intersections:THREE.Intersection[]=[]
 private visible(object:THREE.Object3D,includeSelf=true){
  let node:THREE.Object3D|null=includeSelf?object:object.parent
  while(node){if(!node.visible)return false;node=node.parent}
  return true
 }
 private blocks(mesh:THREE.Mesh){
  if(!this.visible(mesh)||mesh.userData.interactionPassthrough===true)return false
  const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material]
  return materials.some(m=>m&&m.visible&&m.depthWrite&&(!m.transparent||m.opacity>=.98))
 }
 pick(ray:THREE.Raycaster,scene:THREE.Scene,targets:THREE.Object3D[],get:(o:THREE.Object3D)=>Interactive|undefined,accept:(o:THREE.Object3D)=>boolean,exact=false,now=performance.now()):PickedInteraction|null{
  if(exact)scene.updateMatrixWorld(true)
  // Shared ancestors are refreshed once per pick, not once per target.
  // This still updates moving targets before hover and exact activation.
  const updated=new Set<THREE.Object3D>()
  const update=(object:THREE.Object3D)=>{
   if(updated.has(object))return
   if(object.parent)update(object.parent)
   object.updateWorldMatrix(false,false)
   updated.add(object)
  }
  const seen=new Set<THREE.Object3D>(),candidates:PickedInteraction[]=[]
  const targetHits:THREE.Intersection[]=[]
  const originalFar=ray.far
  try{
   for(const target of targets){
    const it=get(target)
    if(!it||!this.visible(target,false)||!accept(target))continue
    update(target)
    ray.far=Math.min(originalFar,it.maxDist)
    targetHits.length=0
    ray.intersectObject(target,false,targetHits)
    for(const hit of targetHits){
     if(seen.has(hit.object))continue
     seen.add(hit.object)
     if(hit.distance<=it.maxDist)candidates.push({it,hit})
    }
   }
  }finally{ray.far=originalFar}
  // No possible action means there is nothing to occlude. In particular do
  // not traverse thousands of real/miniature meshes when looking at the sky.
  if(!candidates.length)return null
  if(exact||now-this.collected>500){
   this.opaque=[]
   scene.traverseVisible(object=>{const mesh=object as THREE.Mesh;if(mesh.isMesh&&mesh.geometry&&this.blocks(mesh))this.opaque.push(mesh)})
   this.collected=now
  }
  // Distance is the ordering rule. Priority only disambiguates genuinely
  // coplanar hit faces (<= 4 cm), never lets a far screen beat a near control.
  const ordered=(list:PickedInteraction[])=>{
   list.sort((a,b)=>a.hit.distance-b.hit.distance)
   if(list.length>1){const first=list[0].hit.distance,near=list.filter(c=>c.hit.distance-first<=.04)
    near.sort((a,b)=>(b.it.priority??0)-(a.it.priority??0)||a.hit.distance-b.hit.distance)
    return [...near,...list.slice(near.length)]
   }
   return list
  }
  const priorFar=ray.far
  try{
   // A broad invisible dossier volume must not eat a visible action. A solid
   // sign/wall in front still blocks that action, so it cannot be clicked through.
   for(const list of [candidates.filter(c=>!!c.it.onClick),candidates.filter(c=>!c.it.onClick)]){
    for(const candidate of ordered(list)){
     ray.far=Math.min(priorFar,candidate.hit.distance-.045)
     let blocked=false
     for(const mesh of this.opaque){
      if(mesh===candidate.hit.object||!this.blocks(mesh))continue
      const geometry=mesh.geometry
      if(!geometry.boundingSphere)geometry.computeBoundingSphere()
      if(geometry.boundingSphere&&!(mesh as THREE.InstancedMesh).isInstancedMesh){
       this.sphere.copy(geometry.boundingSphere).applyMatrix4(mesh.matrixWorld)
       // Sphere intersection alone ignores the finite interaction segment;
       // reject geometry wholly beyond it before expensive triangle raycasts.
       if(ray.ray.origin.distanceTo(this.sphere.center)-this.sphere.radius>ray.far ||
          !ray.ray.intersectsSphere(this.sphere))continue
      }
      this.intersections.length=0
      mesh.raycast(ray,this.intersections)
      if(this.intersections.some(hit=>{if(hit.distance>=ray.far)return false;const material=Array.isArray(mesh.material)?mesh.material[hit.face?.materialIndex??0]:mesh.material;return material?.visible&&material.depthWrite&&(!material.transparent||material.opacity>=.98)})){blocked=true;break}
     }
     if(!blocked)return candidate
    }
   }
  }finally{ray.far=priorFar;this.intersections.length=0}
  return null
 }
}
