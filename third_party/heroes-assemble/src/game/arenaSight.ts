import * as THREE from 'three';

type Solid = { inverse: THREE.Matrix4; bounds: THREE.Box3; padded: THREE.Box3 };
type Prop = { bounds: THREE.Box3; padded: THREE.Box3; solids: Solid[] };

/** Static arena art only: not collision cylinders, actors, particles or terrain.
 * Capture the boxes before instancing so the same sight test works in either view. */
export class ArenaSight {
  private props: Prop[] = [];
  private ray = new THREE.Ray();
  private local = new THREE.Ray();
  private endpoint = new THREE.Vector3();
  private hit = new THREE.Vector3();

  add(root: THREE.Object3D) {
    const bounds = new THREE.Box3(), solids: Solid[] = [];
    root.updateWorldMatrix(true, true);
    root.traverseVisible(o => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || mesh.geometry.type !== 'BoxGeometry' || Array.isArray(mesh.material) || mesh.material.transparent) return;
      const geo = mesh.geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      const box = geo.boundingBox!.clone(), matrix = mesh.matrixWorld;
      bounds.union(box.clone().applyMatrix4(matrix));
      const size = new THREE.Vector3().setFromMatrixScale(matrix);
      // A small lead-in around the real blocker lets the eye start to move
      // before it brushes the silhouette on a travelling shot.
      const margin = new THREE.Vector3(.42 / size.x, .42 / size.y, .42 / size.z);
      const padded = box.clone();
      padded.min.sub(margin); padded.max.add(margin);
      solids.push({ inverse: matrix.clone().invert(), bounds: box, padded });
    });
    if (solids.length) this.props.push({ bounds, padded: bounds.clone().expandByScalar(.73), solids });
  }

  blocked(eye: THREE.Vector3, subject: THREE.Vector3, anticipate = false) {
    return this.intersects(eye, subject, anticipate);
  }

  /** Like the rendered front faces: crossing the camera's near plane or
   * looking out from inside an opaque box is not itself a visible occlusion. */
  occludes(eye: THREE.Vector3, subject: THREE.Vector3, nearFraction: number) {
    return this.intersects(eye, subject, false, nearFraction ** 2);
  }

  private intersects(eye: THREE.Vector3, subject: THREE.Vector3, anticipate: boolean, from2?: number) {
    if (!this.props.length) return false;
    const ray = this.ray;
    ray.origin.copy(eye);
    ray.direction.copy(subject).sub(eye);
    const len2 = ray.direction.lengthSq();
    for (const prop of this.props) {
      if (!this.between(ray, anticipate ? prop.padded : prop.bounds, len2)) continue;
      for (const solid of prop.solids) {
        this.local.origin.copy(eye).applyMatrix4(solid.inverse);
        this.local.direction.copy(this.endpoint.copy(subject).applyMatrix4(solid.inverse)).sub(this.local.origin);
        const box = anticipate ? solid.padded : solid.bounds;
        const length2 = this.local.direction.lengthSq();
        if (from2 === undefined) {
          if (this.between(this.local, box, length2)) return true;
        } else if (!box.containsPoint(this.local.origin) && this.local.intersectBox(box, this.hit)) {
          const hit2 = this.hit.distanceToSquared(this.local.origin);
          if (hit2 > length2 * from2 && hit2 < length2) return true;
        }
      }
    }
    return false;
  }

  private between(ray: THREE.Ray, box: THREE.Box3, len2: number) {
    if (box.containsPoint(ray.origin)) return true;
    return !!ray.intersectBox(box, this.hit) && this.hit.distanceToSquared(ray.origin) < len2;
  }
}
