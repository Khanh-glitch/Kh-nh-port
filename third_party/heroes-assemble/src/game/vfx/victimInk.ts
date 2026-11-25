import * as THREE from 'three';

/** Only the animated rig is drawn here, not the world, its shadows, or any of its
 * particles. The R channel is coverage and G is relief from the actual geometry. */
export class VictimInk {
  private scene = new THREE.Scene();
  private proxies: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] = [];
  private rt = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, stencilBuffer: false,
  });
  private paint = new THREE.ShaderMaterial({
    vertexShader: `varying vec3 n;
      void main(){n = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);}`,
    fragmentShader: `varying vec3 n;
      void main(){float relief = dot(normalize(n), normalize(vec3(-.36, .6, .7)));
        gl_FragColor=vec4(1., .5 + .44 * relief, 0., 1.);}`,
    toneMapped: false,
  });

  constructor() { this.scene.background = new THREE.Color(0x000000); }

  /** Stage CPU objects when rigs enter the arena, not on the first impact.
   * Three uses Math.random for resource UUIDs; a render-only toggle must not
   * consume the same random stream as damage rolls partway through a fight. */
  reserve(root: THREE.Object3D) {
    let n = 0;
    root.traverse(o => {
      if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || o.userData.noGhost) return;
      if (n++ < this.proxies.length) return;
      const proxy = new THREE.Mesh(o.geometry, this.paint);
      proxy.matrixAutoUpdate = false;
      proxy.visible = false;
      this.proxies.push(proxy); this.scene.add(proxy);
    });
  }

  render(r: THREE.WebGLRenderer, camera: THREE.Camera, body: THREE.Object3D, width: number, height: number) {
    if (this.rt.width !== width || this.rt.height !== height) this.rt.setSize(width, height);
    let n = 0;
    body.traverseVisible(o => {
      if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || o.userData.noGhost) return;
      const mat = o.material as THREE.Material | THREE.Material[];
      const solid = (m: THREE.Material) => m.visible && !m.transparent && m.colorWrite;
      if (!(Array.isArray(mat) ? mat.some(solid) : solid(mat))) return;
      const proxy = this.proxies[n];
      if (!proxy) return;
      n++;
      // World matrices were updated in the color pass. Share geometry read-only;
      // never reparent the rig, swap its materials or change its visibility.
      proxy.geometry = o.geometry;
      proxy.matrix.copy(o.matrixWorld);
      proxy.matrixWorldNeedsUpdate = true;
      proxy.visible = true;
    });
    for (let i = n; i < this.proxies.length; i++) this.proxies[i].visible = false;
    r.setRenderTarget(this.rt);
    r.render(this.scene, camera);
    return this.rt.texture;
  }

  // Retain the prepared CPU pool on context loss; Three can upload it again.
  dispose() { this.rt.dispose(); this.paint.dispose(); }
}
