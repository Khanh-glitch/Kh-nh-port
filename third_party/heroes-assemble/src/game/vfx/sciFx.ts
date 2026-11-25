import * as THREE from 'three';
import type { Game } from '../game';
import { hdr, rnd, P_EMBER } from '../fx';
import { audio } from '../audio';
import { buildPart, type Part } from '../thachhocModel';

// =====================================================================================
//  SCI FX — how Zenku "thinks" on screen: parts that fly out of the field into his hands, a rotating blueprint
//  hologram, a scan sweep over the foe with a read-out, live wires linking his deployed devices, and the beams
//  / arcs those devices fire. Everything is procedural (additive meshes, pooled lines, shared box geometry).
// =====================================================================================

const BOX = new THREE.BoxGeometry(1, 1, 1);
const TEAL = 0x3fe0c0, AMB = 0xffb35a;
const addMat = (col: number, op = 1, k = 3) => new THREE.MeshBasicMaterial({ color: hdr(col, k), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

export class SciFx {
  private links: THREE.Mesh[] = [];
  constructor(private g: Game) {}

  /** a beam/wire segment drawn for one frame (or a few) — cheap pooled-free: lives in the FX timed list */
  line(a: THREE.Vector3, b: THREE.Vector3, col: number, w: number, life = 0.05, k = 3.5) {
    const d = b.clone().sub(a), len = d.length(); if (len < 0.01) return;
    const m = new THREE.Mesh(BOX, addMat(col, 1, k));
    m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(w, w, len); m.lookAt(b); m.frustumCulled = false;
    this.g.fx.duelVisual(m, ['beam', col], () => m.material.opacity);
    this.g.fx.addTimed(m, life, (kk) => { (m.material as THREE.MeshBasicMaterial).opacity = Math.min(1, kk * 1.4); });
  }
  /** persistent device links: call every frame with the chain of points; reuses a small mesh pool */
  drawLinks(pts: THREE.Vector3[], t: number, strong: boolean) {
    const need = Math.max(0, pts.length - 1);
    while (this.links.length < need) { const m = new THREE.Mesh(BOX, addMat(AMB, 0.5, 2.4)); m.frustumCulled = false; this.g.scene.add(m); this.g.fx.duelVisual(m, ['beam', AMB], () => m.material.opacity); this.links.push(m); }
    this.links.forEach((m, i) => {
      if (i >= need) { m.visible = false; return; }
      const a = pts[i], b = pts[i + 1], d = b.clone().sub(a), len = d.length();
      m.visible = true; m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(strong ? 0.07 : 0.035, strong ? 0.07 : 0.035, len); m.lookAt(b);
      (m.material as THREE.MeshBasicMaterial).opacity = (strong ? 0.9 : 0.28) + Math.sin(t * 9 + i * 1.7) * 0.12;
    });
  }
  clearLinks() { for (const m of this.links) { m.removeFromParent(); m.material instanceof THREE.Material && m.material.dispose(); } this.links.length = 0; }

  /** parts stream into `hand()` along curved paths; a wireframe blueprint spins at the hand while they arrive */
  assemble(parts: Part[], from: THREE.Vector3, hand: () => THREE.Vector3, dur: number) {
    const fx = this.g.fx;
    parts.forEach((kind, i) => {
      const obj = buildPart(kind); obj.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) fx.shared.add(m.geometry); });
      const start = from.clone().add(new THREE.Vector3(rnd(-2.6, 2.6), rnd(0.3, 2.4), rnd(-2.6, 2.6))), ctl = start.clone().lerp(from, 0.5).add(new THREE.Vector3(0, rnd(1, 2.2), 0));
      const delay = i * (dur * 0.18), life = dur * 0.55; let ping = false;
      fx.addTimed(obj, life, (k) => {
        const u = 1 - k, e = u * u * (3 - 2 * u), h = hand();
        const p = new THREE.Vector3().copy(start).multiplyScalar((1 - e) * (1 - e)).addScaledVector(ctl, 2 * e * (1 - e)).addScaledVector(h, e * e);
        obj.position.copy(p); obj.rotation.set(u * 9, u * 6, u * 4); obj.scale.setScalar(0.5 + e * 0.5);
        if (Math.random() < 0.6) fx.glow.spawn(p.x, p.y, p.z, 0, 0, 0, 0.18, 0.04, i % 2 ? TEAL : AMB, 0, 2, { kind: P_EMBER, hdr: 2.4 });
        if (k < 0.06 && !ping) { ping = true; audio.ratchet(2); fx.sparks(h, 4, 0xffffff, 3, 0.04); }
      }, delay);
    });
    // blueprint hologram
    const holo = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: hdr(TEAL, 2.2), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    const grid = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1, 1, 1)), new THREE.LineBasicMaterial({ color: hdr(AMB, 2), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    holo.add(grid);
    fx.addTimed(holo, dur * 0.95, (k, dt) => {
      const h = hand(); holo.position.copy(h).add(new THREE.Vector3(0, 0.45, 0)); holo.rotation.y += dt * 4; holo.rotation.x += dt * 1.6;
      const s = 0.18 + (1 - k) * 0.5 + Math.sin(k * 40) * 0.015; holo.scale.setScalar(s); grid.rotation.z += dt * 5; grid.scale.setScalar(1.6);
      (holo.material as THREE.LineBasicMaterial).opacity = Math.min(1, k * 3) * 0.9;
    });
  }

  /** scan sweep over a target: three ring slices climb from the feet to the head, plus a grid footprint */
  scan(at: THREE.Vector3, h: number, r = 1.4) {
    const fx = this.g.fx; audio.scan();
    const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.92, r, 40), addMat(TEAL, 0.9, 2.6)); ring.rotation.x = -Math.PI / 2;
    const grid = new THREE.Mesh(new THREE.PlaneGeometry(r * 3, r * 3, 6, 6), new THREE.MeshBasicMaterial({ color: hdr(TEAL, 1.4), wireframe: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); grid.rotation.x = -Math.PI / 2;
    const grp = new THREE.Group(); grp.add(ring, grid); grp.position.copy(at); fx.addTimed(grp, 0.7, (k) => { const u = 1 - k; ring.position.y = 0.05 + u * h; grid.position.y = 0.04; (ring.material as THREE.MeshBasicMaterial).opacity = Math.min(1, k * 2.5); (grid.material as THREE.MeshBasicMaterial).opacity = 0.5 * k; ring.scale.setScalar(1 + Math.sin(u * Math.PI) * 0.2); });
  }

  /** pillar of rock / coil / lens that "builds itself": returned update(progress 0..1) */
  tower(at: THREE.Vector3, height: number) {
    const root = new THREE.Group(); root.position.copy(at);
    const stone = new THREE.MeshToonMaterial({ color: 0x9a9486 }), stoneD = new THREE.MeshToonMaterial({ color: 0x6f6a60 }), cu = new THREE.MeshToonMaterial({ color: 0xc77b3b, emissive: 0x401a00 });
    const col = new THREE.Mesh(BOX, stone); col.castShadow = true; root.add(col);
    const base = new THREE.Mesh(BOX, stoneD); base.scale.set(1.5, 0.4, 1.5); base.position.y = 0.2; root.add(base);
    const rings: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(BOX, cu); r.scale.set(1.1, 0.12, 1.1); r.position.y = 0.8 + i * (height - 1.4) / 5; r.visible = false; root.add(r); rings.push(r); }
    const orb = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color: hdr(TEAL, 3) })); orb.scale.setScalar(0.5); orb.visible = false; root.add(orb);
    this.g.scene.add(root);
    let progress = 0;
    this.g.fx.duelVisual(root, ['tower', height], () => progress);
    return {
      root, orb,
      set: (p: number) => { progress = p; const h = Math.max(0.01, p * height); col.scale.set(0.8, h, 0.8); col.position.y = h / 2; rings.forEach((r, i) => { r.visible = p > (i + 1) / 7; }); orb.visible = p >= 1; orb.position.y = height + 0.3; },
      dispose: () => { root.removeFromParent(); [stone, stoneD, cu, orb.material as THREE.Material].forEach((m) => m.dispose()); },
    };
  }
}
