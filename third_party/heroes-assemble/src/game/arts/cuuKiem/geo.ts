import * as THREE from 'three';

/**
 * Procedural blade geometry for LIÊN HỢP · CỬU KIẾM MINH GIỚI.
 *
 * Every sword is a *loft*: a closed cross-section ring swept through a list of stations along +Z
 * (z = 0 at the pommel, z = L at the point). Crystal blades use a hexagonal lozenge section with stepped
 * notches and satellite shards; the black-steel blade uses an asymmetrical single-edge section with a
 * curved spine and a clipped kissaki. Geometry is non-indexed so each triangle is a flat facet; every
 * vertex carries (aT along-blade, aU around-section, aPart blade/hilt, aRnd per-facet random) which the
 * shaders use for veins, hamon, dissolve and the shatter finale. No boxes, no cylinders.
 */
type P2 = [number, number];
export interface Stn { z: number; hw: number; th: number; ox?: number; oy?: number }
export type BladeKind = 'crystal' | 'steel';

let seed = 90210;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

class Acc {
  pos: number[] = []; t: number[] = []; u: number[] = []; part: number[] = []; r: number[] = [];
  tri(v: THREE.Vector3[], t: number[], u: number[], part: number, r: number) {
    for (let i = 0; i < 3; i++) { this.pos.push(v[i].x, v[i].y, v[i].z); this.t.push(t[i]); this.u.push(u[i]); this.part.push(part); this.r.push(r); }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('aT', new THREE.Float32BufferAttribute(this.t, 1));
    g.setAttribute('aU', new THREE.Float32BufferAttribute(this.u, 1));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.part, 1));
    g.setAttribute('aRnd', new THREE.Float32BufferAttribute(this.r, 1));
    g.computeBoundingSphere();
    return g;
  }
}

const hexRing = (s: Stn): P2[] => [[s.hw, 0], [s.hw * .5, s.th], [-s.hw * .5, s.th], [-s.hw, 0], [-s.hw * .5, -s.th], [s.hw * .5, -s.th]];
const edgeRing = (s: Stn): P2[] => [[s.hw, 0], [s.hw * .25, s.th * .85], [-s.hw * .9, s.th], [-s.hw, 0], [-s.hw * .9, -s.th], [s.hw * .25, -s.th * .85]];
const octRing = (s: Stn): P2[] => Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2, k = i % 2 ? .78 : 1; return [Math.cos(a) * s.hw * k, Math.sin(a) * s.th * k] as P2; });

function loft(acc: Acc, st: Stn[], ring: (s: Stn) => P2[], part: number, L: number, o: { curve?: number; xf?: (v: THREE.Vector3) => void; tOverride?: number; caps?: boolean } = {}) {
  const curve = o.curve ?? 0;
  const rings = st.map(s => ring(s).map(([x, y]) => {
    const v = new THREE.Vector3(x + (s.ox ?? 0) + curve * Math.pow(Math.max(0, s.z) / L, 2), y + (s.oy ?? 0), s.z);
    o.xf?.(v); return v;
  }));
  const n = rings[0].length;
  const tOf = (i: number) => o.tOverride ?? st[i].z / L;
  for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < n; j++) {
    const k = (j + 1) % n, A = rings[i][j], B = rings[i][k], C = rings[i + 1][k], D = rings[i + 1][j];
    const ta = tOf(i), tb = tOf(i + 1), ua = j / n, ub = (j + 1) / n;
    acc.tri([A, B, C], [ta, ta, tb], [ua, ub, ub], part, rnd());
    acc.tri([A, C, D], [ta, tb, tb], [ua, ub, ua], part, rnd());
  }
  if (o.caps !== false) for (const e of [0, st.length - 1]) {
    const c = new THREE.Vector3(); rings[e].forEach(v => c.add(v)); c.divideScalar(n);
    for (let j = 0; j < n; j++) acc.tri([c, rings[e][j], rings[e][(j + 1) % n]], [tOf(e), tOf(e), tOf(e)], [.5, j / n, (j + 1) / n], part, rnd());
  }
}

/** Blade runs along +Z from pommel (z=0) to point (z=L). `W` is the half-width of the widest section. */
export function buildBlade(kind: BladeKind, L: number, W: number): THREE.BufferGeometry {
  const acc = new Acc(), S = (f: number, k: number, thk = .3): Stn => ({ z: f * L, hw: Math.max(.0005, k * W), th: Math.max(.0004, k * W * thk) });
  if (kind === 'crystal') {
    // Susanoo crystal: stepped notches (duplicate z with different widths) make a jagged, grown lattice edge.
    loft(acc, [S(.14, .3), S(.145, .55), S(.2, .9), S(.38, .95), S(.385, .76), S(.5, .86), S(.505, 1.05), S(.7, .92), S(.705, .7), S(.86, .5), S(.95, .25), S(1, 0)], hexRing, 0, L);
    // satellite shards grown out of the flats
    for (let i = 0; i < 9; i++) {
      const f = .26 + rnd() * .56, side = i % 2 ? 1 : -1, len = L * (.06 + rnd() * .07), w = W * (.16 + rnd() * .12);
      const base = new THREE.Vector3(side * W * .86, 0, f * L), lean = side * (.5 + rnd() * .5), pitch = .45 + rnd() * .35;
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(Math.sin(lean), (rnd() - .5) * .5, pitch * 1.2 + .5).normalize());
      const m = new THREE.Matrix4().compose(base, q, new THREE.Vector3(1, 1, 1));
      loft(acc, [{ z: 0, hw: w, th: w * .5 }, { z: len * .45, hw: w * .8, th: w * .4 }, { z: len, hw: .0005, th: .0004 }], hexRing, 0, L, { xf: v => v.applyMatrix4(m), tOverride: f });
    }
    // winged crystal guard + faceted grip + pommel gem
    loft(acc, [S(.148, .25, 1), S(.152, 2.1, .16), S(.162, 2.3, .18), S(.168, .5, 1)], octRing, 1, L);
  } else {
    // Diêm Vương black steel: one-edged, curved spine, clipped point.
    loft(acc, [S(.16, .62, .34), S(.2, .82, .32), S(.5, .84, .3), S(.8, .82, .28), S(.92, .66, .26), S(.975, .38, .22), { z: L, hw: .0006, th: .0004, ox: -W * .25 }], edgeRing, 0, L, { curve: .05 * L });
    loft(acc, [S(.146, .3, 1), S(.15, 1.7, .46), S(.158, 1.85, .5), S(.165, 1.5, .4), S(.168, .5, 1)], octRing, 1, L);
  }
  const gripR = kind === 'crystal' ? .2 : .17;
  loft(acc, [S(.03, gripR * 1.4, 1), S(.05, gripR * 1.0, 1), S(.1, gripR * 1.12, 1), S(.147, gripR * .9, 1)], octRing, 1, L);
  loft(acc, [S(0, .0, 1), S(.006, gripR * 1.7, 1), S(.026, gripR * 1.5, 1), S(.034, gripR * .8, 1)], hexRing, 1, L);
  return acc.geometry();
}
