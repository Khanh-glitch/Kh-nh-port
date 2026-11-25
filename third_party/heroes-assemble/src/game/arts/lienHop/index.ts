import * as THREE from 'three';
import type { Game } from '../../game';
import type { Player } from '../../player';
import { merge, torso, L_STAND } from '../../poses';
import type { Pose } from '../../rig';
import { P, type ArtScene, type TeamArtDef } from '../director';
import { V, lerp, ease, easeIn, easeOut, hush } from '../kit';
import { FireVolume, LienStage, Singularity, spawnRift } from './fx';
import { SliceField } from './slicer';

/**
 * LIÊN HỢP · KHÔNG XỨ × TRÙ TỬ  —  Gojatoru (Vô Lượng Không Xứ) + Sukana (Phục Ma Ngự Trù Tử)
 *
 *  I.   SONG LÃNH ĐỊA   0.0 – 3.5   hand seals, one curse-line tears the arena in two: cosmos | blood temple
 *  II.  VẠN TRẢM KÍCH   3.5 – 8.9   infinite-information freeze, Dismantle + Cleave storm slicing real meshes,
 *                                   Fuga drawn on a flame bow while Đỏ (Hách) × Xanh (Thương) fuse into Hư Thức: Tử
 *  III. ĐIỂM KỲ DỊ      8.9 – 13.4  both finishers launch from opposite ends, collide on the target: singularity,
 *                                   black/white impact frame, volumetric curse pillar, shell shatters like mirrors
 */
const DUR = 13.4;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

const SEAL_GOJ: Pose = merge(torso(0, 0.04), L_STAND, { armR: [-0.65, 0.55, -0.15], elbowR: [-1.5, 0, 0], armL: [-0.65, -0.55, 0.15], elbowL: [-1.5, 0, 0], head: [0.08, 0, 0] });
const SEAL_SUK: Pose = merge(torso(0, -0.2), { thighL: [-0.1, 0, 0.35], kneeL: [0.2, 0, 0], thighR: [-0.1, 0, -0.35], kneeR: [0.2, 0, 0], P: [0, -0.1, 0] },
  { armR: [-1.0, 0.25, -0.5], elbowR: [-1.6, 0, 0], armL: [-1.0, -0.25, 0.5], elbowL: [-1.6, 0, 0] });

const cast = (s: ArtScene): Player[] => [s.c, ...s.mates];
const who = (s: ArtScene, ids: string[]) => cast(s).find(p => ids.includes(p.char));
function enter(s: ArtScene, p: Player, at: THREE.Vector3) { if (!p.root.visible) s.show(p, true); s.place(p, at, s.origin); p.pos.y = 0; }

interface Bow { group: THREE.Group; string: THREE.Line; flame: FireVolume; geo: THREE.BufferGeometry[]; mats: THREE.Material[] }
interface Arrow { group: THREE.Group; fire: FireVolume; geo: THREE.BufferGeometry[]; mats: THREE.Material[] }
interface St {
  stage: LienStage; field: SliceField; stoneMat: THREE.MeshStandardMaterial; capMat: THREE.MeshBasicMaterial;
  bow: Bow; arrow: Arrow; proj: Singularity; col: FireVolume; cage: THREE.Group; cageMats: THREE.Material[]; cageGeo: THREE.BufferGeometry[];
  O: THREE.Vector3; ax: THREE.Vector3; per: THREE.Vector3; gojPos: THREE.Vector3; sukPos: THREE.Vector3;
  goj: Player; suk: Player; pulseE: number; released: boolean; fused: boolean; lastCut: number; projAt: THREE.Vector3;
  orbA: THREE.Vector3; orbB: THREE.Vector3; mono: [number, number, number][]; hole: boolean;
  arrowFrom: THREE.Vector3; projFrom: THREE.Vector3;
}

function makeBow(g: Game): Bow {
  const R = 1.7, arc = 1.9, group = new THREE.Group(), geo: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [];
  const tg = new THREE.TorusGeometry(R, 0.07, 6, 30, arc); geo.push(tg);
  const bm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff4a18).multiplyScalar(2.3) }); mats.push(bm);
  const limb = new THREE.Mesh(tg, bm); limb.position.x = -R; limb.rotation.z = -arc / 2; group.add(limb);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(R + 0.09, 0.03, 4, 30, arc), new THREE.MeshBasicMaterial({ color: 0x120000 })); geo.push(edge.geometry); mats.push(edge.material as THREE.Material);
  edge.position.x = -R; edge.rotation.z = -arc / 2; group.add(edge);
  const sg = new THREE.BufferGeometry().setFromPoints([V(), V(), V()]); geo.push(sg);
  const sm = new THREE.LineBasicMaterial({ color: new THREE.Color(0xffd0a0).multiplyScalar(2) }); mats.push(sm);
  const string = new THREE.Line(sg, sm); string.frustumCulled = false; group.add(string);
  const flame = new FireVolume(g, { mode: 0, scale: V(1.3, 4.6, 1.3), mid: 0xff2a08, hot: 0xffc080, soot: 1.6 });
  flame.mesh.position.set(0.1, 0, 0); group.add(flame.mesh); geo.push(flame.mesh.geometry); mats.push(flame.mat);
  return { group, string, flame, geo, mats };
}
function makeArrow(g: Game): Arrow {
  const group = new THREE.Group(), geo: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [];
  const hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe0b0).multiplyScalar(3) }); mats.push(hot);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.2, 6), hot); shaft.rotation.x = Math.PI / 2; shaft.position.z = -1.4; geo.push(shaft.geometry); group.add(shaft);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.9, 5), hot); head.rotation.x = Math.PI / 2; head.position.z = 0.65; geo.push(head.geometry); group.add(head);
  const fire = new FireVolume(g, { mode: 1, scale: V(1.9, 1.9, 8), mid: 0xff2208, hot: 0xffd0a0, soot: 1.8 });
  fire.mesh.position.z = -3.0; group.add(fire.mesh); geo.push(fire.mesh.geometry); mats.push(fire.mat);
  return { group, fire, geo, mats };
}
function infoCage(): { g: THREE.Group; mats: THREE.Material[]; geo: THREE.BufferGeometry[] } {
  const group = new THREE.Group(), mats: THREE.Material[] = [], geo: THREE.BufferGeometry[] = [];
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x40e8ff).multiplyScalar(2), wireframe: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const rm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xc080ff).multiplyScalar(2.2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  mats.push(m, rm);
  const ico = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), m); geo.push(ico.geometry); group.add(ico);
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.35 + i * 0.22, 0.018, 4, 64), rm); r.rotation.set(i * 1.05, i * 0.7, 0); geo.push(r.geometry); group.add(r); }
  return { g: group, mats, geo };
}

function orient(group: THREE.Object3D, f: THREE.Vector3) {
  const z = V().crossVectors(f, V(0, 1, 0)).normalize(), m = new THREE.Matrix4().makeBasis(f, V(0, 1, 0), z);
  group.quaternion.setFromRotationMatrix(m);
}

/** every-frame, time-driven state: domain fronts, seam, lens, shatter, weapons, debris */
function frame(s: ArtScene, st: St) {
  const t = s.t, g = s.g, dt = s.dt, { stage, field, O, ax, per } = st;
  const post = g.post;
  stage.rev.c = ease(seg(t, 0.55, 2.55)); stage.rev.b = ease(seg(t, 1.25, 3.35));
  stage.pulse = Math.max(0.3 + 0.3 * Math.sin(t * 7), st.pulseE);
  st.pulseE = Math.max(0, st.pulseE - dt * 1.8);
  stage.brk = ease(seg(t, 10.78, 12.0));
  stage.shardK = t >= 10.78 && t < 12.5 ? seg(t, 10.78, 12.2) * 1.05 : 0;
  stage.hideArena(t >= 3.4 && t < 10.9);
  stage.setShadows([st.goj.pos, st.suk.pos, s.v.pos]);
  stage.update(dt, t);
  // spatial distortion: domain birth swirls, info-freeze twist, heat haze over the pillar
  const gh = st.goj.pos.clone().setY(1.5), sh = st.suk.pos.clone().setY(1.5);
  if (t < 3.6) { const k = Math.sin(clamp01(t / 3.6) * Math.PI); post.warpKey('lh-g', gh, 0, 4.5, 0.5 * k); post.warpKey('lh-s', sh, 1, 4.5, 0.9 * k); }
  if (t > 3.5 && t < 9.2) post.warpKey('lh-i', s.vpos(1.2), 0, 3.6, 0.38 * Math.min(1, (t - 3.5) * 2));
  if (t > 9.8 && t < 11.4) post.warpKey('lh-h', O.clone().setY(2.5), 1, 9, 0.8);
  // black-hole lens at the collision point
  if (t >= 9.72 && t < 11.45) {
    const k = easeOut(seg(t, 9.72, 10.25)) * (1 - ease(seg(t, 10.95, 11.45)));
    post.setSingularity(O.clone().setY(1.3), 1.4 + 2.4 * easeOut(seg(t, 9.72, 10.7)), k);
  } else post.setSingularity(null);
  const sk = t >= 10.8 && t < 12.0 ? seg(t, 10.8, 12.0) : 0;
  post.setShatter(sk, O.clone().setY(1.3));
  let mono = 0, inv = 0; for (const [a, b, i] of st.mono) if (t >= a && t < b) { mono = 1; inv = i; }
  post.setMono(mono, inv);
  // sliceable debris
  st.capMat.color.setRGB(lerp(0.5, 3.4, field.heat), lerp(0.04, 1.3, field.heat * field.heat), lerp(0.03, 0.7, field.heat * field.heat * field.heat));
  field.update(dt, s.vpos(1), t < 4.5 ? 0.9 : 0.25);
  if (t >= 9.75 && t < 10.78) {
    const c = O.clone().setY(1.3);
    for (const p of field.pieces) { p.vel.addScaledVector(c.clone().sub(p.mesh.position).normalize(), dt * 9); p.ang.multiplyScalar(1 + dt * 1.5); }
  }
  if (t > 12.2) field.setScale(Math.max(0, 1 - (t - 12.2) / 0.9));
  // info cage
  const cageK = ease(seg(t, 3.5, 4.1)) * (1 - ease(seg(t, 10.7, 10.95)));
  st.cage.visible = cageK > 0.01;
  if (st.cage.visible) {
    st.cage.position.copy(s.vpos(1.15)); st.cage.rotation.y += dt * 0.7; st.cage.rotation.x += dt * 0.3;
    st.cage.scale.setScalar(1.7 * (0.6 + 0.4 * cageK) + Math.sin(t * 5) * 0.05);
    st.cage.children.forEach((c, i) => { if (i) { c.rotation.z += dt * (0.8 + i * 0.5); c.rotation.x += dt * 0.2 * i; } });
    st.cageMats.forEach(m => { (m as THREE.MeshBasicMaterial).opacity = 0.55 * cageK; });
  }
  // victim hangs in the information field
  if (t > 3.5 && t < 10.7) s.v.pos.y = 0.3 + Math.sin(t * 2.1) * 0.09 + (t > 9.7 ? seg(t, 9.7, 10.6) * 0.9 : 0);
  // Sukana's flame bow + Fuga
  const f = ax.clone().negate(), apex = st.suk.pos.clone().addScaledVector(f, 0.95).setY(1.6);
  const bowK = ease(seg(t, 6.45, 7.0)) * (1 - step(t, 8.95));
  st.bow.group.visible = bowK > 0.01;
  if (st.bow.group.visible) {
    st.bow.group.position.copy(apex); orient(st.bow.group, f); st.bow.group.scale.setScalar(0.4 + 0.6 * bowK);
    const draw = ease(seg(t, 6.9, 8.6)) * 1.7, R = 1.7, arc = 1.9;
    const rest = -R + R * Math.cos(arc / 2), tipY = R * Math.sin(arc / 2);
    const pos = st.bow.string.geometry.attributes.position as THREE.BufferAttribute;
    pos.setXYZ(0, rest, tipY, 0); pos.setXYZ(1, rest - draw, 0, 0); pos.setXYZ(2, rest, -tipY, 0); pos.needsUpdate = true;
    st.bow.flame.intensity = bowK * (0.7 + 0.3 * Math.sin(t * 11));
    if (!st.released) {
      const nock = apex.clone().addScaledVector(f, (rest - draw) * st.bow.group.scale.x);
      st.arrow.group.position.copy(nock).addScaledVector(f, 3.0 * st.bow.group.scale.x); st.arrow.group.lookAt(st.arrow.group.position.clone().add(f));
      st.arrow.group.visible = bowK > 0.2; st.arrow.fire.intensity = ease(seg(t, 6.9, 8.7)) * 0.95 + 0.05;
    }
  }
  // released Fuga + launched Hư Thức: Tử travel from opposite ends of the divided arena
  if (t >= 8.95 && t < 9.75) {
    const u = easeIn(seg(t, 8.95, 9.72)) * 0.85 + seg(t, 8.95, 9.72) * 0.15, T = O.clone().setY(1.3);
    st.arrow.group.position.copy(st.arrowFrom).lerp(T, u); st.arrow.group.lookAt(T); st.arrow.fire.intensity = 1.1;
    st.proj.group.position.copy(st.projFrom).lerp(T, u);
    st.proj.set(1.2 + u * 0.3, 1);
    if (Math.random() < 0.9) g.fx.bolt(st.proj.group.position.clone(), st.proj.group.position.clone().add(V((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 5)), Math.random() < 0.5 ? 0xb860ff : 0xe0c8ff, 0.1, 0.8, 0.06, false);
    s.vfx.particles({ at: st.arrow.group.position.clone(), n: 10, spread: 'cone', dir: f.clone().negate(), cone: 0.5, speed: 6, life: 0.5, colors: [0xffd0a0, 0xff2a10], size: 0.22, drag: 2 });
  }
  void per;
}
const step = (t: number, edge: number) => (t >= edge ? 1 : 0);

export const lienhop: TeamArtDef = {
  id: 'lienhop', name: 'LIÊN HỢP · KHÔNG XỨ × TRÙ TỬ', vi: 'Vô Lượng Không Xứ giao tranh Phục Ma Ngự Trù Tử — Hư Thức: Tử gặp Hỏa Tiễn Fuga', style: 'space',
  desc: 'Gojatoru + Sukana: song lãnh địa xé đôi đấu trường → Vạn Trảm Kích cắt nát không gian → Hư Thức: Tử và Fuga va chạm tạo điểm kỳ dị.',
  members: [['vocuc'], ['tramvuong']],
  trigger: { kind: 'field', range: 14, radius: 14, time: 0.75 }, dmg: 170, dur: DUR, col: [0xb05aff, 0xff2a22, 0x050010], authoredFinish: true,
  motif: { notes: [0, 3, 7, 10, 12, 15], base: 131, type: 'sawtooth' },
  script(s) {
    const g = s.g, t = s.t;
    const goj = who(s, ['vocuc']) ?? s.c, suk = who(s, ['tramvuong']) ?? s.c;
    const side = s.c === g.player ? 'p' : 'b';
    let st = s.vars.st as St | undefined;

    // =================================================================== I · SONG LÃNH ĐỊA GIAO TRANH
    s.at(0, () => {
      const ax = s.c === suk ? s.fwd.clone().negate() : s.fwd.clone(); ax.setY(0).normalize();
      const per = V(-ax.z, 0, ax.x), O = s.origin.clone();
      const lim = g.world.limit - 1.6; let D = 10.5;
      while (D > 6 && (O.clone().addScaledVector(ax, -D).length() > lim || O.clone().addScaledVector(ax, D).length() > lim)) D -= 0.5;
      const gojPos = O.clone().addScaledVector(ax, -D), sukPos = O.clone().addScaledVector(ax, D);
      const stage = new LienStage(g, { origin: O, ax, goj: gojPos, suk: sukPos });
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x2a2840, emissive: 0x1a4aa0, emissiveIntensity: 0.5, flatShading: true, roughness: 0.8, side: THREE.DoubleSide });
      const capMat = new THREE.MeshBasicMaterial({ color: 0x601008, side: THREE.DoubleSide });
      const field = new SliceField(g.scene, [stoneMat, capMat], 90);
      const bow = makeBow(g), arrow = makeArrow(g), proj = new Singularity(g), cage = infoCage();
      const col = new FireVolume(g, { mode: 0, scale: V(10, 58, 10), mid: 0xff1408, hot: 0xffb070, soot: 2.4, intensity: 0 });
      col.mesh.position.copy(O).setY(29); col.intensity = 0;
      bow.group.visible = false; arrow.group.visible = false; proj.group.visible = false;
      g.scene.add(bow.group, arrow.group, proj.group, cage.g, col.mesh);
      const S: St = {
        stage, field, stoneMat, capMat, bow, arrow, proj, col, cage: cage.g, cageMats: cage.mats, cageGeo: cage.geo, O, ax, per, gojPos, sukPos, goj, suk,
        pulseE: 0, released: false, fused: false, lastCut: -1, projAt: V(), orbA: V(), orbB: V(), hole: false, arrowFrom: V(), projFrom: V(),
        mono: [[9.7, 9.8, 0], [9.8, 9.86, 1], [10.78, 10.86, 1], [10.86, 10.9, 0]],
      };
      st = s.vars.st = S;
      s.onExit(() => {
        stage.dispose(); field.dispose(); stoneMat.dispose(); capMat.dispose(); proj.group.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
        for (const o of [bow, arrow]) { g.scene.remove(o.group); o.geo.forEach(x => x.dispose()); o.mats.forEach(x => x.dispose()); }
        g.scene.remove(proj.group, cage.g, col.mesh); cage.geo.forEach(x => x.dispose()); cage.mats.forEach(x => x.dispose()); col.mesh.geometry.dispose(); col.mat.dispose();
        g.post.clearLienHop(); g.darkA = 0;
      });
      enter(s, goj, gojPos); enter(s, suk, sukPos);
      s.face(goj, O); s.face(suk, O); s.pose(goj, SEAL_GOJ); s.pose(suk, SEAL_SUK); s.pose(s.v, P.bound);
      hush(s, 0x9a80ff, 0.28); g.darkA = 0.25; g.post.barsTarget = 1;
      g.callout('LÃNH ĐỊA · VÔ LƯỢNG KHÔNG XỨ', 'Gojatoru kết ấn — vũ trụ sâu thẳm mở ra', 'ult', side);
      g.say2(goj, 'Lãnh địa triển khai — Vô Lượng Không Xứ.');
      s.sfx.voidHum(3.4); s.sfx.riser(1.1, 90, 900, 'sine', 0.14);
      s.vfx.glyph(gojPos.clone().setY(0.08), 6.2, 0x38e8ff, 'star', 3, { spin: 0.5 });
      s.vfx.particles({ at: gojPos.clone().setY(1.4), n: 140, spread: 'implode', radius: 3.4, life: 0.9, colors: [0xffffff, 0x38e8ff], size: 0.11 });
      s.cam({ pos: () => gojPos.clone().addScaledVector(ax, 4.2).addScaledVector(per, 2.3).setY(1.15), look: () => gojPos.clone().setY(1.65), fov: 40, blend: 0 });
    });
    if (!st) return;

    s.at(1.15, () => {
      g.callout('LÃNH ĐỊA · PHỤC MA NGỰ TRÙ TỬ', 'Sukana kết ấn — biển máu và điện thờ xương sọ', 'ult', side);
      g.say2(suk, 'Phục Ma Ngự Trù Tử.');
      s.sfx.gong(62); s.sfx.riser(1.1, 70, 700, 'sawtooth', 0.12);
      s.vfx.glyph(st!.sukPos.clone().setY(0.08), 6.2, 0xff2a22, 'cut', 3, { spin: -0.5 });
      s.vfx.particles({ at: st!.sukPos.clone().setY(1.4), n: 140, spread: 'implode', radius: 3.4, life: 0.9, colors: [0xff9a50, 0xff2a22], size: 0.12 });
      const { sukPos, ax, per } = st!;
      s.cam({ pos: () => sukPos.clone().addScaledVector(ax, -4.2).addScaledVector(per, -2.3).setY(1.15), look: () => sukPos.clone().setY(1.7), fov: 40, blend: 0.05 });
      st!.pulseE = 1;
    });
    s.every(0.2, 2.3, 0.12, i => {
      const gp = st!.gojPos, sp = st!.sukPos;
      if (i % 2) s.g.fx.bolt(gp.clone().setY(1.5), gp.clone().add(V((Math.random() - 0.5) * 4, 1 + Math.random() * 3, (Math.random() - 0.5) * 4)), 0x70f0ff, 0.12, 0.6, 0.04, false);
      else s.g.fx.sparks(sp.clone().setY(1.6), 6, 0xff5030, 8);
    });
    // the curse-line tears the arena: wide establishing shot
    s.at(2.3, () => {
      const { O, per } = st!;
      s.cam({ pos: () => O.clone().addScaledVector(per, 30 - (s.t - 2.3) * 1.5).setY(8 + (s.t - 2.3) * 1.2), look: () => O.clone().setY(3), fov: 52, blend: 0.35 });
      s.sfx.crack(); s.sfx.boom(1.2); st!.pulseE = 1; s.shake(0.5);
      s.vfx.shock(O.clone().setY(0.1), 60, 0xd8b0ff, 1.4, { ground: true });
      g.post.shockAt(O.clone().setY(1), 0.8, 1, 0.8);
      for (let i = -3; i <= 3; i++) s.g.fx.bolt(O.clone().addScaledVector(per, i * 7).setY(0.1), O.clone().addScaledVector(per, i * 7).setY(14 + Math.random() * 12), i % 2 ? 0xe0c0ff : 0xff5a4a, 0.5, 1.2, 0.09, false);
    });
    s.at(3.4, () => {
      s.flash(0.8); s.sfx.boom(1.6); s.sfx.shimmer(1.6, 1500); st!.pulseE = 1;
      // the debris of both halves materialises around the frozen target
      const { field, O } = st!, mk = (geo: THREE.BufferGeometry, p: THREE.Vector3, e?: THREE.Euler) => field.add(geo, p, e);
      for (let i = 0; i < 9; i++) {
        const geo = new THREE.IcosahedronGeometry(1, 1), pa = geo.attributes.position as THREE.BufferAttribute;
        for (let k = 0; k < pa.count; k++) { const x = pa.getX(k), y = pa.getY(k), z = pa.getZ(k), n = 1 + 0.22 * Math.sin(x * 5.1 + y * 3.7) * Math.cos(z * 4.3 + i); pa.setXYZ(k, x * n, y * n, z * n); }
        geo.scale(0.7 + Math.random() * 0.6, 0.6 + Math.random() * 0.6, 0.7 + Math.random() * 0.6);
        const a = i / 9 * Math.PI * 2 + Math.random() * 0.5, r = 2.8 + Math.random() * 2.8;
        mk(geo, O.clone().add(V(Math.cos(a) * r, 0.9 + Math.random() * 3.6, Math.sin(a) * r)), new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3));
      }
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; mk(new THREE.BoxGeometry(2.6, 0.6, 1.7), O.clone().add(V(Math.cos(a) * 4.3, 1.2 + i * 1.3, Math.sin(a) * 4.3)), new THREE.Euler(0.3 * i, a, 0.2)); }
      for (let i = 0; i < 2; i++) { const a = i * Math.PI + 1.1; mk(new THREE.BoxGeometry(0.85, 3.8, 0.85), O.clone().add(V(Math.cos(a) * 3.6, 2.1, Math.sin(a) * 3.6)), new THREE.Euler(0.15, a, 0.1)); }
      field.pieces.forEach(p => p.ang.set((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4));
    });

    // =================================================================== II · VẠN TRẢM KÍCH
    s.at(3.5, () => {
      const { goj: gj, O } = st!;
      s.pose(gj, P.palm); s.face(gj, O);
      g.say2(gj, 'Vô Hạn Thông Tin.');
      g.callout('VÔ HẠN THÔNG TIN', 'Mục tiêu đóng băng dưới lượng thông tin vô hạn', 'ult', side);
      s.sfx.chord([0, 7, 12, 19], 262, 1.8, 'sine', 0.06); s.sfx.shimmer(1.4, 2600);
      s.vfx.particles({ at: s.vpos(1.2), n: 260, spread: 'implode', radius: 6, life: 1.1, colors: [0xffffff, 0x40e8ff], size: 0.1, swirl: 4 });
      for (let i = 0; i < 3; i++) s.vfx.glyph(s.vpos(1.2), 2.6 + i * 0.5, i % 2 ? 0xc080ff : 0x40e8ff, i % 2 ? 'circuit' : 'grid', 5.6, { vertical: true, face: V(Math.cos(i * 2.1), 0.2 * i, Math.sin(i * 2.1)), spin: 0.7 + i * 0.3 });
      st!.pulseE = 1;
    });
    s.at(3.9, () => s.orbit(() => s.vpos(1.3), 6.4, 1.3, 0.4, 0.7, 46, 0.3));
    s.every(3.6, 4.6, 0.05, () => { const a = Math.random() * 6.28; s.g.fx.bolt(s.vpos(1.2).add(V(Math.cos(a) * 5, Math.random() * 3 - 1, Math.sin(a) * 5)), s.vpos(1.2), Math.random() < 0.5 ? 0x70f0ff : 0xe0b0ff, 0.14, 0.5, 0.03, false); });

    // Sukana's gesture: Dismantle (thin, countless) and Cleave (heavy, X-shaped)
    s.at(4.55, () => {
      const { suk: sk } = st!;
      s.pose(sk, P.castOne);
      g.say2(sk, 'Giải. Bát.');
      g.callout('VẠN TRẢM KÍCH · GIẢI & BÁT', 'Bão trảm kích đan chéo cắt nát không gian quanh đối thủ', 'ult', side);
      s.sfx.gong(55); s.sfx.riser(0.8, 200, 3000, 'sawtooth', 0.12);
      s.over(() => sk.pos.clone().setY(1.7), () => s.vpos(1.2), 4.6, 1.6, 1.2, 46, 0.1);
    });
    const poses = [P.slashSide, P.slashBack, P.slashHigh, P.slashDown];
    s.every(4.6, 6.5, 0.09, i => {
      const { O, field } = st!, c = s.vpos(1.1).add(V((Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 1.8, (Math.random() - 0.5) * 2.4));
      const th = Math.random() * Math.PI, ph = (Math.random() - 0.5) * 1.4;
      const dir = V(Math.cos(th) * Math.cos(ph), Math.sin(ph), Math.sin(th) * Math.cos(ph)).normalize(), len = 4 + Math.random() * 3;
      const nrm = V().crossVectors(dir, V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)).normalize();
      s.vfx.crescent(c, Math.random() * 6, Math.random() * 6, 1.6 + Math.random() * 2, 0xffffff, 0xff3b22, 0.18, { width: 0.05, arc: 1.3, pitch: Math.random() * 3 });
      spawnRift(g, c, dir, len, 0xff5a3a, 0.5);
      if (i % 2 === 0) g.post.cutLine(c.clone().addScaledVector(dir, -len / 2), c.clone().addScaledVector(dir, len / 2), 0.32, 0.02);
      field.cut(c, nrm, 1.1, s.t);
      g.fx.sparks(c, 5, 0xffd0c0, 9);
      s.hit(0.011, { sfx: 'light', power: 0.3 }); s.sfx.slash(1 + Math.random() * 0.6);
      if (i % 3 === 0) s.pose(st!.suk, poses[(i / 3) % 4 | 0]);
      void O;
    });
    for (const [tt, k] of [[5.15, 0], [5.6, 1], [6.0, 2], [6.35, 3]] as const) s.at(tt, () => {
      const { O, field } = st!, c = s.vpos(1.2), a = k * 0.9 + 0.3;
      const d1 = V(Math.cos(a), 0.55, Math.sin(a)).normalize(), d2 = V(Math.cos(a + 1.9), -0.5, Math.sin(a + 1.9)).normalize();
      s.vfx.crescent(c, a, 0.4, 5.2, 0xff4a30, 0x0a0000, 0.38, { width: 0.2, arc: 1.5, pitch: 0.4 + k * 0.4, ink: true });
      s.vfx.crescent(c, a + 1.9, -0.4, 5.2, 0xffffff, 0xff2a22, 0.34, { width: 0.1, arc: 1.5, pitch: -0.5 - k * 0.3 });
      spawnRift(g, c, d1, 13, 0xff6a4a, 0.8); spawnRift(g, c, d2, 13, 0xffe0d0, 0.8);
      g.post.cutLine(c.clone().addScaledVector(d1, -6), c.clone().addScaledVector(d1, 6), 0.7, 0.05);
      g.post.cutLine(c.clone().addScaledVector(d2, -6), c.clone().addScaledVector(d2, 6), 0.7, 0.045);
      field.cut(c, V().crossVectors(d1, d2).normalize(), 2.2, s.t); field.cut(c, V().crossVectors(d1, V(0, 1, 0)).normalize(), 1.8, s.t); field.cut(c, V().crossVectors(d2, V(0, 1, 0)).normalize(), 1.8, s.t);
      s.flash(0.22); s.stop(0.05); s.shake(0.55); s.sfx.boom(0.7); s.sfx.slash(0.7); st!.pulseE = 1;
      s.hit(0.04, { sfx: 'heavy', power: 0.8 });
      g.fx.crack(O.clone().setY(0.05), 6 + k, 0xff2a22); g.fx.sparks(c, 24, 0xffffff, 16);
      s.pose(st!.suk, k % 2 ? P.slashBack : P.slashDown);
      g.post.shockAt(c, 0.5, 1.1, 0.45);
    });
    s.at(5.0, () => s.low(() => st!.O, 7.2, Math.PI * 0.35, 50, 0.1));
    s.at(5.55, () => s.top(() => st!.O.clone().setY(1), 15, 60, 0.12));
    s.at(6.0, () => s.wide(() => s.vpos(1.2), 11, 2.4, Math.PI * 0.5, 52, 0.1));

    // Sukana draws Fuga on a bow of flame
    s.at(6.45, () => {
      const { suk: sk, sukPos, ax, per } = st!;
      s.pose(sk, P.prepR); s.face(sk, st!.O);
      st!.bow.group.visible = true; st!.arrow.group.visible = true;
      g.say2(sk, 'Hỏa tiễn… Fuga.');
      g.callout('HỎA CUNG · FUGA', 'Mũi tên hỏa diệm được kéo căng', 'ult', side);
      s.sfx.fire(2.4); s.sfx.riser(2.2, 60, 500, 'sawtooth', 0.14);
      s.vfx.particles({ at: sk.pos.clone().setY(1.6), n: 160, spread: 'implode', radius: 4, life: 1.1, colors: [0xffc080, 0xff2a10], size: 0.14 });
      s.cam({ pos: () => sukPos.clone().addScaledVector(ax, -2.4).addScaledVector(per, -1.9).setY(2.0), look: () => sukPos.clone().addScaledVector(ax, -1.2).setY(1.6), fov: 42, blend: 0.15 });
    });
    s.every(6.5, 8.9, 0.05, () => { const sp = st!.suk.pos.clone().setY(1.6); s.g.fx.chargeIn(sp.addScaledVector(st!.ax, -1.0), 0xff6a30, 2, 2.4); });

    // Gojatoru: Đỏ (Hách) × Xanh (Thương) → Hư Thức: Tử
    s.at(7.05, () => {
      const { goj: gj, gojPos, ax, per } = st!;
      s.pose(gj, P.armsWide);
      g.say2(gj, 'Cực Chi Phiên: Hách. Thương.');
      g.callout('HỘI TỤ · HÁCH × THƯƠNG', 'Quả cầu Đỏ và Xanh va chạm — Hư Thức: Tử', 'ult', side);
      const c0 = () => gojPos.clone().addScaledVector(ax, 0.9).setY(1.6);
      const u = () => ease(seg(s.t, 7.9, 8.4)), bob = () => Math.sin(s.t * 6) * 0.15;
      s.vars.blue = s.vfx.orb(() => c0().addScaledVector(per, 1.8 * (1 - u()) + 0.0).add(V(0, bob(), 0)).addScaledVector(ax, u() * 0.5), 0.62, 0xffffff, 0x2060ff, 1.4, { style: 0 });
      s.vars.red = s.vfx.orb(() => c0().addScaledVector(per, -1.8 * (1 - u()) + 0.0).add(V(0, -bob(), 0)).addScaledVector(ax, u() * 0.5), 0.62, 0xffffff, 0xff2030, 1.4, { style: 0 });
      s.sfx.chord([0, 6, 11], 220, 1.8, 'sine', 0.06);
      s.cam({ pos: () => gojPos.clone().addScaledVector(ax, 3.4).addScaledVector(per, -2.2).setY(1.9), look: () => c0().addScaledVector(ax, 0.3), fov: 42, blend: 0.15 });
    });
    s.every(7.1, 8.35, 0.07, () => { const { gojPos, ax } = st!, c = gojPos.clone().addScaledVector(ax, 1.4).setY(1.6); s.g.fx.chargeIn(c, Math.random() < 0.5 ? 0x4080ff : 0xff3040, 2, 2.2); });
    s.at(8.4, () => {
      const { gojPos, ax, proj } = st!;
      st!.fused = true; s.slow(0.3, 0.55);
      const c = gojPos.clone().addScaledVector(ax, 1.4).setY(1.6);
      proj.group.position.copy(c); proj.group.visible = true; proj.set(0.3, 1);
      s.sfx.riser(0.6, 2200, 70, 'sine', 0.2); s.sfx.boom(1.0); s.flash(0.55); st!.pulseE = 1;
      s.vfx.shock(c, 6, 0xb05aff, 0.6, { r0: 5 }); g.post.shockAt(c, 0.7, 1.2, 0.5);
      s.vfx.particles({ at: c, n: 220, speed: 14, life: 0.9, colors: [0xffffff, 0xb05aff], size: 0.14, drag: 3 });
      s.orbit(() => c, 5.2, 1.2, 0.4, 0.5, 44, 0.2);
    });
    s.span(8.4, 8.95, u => { const { proj, gojPos, ax } = st!; proj.group.position.copy(gojPos).addScaledVector(ax, 1.4).setY(1.6); proj.set(0.3 + easeOut(u) * 0.9, 1); });
    s.every(8.4, 8.95, 0.05, () => { const c = st!.proj.group.position; s.g.fx.bolt(c.clone(), c.clone().add(V((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 6)), Math.random() < 0.6 ? 0xb860ff : 0x2a0050, 0.12, 0.9, 0.07, false); });

    // =================================================================== III · ĐIỂM KỲ DỊ
    s.at(8.55, () => {
      const { O, per } = st!;
      s.cam({ pos: () => O.clone().addScaledVector(per, 29).setY(6 - (s.t - 8.55) * 0.6), look: () => O.clone().setY(2), fov: 58, blend: 0.3 });
      st!.pulseE = 1; s.sfx.drum(6, 0.1, 70);
    });
    s.at(8.95, () => {
      const { goj: gj, suk: sk, arrow, proj, O, gojPos, sukPos, ax, per } = st!;
      st!.released = true;
      s.pose(gj, P.throwFwd); s.pose(sk, P.throwFwd);
      g.say2(gj, 'Hư Thức… Tử.'); g.say2(sk, 'Khai — Fuga!');
      g.callout('HƯ THỨC: TỬ × HỎA TIỄN FUGA', 'Hai tuyệt kỹ lao vào mục tiêu từ hai đầu lãnh địa', 'ult', side);
      const from = st!.arrow.group.position.clone();
      st!.arrowFrom.copy(from); st!.projFrom.copy(proj.group.position);
      void arrow; void gojPos; void sukPos;
      s.slow(0.4, 0.8);
      s.sfx.beam(1, 90); s.sfx.whoosh(0.6, 3000, 0.5); s.sfx.fire(1.2); s.sfx.voidHum(1.2);
      s.vfx.ribbon(() => st!.proj.group.position.clone(), 0xb05aff, 1.8, 1.0, { len: 24 });
      s.vfx.ribbon(() => st!.arrow.group.position.clone(), 0xff3a1a, 1.5, 1.0, { len: 24 });
      s.vfx.beam(proj.group.position.clone(), O.clone().setY(1.3), 1.2, 0xe0c8ff, 0x3a0070, 0.8, { style: 'void', grow: 0.2 });
      s.vfx.beam(from.clone(), O.clone().setY(1.3), 1.0, 0xffd0a0, 0xff1408, 0.8, { style: 'fire', grow: 0.2 });
      s.wide(() => O.clone().setY(1.6), 25, 3, Math.PI * 0.5, 58, 0.12);
      void per; void ax;
    });
    // the collision: a singularity is born on the target
    s.at(9.72, () => {
      const { O, proj, arrow } = st!, c = O.clone().setY(1.3);
      st!.hole = true; arrow.group.visible = false;
      proj.group.position.copy(c); proj.set(0.5, 1);
      s.flash(1); s.stop(0.13); s.shake(1);
      s.sfx.boom(2.4); s.sfx.thunder(1.6); s.sfx.crack();
      g.callout('ĐIỂM KỲ DỊ', 'Lực xóa sổ tím hư không gặp cột lửa nguyền rủa đỏ-đen', 'ult', side);
      s.vfx.shock(c, 10, 0xe0c8ff, 0.7, { r0: 1 }); s.vfx.shock(c, 8, 0xff3a22, 0.9, { r0: 1, delay: 0.1 });
      s.vfx.shock(O.clone().setY(0.1), 34, 0xff2a22, 1.3, { ground: true }); s.vfx.shock(O.clone().setY(0.12), 26, 0xb05aff, 1.5, { ground: true, delay: 0.15 });
      g.post.shockAt(c, 1, 1.2, 0.8);
      s.vfx.particles({ at: c, n: 700, speed: 26, life: 1.4, colors: [0xffffff, 0xff2a10], size: 0.17, drag: 2.2, swirl: 3 });
      s.vfx.particles({ at: c, n: 500, speed: 20, life: 1.6, colors: [0xf0e0ff, 0x8a2cff], size: 0.16, drag: 1.8, swirl: -3 });
      s.slow(0.18, 1.1);
      s.cam({ pos: () => O.clone().addScaledVector(st!.per, 8 + easeOut(seg(s.t, 9.72, 11.0)) * 12).setY(1.8 + (s.t - 9.72) * 1.4), look: () => O.clone().setY(1.5 + (s.t - 9.72) * 0.4), fov: 38 + easeOut(seg(s.t, 9.72, 11)) * 14, blend: 0.0 });
    });
    s.span(9.72, 11.2, u => {
      const { proj, O, col } = st!;
      const grow = easeOut(seg(u, 0, 0.45)), die = 1 - ease(seg(u, 0.78, 1));
      proj.set((0.5 + grow * 2.2) * die * (1 + Math.sin(s.t * 40) * 0.03), 1);
      proj.group.position.copy(O).setY(1.3);
      col.intensity = ease(seg(s.t, 9.9, 10.35)) * (1 - ease(seg(s.t, 11.0, 11.8)));
    });
    s.every(9.75, 10.78, 0.06, i => {
      const { O } = st!, c = O.clone().setY(1.3);
      s.g.fx.bolt(c.clone(), c.clone().add(V((Math.random() - 0.5) * 12, Math.random() * 8 - 2, (Math.random() - 0.5) * 12)), i % 2 ? 0xb860ff : 0xff3a22, 0.14, 1.0, 0.08, false);
      s.hit(0.028, { sfx: 'heavy', power: 0.6 });
      if (i % 3 === 0) s.g.fx.sparks(c, 12, i % 2 ? 0xe0c8ff : 0xffa070, 18);
    });
    // the climax: ink frame, shell shatters like mirrors, battlefield swept away
    s.at(10.78, () => {
      const { O } = st!, c = O.clone().setY(1.3);
      s.flash(1); s.stop(0.14); s.shake(1); st!.pulseE = 1;
      s.sfx.boom(3); s.sfx.crack(); s.sfx.thunder(2); s.sfx.shimmer(1.8, 3800);
      g.callout('LÃNH ĐỊA VỠ NÁT', 'Hai lớp vỏ lãnh địa vỡ thành ngàn mảnh gương', 'ult', side);
      s.vfx.shock(c, 46, 0xffffff, 1.2, { r0: 2 }); s.vfx.shock(O.clone().setY(0.1), 80, 0xff2a22, 1.8, { ground: true }); s.vfx.shock(O.clone().setY(0.14), 64, 0xb05aff, 2.0, { ground: true, delay: 0.12 });
      g.post.shockAt(c, 1, 1.4, 1.0); g.post.shockAt(c, 0.8, 0.9, 1.4);
      g.world.blast(O, 40, 26); g.fx.blast(O, 30, 22);
      s.vfx.crater(O, 9, 0x14000c);
      st!.field.blast(c, 16);
      s.vfx.particles({ at: O.clone().setY(0.5), n: 900, spread: 'disc', speed: 44, life: 2.6, colors: [0xffd0b0, 0xff3a2a], size: 0.34, drag: 1.1, gravity: 3 });
      s.vfx.particles({ at: O.clone().setY(0.6), n: 600, spread: 'disc', speed: 36, life: 2.4, colors: [0xe8d0ff, 0x7a2cff], size: 0.3, drag: 1.0, gravity: 2 });
      s.vfx.particles({ at: c, n: 600, speed: 30, life: 2.8, colors: [0xffffff, 0xff2a10], size: 0.2, drag: 0.8, gravity: 6 });
      s.finish({ kb: 22, up: 15, dir: st!.ax });
      s.wide(() => O.clone().setY(3), 30, 13, 0.9, 62, 0.2);
      s.grade(0xff5a5a, 0.18);
    });
    s.at(11.6, () => {
      const { O, per } = st!;
      s.sfx.whoosh(1.4, 900, 0.4); s.slow(0.6, 0.5);
      s.cam({ pos: () => O.clone().addScaledVector(per, 26 + (s.t - 11.6) * 2).setY(10 + (s.t - 11.6) * 2.5), look: () => O.clone().setY(2), fov: 56, blend: 0.6 });
    });
    s.every(10.9, 12.8, 0.07, () => {
      const a = Math.random() * 6.28, r = 3 + Math.random() * 26, p = st!.O.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r));
      s.g.fx.sparks(p.setY(0.3), 4, Math.random() < 0.5 ? 0xff5a3a : 0xc890ff, 12);
    });

    if (st) frame(s, st);
    void t;
  },
};

/** Compile the take's shaders during match load so the first cast never hitches. */
export function prewarmLienHop(g: Game) {
  if (g.headless || !g.renderer) return;
  try {
    const O = V(), ax = V(0, 0, 1);
    const stage = new LienStage(g, { origin: O, ax, goj: V(0, 0, -10), suk: V(0, 0, 10) });
    stage.group.position.set(0, 0, 0);
    const sg = new Singularity(g), fa = new FireVolume(g, { mode: 0, scale: V(1, 1, 1) }), fb = new FireVolume(g, { mode: 1, scale: V(1, 1, 1) });
    const tmp = new THREE.Group(); tmp.add(sg.group, fa.mesh, fb.mesh); g.scene.add(tmp);
    stage.shardK = 0.01;
    g.renderer.compile(g.scene, g.camera);
    g.scene.remove(tmp); stage.dispose();
    sg.group.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    for (const f of [fa, fb]) { f.mesh.geometry.dispose(); f.mat.dispose(); }
  } catch (e) { console.warn('Liên Hợp prewarm skipped', e); }
}
