import * as THREE from 'three';
import { P, type ArtScene } from './director';
import { V, lerp, ease, easeIn, easeOut } from './kit';
import { JOINTS, qpose, type Pose } from '../rig';
import type { Player } from '../player';
import { Colossus } from '../vfx/colossus';
import {
  GOLD, VIOLET, VIOLET_HOT, bindTime, chakraFresnel, amaterasuMat, flameCards, chidoriMat, HelixTrail, taijiDiscMat, taijiSphereMat,
  dualShellMat, cloudMat, chasmMat, disposeTree,
} from '../vfx/comboShaders';

/**
 * LIÊN HỢP · PHONG LÔI SONG TINH  (Noruta × Saseke) — v2, rebuilt from zero.
 *   Hồi 1  Thiên Thủ Lực & Liên Hoàn Tốc Kích        0.0 –  3.6 s
 *   Hồi 2  Uy Linh Chi Thuật · Cửu Vĩ Khoác Giáp     3.6 –  8.0 s
 *   Hồi 3  Lục Đạo · Siêu Đại Ngọc Rasenshuriken × Mũi Tên Indra   8.0 – 14.0 s
 * All visuals are timeline-driven (pure functions of s.t), so scrubbing, hit-stop and slow-mo stay coherent.
 */
export const PHONGLO_DUR = 14.0;
export const comboStats = { running: false, t: 0, phase: '', owned: 0, cleaned: true, runs: 0 };

const cl = THREE.MathUtils.clamp;
const seg = (t: number, a: number, b: number) => cl((t - a) / (b - a), 0, 1);
const J = JOINTS as readonly string[];

// ------------------------------------------------------------------ DOM: extreme close-up split screen + impact burst
const lid = 'M8,130 Q200,-46 392,130 Q200,306 8,130Z';
const eyeNoruta = `<svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice"><defs>
<clipPath id="nl"><path d="${lid}"/></clipPath>
<radialGradient id="ns" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#f1e0c4"/><stop offset="1" stop-color="#8a4a30"/></radialGradient>
<radialGradient id="ni" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff7c2"/><stop offset=".3" stop-color="#ffd24a"/><stop offset=".75" stop-color="#f08a00"/><stop offset="1" stop-color="#8a3a00"/></radialGradient>
<linearGradient id="nsh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".78"/><stop offset=".38" stop-color="#000" stop-opacity="0"/><stop offset=".72" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".7"/></linearGradient></defs>
<g clip-path="url(#nl)"><rect width="400" height="260" fill="url(#ns)"/>
<g class="eye-spin" style="transform-origin:200px 130px"><circle cx="200" cy="130" r="96" fill="url(#ni)"/>
<circle cx="200" cy="130" r="86" fill="none" stroke="#fff6b8" stroke-opacity=".6" stroke-width="2"/><circle cx="200" cy="130" r="62" fill="none" stroke="#a24d00" stroke-opacity=".55" stroke-width="2"/>
${Array.from({ length: 24 }, (_, i) => `<line x1="200" y1="${130 - 40}" x2="200" y2="${130 - 92}" stroke="#c46a00" stroke-opacity=".5" stroke-width="2" transform="rotate(${i * 15} 200 130)"/>`).join('')}</g>
<path d="M200,52 L213,117 L278,130 L213,143 L200,208 L187,143 L122,130 L187,117Z" fill="#150600"/>
<path d="M200,52 L213,117 L278,130 L213,143 L200,208 L187,143 L122,130 L187,117Z" fill="none" stroke="#ffe27a" stroke-width="2"/>
<circle cx="200" cy="130" r="9" fill="#ffe9a0"/><ellipse cx="160" cy="92" rx="16" ry="9" fill="#fff" fill-opacity=".85"/>
<rect width="400" height="260" fill="url(#nsh)"/></g>
<path d="${lid}" fill="none" stroke="#2a0d00" stroke-width="9"/><path d="${lid}" fill="none" stroke="#ffd36a" stroke-width="3"/></svg>`;
const tomoe = Array.from({ length: 6 }, (_, i) => `<g transform="rotate(${i * 60} 200 130)"><circle cx="200" cy="62" r="9.5" fill="#12052a"/><path d="M200,52.5 q-24,-3 -30,17 q15,-13 30,-9z" fill="#12052a"/></g>`).join('');
const eyeSaseke = `<svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice"><defs>
<clipPath id="sl"><path d="${lid}"/></clipPath>
<radialGradient id="ss" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#f8f4ff"/><stop offset=".7" stop-color="#d9d0e8"/><stop offset="1" stop-color="#54406e"/></radialGradient>
<radialGradient id="si" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#f1e4ff"/><stop offset=".35" stop-color="#b78cff"/><stop offset=".8" stop-color="#6a36d8"/><stop offset="1" stop-color="#2a0f66"/></radialGradient>
<linearGradient id="ssh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".8"/><stop offset=".38" stop-color="#000" stop-opacity="0"/><stop offset=".72" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".72"/></linearGradient></defs>
<g clip-path="url(#sl)"><rect width="400" height="260" fill="url(#ss)"/>
<g class="eye-spin" style="transform-origin:200px 130px"><circle cx="200" cy="130" r="96" fill="url(#si)"/>
${[14, 28, 42, 56, 70, 84, 94].map(r => `<circle cx="200" cy="130" r="${r}" fill="none" stroke="#1b0842" stroke-opacity=".82" stroke-width="${r > 90 ? 3.5 : 2.4}"/>`).join('')}${tomoe}</g>
<circle cx="200" cy="130" r="11" fill="#0a0216"/><ellipse cx="162" cy="92" rx="16" ry="9" fill="#fff" fill-opacity=".8"/>
<rect width="400" height="260" fill="url(#ssh)"/></g>
<path d="${lid}" fill="none" stroke="#10031f" stroke-width="9"/><path d="${lid}" fill="none" stroke="#c9a6ff" stroke-width="3"/></svg>`;

function eyeCut(host: HTMLElement, ms: number) {
  const el = document.createElement('div');
  el.setAttribute('data-combo-overlay', 'eyes');
  el.style.cssText = 'position:absolute;inset:0;z-index:60;pointer-events:none;overflow:hidden;background:#000';
  const half = (clip: string, bg: string, svg: string, label: string, side: 'l' | 'r') =>
    `<div class="ec-half" data-side="${side}" style="position:absolute;inset:0;clip-path:${clip};background:${bg};display:flex;align-items:center;justify-content:${side === 'l' ? 'flex-start' : 'flex-end'}">
      <div class="ec-lines" style="position:absolute;inset:-20%;opacity:.5;background:repeating-linear-gradient(${side === 'l' ? 80 : 100}deg,transparent 0 22px,${side === 'l' ? '#ffb12e55' : '#9a5cff66'} 22px 24px)"></div>
      <div class="ec-eye" style="width:62%;transform-origin:${side === 'l' ? '70% 50%' : '30% 50%'};filter:drop-shadow(0 0 28px ${side === 'l' ? '#ffb12e' : '#9a5cff'})">${svg}</div>
      <div style="position:absolute;bottom:11%;${side}:6%;font:800 italic 30px 'Barlow Condensed',sans-serif;letter-spacing:6px;color:${side === 'l' ? '#ffd36a' : '#d9c2ff'};text-shadow:0 0 14px currentColor">${label}</div></div>`;
  el.innerHTML = half('polygon(0 0,54% 0,46% 100%,0 100%)', 'radial-gradient(ellipse at 62% 50%,#7a3a00 0,#1c0c00 55%,#050200 100%)', eyeNoruta, 'NORUTA · LỤC ĐẠO', 'l') +
    half('polygon(54% 0,100% 0,100% 100%,46% 100%)', 'radial-gradient(ellipse at 38% 50%,#4a1c9c 0,#12062c 55%,#04010a 100%)', eyeSaseke, 'SASEKE · RINNEGAN', 'r') +
    `<div class="ec-split" style="position:absolute;top:-5%;bottom:-5%;left:50%;width:6px;margin-left:-3px;transform:skewX(-8.5deg);background:linear-gradient(#fff,#fff);box-shadow:0 0 24px 6px #fff,0 0 70px 18px #c9a6ff"></div>
     <div style="position:absolute;left:0;right:0;top:0;height:9%;background:#000"></div><div style="position:absolute;left:0;right:0;bottom:0;height:9%;background:#000"></div>`;
  host.appendChild(el);
  const [l, r] = [...el.querySelectorAll<HTMLElement>('.ec-half')], eyes = [...el.querySelectorAll<HTMLElement>('.ec-eye')], split = el.querySelector<HTMLElement>('.ec-split')!;
  l.animate([{ transform: 'translateX(-105%)' }, { transform: 'translateX(0)' }], { duration: 130, easing: 'cubic-bezier(.1,.9,.2,1)', fill: 'both' });
  r.animate([{ transform: 'translateX(105%)' }, { transform: 'translateX(0)' }], { duration: 130, easing: 'cubic-bezier(.1,.9,.2,1)', fill: 'both' });
  split.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 0.55 }], { duration: ms, fill: 'both' });
  eyes.forEach(e => e.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1.3)' }], { duration: ms, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'both' }));
  el.querySelectorAll<SVGGElement>('.eye-spin').forEach((g, i) => g.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${i ? -80 : 60}deg)` }], { duration: ms, fill: 'both' }));
  el.querySelectorAll<HTMLElement>('.ec-lines').forEach((g, i) => g.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${i ? -90 : 90}px)` }], { duration: ms, fill: 'both' }));
  // exit is driven by the script timeline (game time), with a generous real-time safety net
  let gone = false;
  const exit = () => {
    if (gone) return; gone = true;
    l.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-105%)' }], { duration: 160, easing: 'cubic-bezier(.7,0,1,.6)', fill: 'both' });
    r.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(105%)' }], { duration: 160, easing: 'cubic-bezier(.7,0,1,.6)', fill: 'both' });
    split.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'both' });
    el.animate([{ background: '#000' }, { background: 'rgba(0,0,0,0)' }], { duration: 160, fill: 'both' });
    window.setTimeout(() => el.remove(), 200);
  };
  window.setTimeout(exit, ms * 60);
  (el as HTMLElement & { exit?: () => void }).exit = exit;
  return el;
}
/** hard black/white impact frame (0.25 s): ink burst on paper, independent of the post-process flag */
function impactBurst(host: HTMLElement, ms: number) {
  const el = document.createElement('div');
  el.setAttribute('data-combo-overlay', 'impact');
  el.style.cssText = `position:absolute;inset:0;z-index:70;pointer-events:none;background:#fff;`;
  el.innerHTML = `<div style="position:absolute;inset:-30%;background:repeating-conic-gradient(from 0deg at 50% 52%,#000 0 2.2deg,#fff 2.2deg 5.4deg,#000 5.4deg 6.2deg,#fff 6.2deg 11deg);-webkit-mask:radial-gradient(circle at 50% 52%,transparent 0,transparent 8%,#000 38%,#000 100%);mask:radial-gradient(circle at 50% 52%,transparent 0,transparent 8%,#000 38%,#000 100%)"></div>
  <div style="position:absolute;left:50%;top:52%;width:26vmin;height:26vmin;margin:-13vmin 0 0 -13vmin;border-radius:50%;background:#000;box-shadow:0 0 0 1.6vmin #fff,0 0 0 2.4vmin #000"></div>
  <div style="position:absolute;left:0;right:0;top:44%;height:4%;background:#000;transform:skewY(-4deg)"></div>`;
  host.appendChild(el);
  el.animate([{ transform: 'scale(1.18)', filter: 'contrast(1.4)' }, { transform: 'scale(1)', filter: 'contrast(1)' }], { duration: ms, easing: 'cubic-bezier(.1,.8,.2,1)', fill: 'both' });
  window.setTimeout(() => el.remove(), ms);
  return el;
}

// ------------------------------------------------------------------ clone helpers (Thiên Thủ — Noruta's cloaked shadow clones)
type CloneRig = Record<string, THREE.Object3D>;
function jointsOf(root: THREE.Object3D): CloneRig {
  const j: CloneRig = {}; root.traverse(o => { if (J.includes(o.name) && !j[o.name]) j[o.name] = o; }); return j;
}
function poseRig(j: CloneRig, pose: Pose, k = 1) {
  const q = qpose(pose);
  JOINTS.forEach((n, i) => j[n]?.quaternion.slerp(q.q[i], k));
  j.hips?.position.set(0, 1.03, 0).add(q.p);
}

interface Clone { obj: THREE.Object3D; j: CloneRig; ang: number; tk: number; pose: Pose; y: number; alive: boolean; puffed: boolean }
interface State {
  root: THREE.Group; cloneRoot: THREE.Group; owned: THREE.Object3D[]; clones: Clone[]; cloak: THREE.ShaderMaterial; giant: Colossus; eyeEl: HTMLElement[];
  blade: THREE.Group | null; kunai: THREE.Group; field: THREE.Mesh; fieldMat: THREE.ShaderMaterial; chasm: THREE.Mesh; chasmMat: THREE.ShaderMaterial;
  clouds: THREE.Mesh; cloudM: THREE.ShaderMaterial; helix: HelixTrail; column: HelixTrail; sphere: THREE.Mesh; sphereM: THREE.ShaderMaterial;
  shells: THREE.Mesh[]; shellM: THREE.ShaderMaterial[]; seal: THREE.Mesh; sealM: THREE.ShaderMaterial; bladeMats: THREE.Material[];
  giantPos: THREE.Vector3; yaw: number; tgt: THREE.Vector3; arrowOut: boolean; rasenOut: boolean; calibrated: boolean; kOld: THREE.Vector3; blown: boolean;
  launch0: THREE.Vector3; launch1: THREE.Vector3; n: Player; k: Player; light: boolean;
}

const VY: [number, number][] = [[1.15, 0], [1.3, 0.7], [1.45, 2.6], [1.65, 5], [1.85, 7.3], [2.05, 9], [2.4, 10.2], [2.95, 10.5]];
function vyAt(t: number) {
  if (t <= 1.15) return 0;
  if (t >= 2.95) return 10.5 * (1 - easeIn(seg(t, 2.95, 3.33)));
  for (let i = 1; i < VY.length; i++) if (t <= VY[i][0]) { const [t0, y0] = VY[i - 1], [t1, y1] = VY[i]; return lerp(y0, y1, ease((t - t0) / (t1 - t0))); }
  return 10.5;
}

export function phongloScript(s: ArtScene) {
  const g = s.g;
  const t = s.t;
  const O = s.origin, F = s.fwd, Rt = s.right;
  const at = (f: number, r: number, u = 0) => s.rel(f, r, u);
  const vc = () => s.vpos(1);
  const mid = () => { const st2 = s.vars.st as State; return st2.n.pos.clone().add(st2.k.pos).multiplyScalar(0.5).setY(1.4); };

  // ================================================================== SET-UP (t = 0)
  s.at(0, () => {
    const cast = [s.c, ...s.mates];
    const n = cast.find(p => p.char === 'naruto') ?? s.c, k = cast.find(p => p.char === 'sasuke') ?? s.c;
    bindTime(g.fx.timeU);
    const light = !g.post.cinematic;
    const root = new THREE.Group(); root.name = 'phonglo-v2'; g.scene.add(root);
    const owned: THREE.Object3D[] = [];
    const own = <T extends THREE.Object3D>(o: T) => { owned.push(o); root.add(o); return o; };
    const cloneRoot = new THREE.Group(); root.add(cloneRoot);
    const cloak = chakraFresnel(GOLD, 0xfff2b0, 0.95);
    const giant = new Colossus(light); giant.root.visible = false; root.add(giant.root);
    const yaw = Math.atan2(F.x, F.z);
    giant.root.rotation.y = yaw;
    // Amaterasu field on the victim
    const fieldMat = amaterasuMat(); fieldMat.uniforms.uGrow.value = 0;
    const field = own(new THREE.Mesh(flameCards({ n: light ? 14 : 30, disc: 4.4, h: [3.2, 7.4], w: [1.8, 3.0] }), fieldMat)); field.position.copy(O).setY(0.05); field.visible = false; field.renderOrder = 7; field.frustumCulled = false;
    // fissure
    const cm = chasmMat(); const pg = new THREE.PlaneGeometry(13, 96); pg.rotateX(-Math.PI / 2);
    const chasm = own(new THREE.Mesh(pg, cm)); chasm.position.copy(O).setY(0.16); chasm.rotation.y = yaw; chasm.visible = false; chasm.renderOrder = 4; chasm.frustumCulled = false;
    // cloud deck
    const cmat = cloudMat(); const cg = new THREE.CircleGeometry(150, 40); cg.rotateX(-Math.PI / 2);
    const clouds = own(new THREE.Mesh(cg, cmat)); clouds.position.set(O.x, 52, O.z); clouds.visible = false; clouds.renderOrder = 3; clouds.frustumCulled = false;
    // helix + column
    const helix = new HelixTrail({ segments: light ? 70 : 120, radial: light ? 4 : 6, tube: 0.9 }); own(helix.mesh); helix.mesh.visible = false;
    const column = new HelixTrail({ segments: light ? 60 : 110, radial: 5, tube: 3.2 }); own(column.mesh); column.mesh.visible = false;
    column.mat.uniforms.uTail.value = 1; column.mat.uniforms.uTurns.value = 16; column.mat.uniforms.uR0.value = 6; column.mat.uniforms.uR1.value = 6;
    // taiji fireball, shells, seal
    const sphereM = taijiSphereMat(); const sphere = own(new THREE.Mesh(new THREE.IcosahedronGeometry(1, light ? 2 : 3), sphereM)); sphere.visible = false; sphere.renderOrder = 8; sphere.frustumCulled = false;
    const shellM = [dualShellMat(), dualShellMat()]; const shells = shellM.map(m => { const me = own(new THREE.Mesh(new THREE.IcosahedronGeometry(1, light ? 2 : 3), m)); me.visible = false; me.renderOrder = 9; me.frustumCulled = false; return me; });
    shellM.forEach(m => { m.uniforms.uAxis.value.copy(Rt); m.uniforms.uCenter.value.copy(O); });
    const sealM = taijiDiscMat(); const sg = new THREE.PlaneGeometry(2, 2); sg.rotateX(-Math.PI / 2);
    const seal = own(new THREE.Mesh(sg, sealM)); seal.position.copy(O).setY(0.2); seal.visible = false; seal.renderOrder = 2; seal.frustumCulled = false;
    // Amenotejikara kunai
    const kunai = own(new THREE.Group()); kunai.visible = false;
    const km = new THREE.MeshBasicMaterial({ color: new THREE.Color(VIOLET_HOT).multiplyScalar(2.4) });
    const kb = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.9, 4), km); kb.rotation.x = Math.PI / 2; kunai.add(kb);
    const kr = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 4, 10), km); kr.position.z = -0.55; kunai.add(kr);
    const state: State = {
      root, cloneRoot, owned, clones: [], cloak, giant, eyeEl: [], blade: null, kunai, field, fieldMat, chasm, chasmMat: cm, clouds, cloudM: cmat, helix, column,
      sphere, sphereM, shells, shellM, seal, sealM, bladeMats: [], giantPos: O.clone().addScaledVector(F, -22), yaw, tgt: O.clone().setY(1.2),
      arrowOut: false, rasenOut: false, calibrated: false, kOld: V(), blown: false, launch0: V(), launch1: V(), n, k, light,
    };
    s.vars.st = state;
    comboStats.running = true; comboStats.cleaned = false; comboStats.runs++; comboStats.owned = owned.length + 1;
    // cleanup — runs on natural end, abort (KO / reset) and dispose
    s.onExit(() => {
      const x = s.vars.st as State | undefined; if (!x) return;
      x.eyeEl.forEach(e => e.remove());
      g.overlay?.querySelectorAll('[data-combo-overlay]').forEach(e => e.remove());
      if (x.blade) { x.blade.removeFromParent(); disposeTree(x.blade); x.blade = null; }
      x.bladeMats.forEach(m => m.dispose());
      x.cloneRoot.removeFromParent(); x.cloak.dispose();           // clones share geometry with the fighters: only the cloak material is ours
      x.giant.dispose();
      for (const o of x.owned) disposeTree(o);
      x.root.removeFromParent();
      for (const p of [x.n, x.k]) {
        p.setVisible(true); p.pos.y = Math.max(0, p.pos.y);
        const m = g.team?.allMembers().find(mm => mm.p === p);
        if (m && m.role === 'bench') p.setVisible(false);
      }
      g.post.barsTarget = 0; g.post.setGrade(0xffffff, 0);
      s.vars.st = undefined; comboStats.running = false; comboStats.cleaned = true; comboStats.owned = 0; comboStats.phase = '';
    });
  });
  const x = s.vars.st as State | undefined;
  if (!x) return;
  const { n, k, giant } = x;
  comboStats.t = t; comboStats.phase = t < 3.6 ? 'Hồi 1' : t < 8.0 ? 'Hồi 2' : 'Hồi 3';
  const dt = s.dt;
  const scene = g.scene;

  // ================================================================== HỒI 1 — script beats
  s.at(0, () => {
    const enter = (p: Player, to: THREE.Vector3) => { if (!p.root.visible) s.show(p, true, false); s.place(p, to, O); };
    enter(n, at(-24, -7)); enter(k, at(-24, 7));
    s.pose(s.v, P.hurt); s.pose(n, P.charge, true); s.pose(k, P.charge, true);
    g.post.barsTarget = 1; s.grade(0xffe0b0, 0.35); g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.5);
    if (!g.headless && g.overlay) x.eyeEl.push(eyeCut(g.overlay, 1250));
    s.sfx.riser(1.2, 90, 1400, 'sawtooth', 0.16); s.sfx.drum(4, 0.28, 70); s.sfx.bell(660, 1.2);
    s.cam({ pos: () => { const m = mid(); return m.addScaledVector(F, -9).setY(2.6); }, look: () => mid().addScaledVector(F, 10), fov: 60, blend: 0 });
    s.vfx.ribbon(() => n.pos.clone().setY(n.pos.y + 1.2), GOLD, 1.0, 1.5, { len: 18 });
    s.vfx.ribbon(() => k.pos.clone().setY(k.pos.y + 1.2), VIOLET, 1.0, 1.5, { len: 18 });
  });
  s.span(0, 1.15, u => {                                    // both lunge forward
    const e = easeIn(u) * 0.6 + ease(u) * 0.4;
    s.place(n, at(lerp(-24, -3.6, e), lerp(-7, -2.3, e)), O); s.place(k, at(lerp(-24, -4.4, e), lerp(7, 2.5, e)), O);
    s.pose(n, P.lean); s.pose(k, P.lean);
    if (Math.random() < 0.7) { s.afterimage(n, GOLD, 0.25); s.afterimage(k, VIOLET, 0.25); }
    if (Math.random() < 0.5) g.fx.dustPuff(n.pos, 2, 0xe8d0a0, 0.6);
  });
  s.at(1.1, () => x.eyeEl.forEach(e => (e as HTMLElement & { exit?: () => void }).exit?.()));
  s.at(1.15, () => {
    s.flash(0.9); s.shake(0.5); s.grade(0xffe8c0, 0.18); s.sfx.whoosh(0.4, 3400, 0.5); s.sfx.slash(1.2);
    g.fx.ring(n.pos, 3.4, GOLD, 0.4); g.fx.ring(k.pos, 3.4, VIOLET, 0.4);
    s.orbit(() => s.vpos(1.2), 8.2, 1.8, 0.4, 2.3, 54, 0.1);
    // four chakra-cloaked clones appear around the victim
    for (let i = 0; i < 4; i++) {
      const obj = n.root.clone(true); obj.traverse(o => { if (o.userData.noGhost) o.visible = false; const m = o as THREE.Mesh; if (m.isMesh) { m.material = x.cloak; m.castShadow = false; } });
      obj.visible = false; x.cloneRoot.add(obj);
      x.clones.push({ obj, j: jointsOf(obj), ang: [-2.3, 2.1, -0.9, 0.7][i], tk: [1.4, 1.62, 1.84, 2.04][i], pose: [P.kickR, P.kickHigh, P.slashSide, P.kickHigh][i], y: [0, 1.4, 4.2, 6.8][i], alive: false, puffed: false });
    }
  });
  const kicks: [number, number, 'sweep' | 'up' | 'spin' | 'axe' | 'smash'][] = [[1.22, 0, 'sweep'], [1.4, 0, 'up'], [1.62, 1, 'spin'], [1.84, 2, 'axe'], [2.04, 3, 'up'], [2.36, 0, 'smash']];
  for (const [kt, , kind] of kicks) s.at(kt, () => {
    const p = vc(); const big = kind === 'smash';
    s.hit(big ? 0.06 : 0.035, { sfx: big ? 'heavy' : 'light', power: big ? 1.2 : 0.7 }); s.stop(big ? 0.09 : 0.05); s.shake(big ? 0.7 : 0.35);
    s.vfx.crescent(p, Math.random() * 6.28, Math.random() * 6.28, big ? 4.6 : 3.2, 0xfff0b0, GOLD, 0.22, { pitch: (Math.random() - 0.5) * 1.2 });
    s.vfx.impact(p, GOLD, 0xffffff, big ? 1.2 : 0.7); s.sfx.hit(big ? 1.4 : 0.9); s.sfx.slash(1.3);
    g.fx.sparks?.(p, 10, 0xfff0b0, 9, 0.06);
    g.post.shockAt(p, 0.4, 1.4, 0.35);
  });
  // Noruta himself: sweep at 1.22, then leaps up to meet the victim for the finishing smash
  s.span(1.15, 2.7, () => {
    const vy = vyAt(t);
    if (t < 2.05) { s.place(n, at(-1.9, -0.8), s.v.pos); n.pos.y = 0; s.pose(n, t < 1.4 ? P.kickR : P.lean); }
    else if (t < 2.5) { const u = seg(t, 2.05, 2.36); n.pos.copy(at(lerp(-1.9, -1.5, u), -0.6)); n.pos.y = lerp(0, Math.max(0, vy - 0.4), easeOut(u)); s.face(n, s.v.pos); s.pose(n, t < 2.3 ? P.air : P.kickHigh); if (Math.random() < 0.6) s.afterimage(n, GOLD, 0.2); }
    else { n.pos.y = lerp(n.pos.y, 0, Math.min(1, 7 * dt)); s.pose(n, P.air); }
  });
  s.span(1.15, 3.4, () => {                                 // victim juggled by the clones
    s.v.pos.y = vyAt(t); s.pose(s.v, t < 2.95 ? (t % 0.3 < 0.15 ? P.airSpread : P.hurt) : P.dive);
  });
  s.span(1.15, 2.4, () => { s.place(k, at(-4.4, 2.5), s.v.pos); s.pose(k, P.point); });
  // clone choreography
  for (const c of x.clones) {
    const ts = 1.15, tk = c.tk;
    if (t >= ts && t < tk + 0.6) {
      const vy = vyAt(t), vp = s.v.pos, spawn = at(-1.5, 0).addScaledVector(Rt, Math.sin(c.ang) * 6).addScaledVector(F, Math.cos(c.ang) * 6);
      const strike = vp.clone().addScaledVector(Rt, Math.sin(c.ang) * 1.5).addScaledVector(F, Math.cos(c.ang) * 1.5);
      let pos = spawn, y = 0, shown = true, scl = 1;
      if (t < tk - 0.16) { pos = spawn; y = Math.max(0, vy * 0.0); poseRig(c.j, P.charge, 0.35); }
      else if (t < tk) { const u = ease(seg(t, tk - 0.16, tk)); pos = spawn.clone().lerp(strike, u); y = lerp(0, Math.max(0, vy - 0.5), u); poseRig(c.j, P.lean, 0.5); if (Math.random() < 0.6) g.fx.dustPuff(pos.clone().setY(0), 1, 0xe8d0a0, 0.5); }
      else if (t < tk + 0.34) { pos = strike; y = Math.max(0, vy - 0.5); poseRig(c.j, c.pose, 0.6); }
      else { pos = strike; y = Math.max(0, vy - 0.5); scl = 1 - easeIn(seg(t, tk + 0.34, tk + 0.55)); poseRig(c.j, c.pose, 0.3); if (t > tk + 0.5 && !c.puffed) { c.puffed = true; g.fx.smoke(pos.clone().setY(y + 1), 6, 0xfff0c0, 1.6, 0.6); g.fx.ring(pos.clone().setY(y), 1.8, GOLD, 0.3); } shown = scl > 0.02; }
      if (!c.alive && t >= tk - 0.3 && !c.puffed) { c.alive = true; g.fx.smoke(spawn.clone().setY(1), 7, 0xfff0c0, 1.6, 0.7); g.fx.ring(spawn, 2.2, GOLD, 0.35); s.sfx.whoosh(0.2, 2600, 0.25); }
      c.obj.visible = shown && c.alive; c.obj.position.set(pos.x, y, pos.z); c.obj.rotation.y = Math.atan2(vp.x - pos.x, vp.z - pos.z); c.obj.scale.setScalar(scl);
    } else if (t >= tk + 0.6) c.obj.visible = false;
  }
  // chakra cloak aura "breath": brighter on strikes
  x.cloak.uniforms.uOp.value = 0.75 + 0.25 * Math.sin(t * 40);

  // ---- Amenotejikara (Thiên Thủ Lực) -------------------------------------------------------------
  s.at(2.3, () => {
    s.pose(k, P.throwFwd); s.sfx.click(); s.sfx.zap(2); x.kOld.copy(k.pos);
    x.kunai.visible = true; s.vfx.glyph(s.vpos(0).addScaledVector(F, 2).setY(s.v.pos.y + 0.8), 2.2, VIOLET, 'hex', 0.5, { vertical: true, face: F });
    s.cam({ pos: () => at(-9, 3.2, s.v.pos.y + 1.2), look: () => s.vpos(1.1), fov: 44, blend: 0.14 });
    s.grade(0x9a70ff, 0.4);
  });
  s.span(2.3, 2.45, u => { x.kunai.position.copy(x.kOld).setY(1.4).lerp(at(2.3, 0, 0).setY(s.v.pos.y + 1.1), easeOut(u)); x.kunai.lookAt(x.kunai.position.clone().addScaledVector(F, 1)); x.kunai.rotateZ(t * 30); });
  s.at(2.5, () => {                                       // swap places — instant, directly behind the target
    const behind = at(2.3, 0, 0).setY(s.v.pos.y + 0.1);
    s.vfx.replica(k, VIOLET, 0.4, { opacity: 0.8 }); g.fx.ring(x.kOld.clone().setY(0.1), 3, VIOLET, 0.3);
    s.vfx.particles({ at: x.kOld.clone().setY(1.2), n: 120, spread: 'implode', radius: 2.4, life: 0.35, colors: [VIOLET_HOT, VIOLET], size: 0.12 });
    s.vfx.particles({ at: behind.clone().setY(behind.y + 1), n: 160, spread: 'sphere', speed: 9, life: 0.5, colors: [0xffffff, VIOLET], size: 0.12, drag: 3 });
    g.post.warpKey('amt', behind.clone().setY(behind.y + 1), 0, 3.2, 0.9, 0.35); g.post.shockAt(behind.clone().setY(behind.y + 1), 0.7, 1.6, 0.4); g.post.punch(0.7, 0.4, behind, g.camera);
    s.sfx.zap(5); s.sfx.whoosh(0.22, 6000, 0.5); s.flash(0.6);
    s.say('Amenotejikara.');
    // draw the lightning-and-black-flame blade
    const gr = k.m.rig.gripR; const bl = new THREE.Group(); bl.name = 'phonglo-blade'; x.blade = bl;
    const steel = new THREE.MeshBasicMaterial({ color: 0x1a1d30 }); const core = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xeee0ff).multiplyScalar(2.8) }); x.bladeMats.push(steel, core);
    const bb = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.03, 2.0), steel); bb.position.z = 1.05; bl.add(bb);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 2.0), core); edge.position.set(0, 0.02, 1.05); bl.add(edge);
    const sheet = new THREE.PlaneGeometry(2.1, 0.55); sheet.rotateY(Math.PI / 2); sheet.translate(0, 0, 1.1);
    const chi = chidoriMat(0xcdb8ff); chi.uniforms.uLen.value = 6; x.bladeMats.push(chi);
    const sm = new THREE.Mesh(sheet, chi); sm.frustumCulled = false; bl.add(sm);
    const ama = amaterasuMat(); x.bladeMats.push(ama);
    const fl = new THREE.Mesh(flameCards({ n: x.light ? 8 : 14, line: new THREE.Vector3(0, 0, 1.9), h: [0.35, 0.8], w: [0.3, 0.5] }), ama); fl.frustumCulled = false; fl.position.z = 0.2; fl.renderOrder = 7; bl.add(fl);
    gr.add(bl);
  });
  s.span(2.5, 3.36, () => {
    const vy = vyAt(t);
    if (t < 3.33) { s.place(k, at(2.4, 0.2), s.v.pos); k.pos.y = Math.max(0, vy + 0.1); s.face(k, s.v.pos.clone().setY(0)); }
    s.pose(k, t < 2.82 ? P.slashBack : P.slashDown);
    if (t > 2.5 && t < 2.85 && Math.random() < 0.7) { const tip = k.m.rig.gripR.getWorldPosition(V()); g.fx.bolt(tip, tip.clone().add(V((Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4)), 0xc9a6ff, 0.12, 0.6, 0.05, false); }
  });
  s.at(2.55, () => s.cam({ pos: () => at(-3.4, 5.5, s.v.pos.y + 1.4), look: () => s.vpos(1.2), fov: 34, blend: 0.06 }));
  s.at(2.85, () => {                                       // the diagonal Chidori + Amaterasu cut
    const p = vc(), yaw = Math.atan2(F.x, F.z);
    s.stop(0.12); s.flash(1); s.shake(0.8); s.hit(0.1, { sfx: 'heavy', power: 1.5 });
    s.vfx.crescent(p, yaw + 0.9, 0.7, 9, VIOLET_HOT, 0x050008, 0.5, { pitch: 0.4, width: 0.12 });
    s.vfx.crescent(p, yaw + 0.9, 0.7, 7.5, 0xffffff, VIOLET, 0.32, { pitch: 0.4, width: 0.05 });
    g.post.cutLine(p.clone().add(V(-5, 5, -3).applyAxisAngle(V(0, 1, 0), yaw)), p.clone().add(V(5, -5, 3).applyAxisAngle(V(0, 1, 0), yaw)), 0.55, 0.05);
    g.post.impactFrame(0.07, 0xc9a6ff); g.post.punch(1, 0.6, p, g.camera);
    for (let i = 0; i < 5; i++) g.fx.bolt(p, p.clone().add(V((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 7, (Math.random() - 0.5) * 9)), i % 2 ? 0xffffff : VIOLET, 0.3, 0.8, 0.09);
    s.vfx.particles({ at: p, n: 140, spread: 'sphere', speed: 14, life: 0.8, colors: [0xffffff, VIOLET], size: 0.16, drag: 2.5 });
    s.sfx.slash(0.7); s.sfx.zap(6); s.sfx.thunder(0.8); s.sfx.hit(1.8);
    s.cam({ pos: () => at(-7.5, 4.5, 3.4 + s.v.pos.y * 0.5), look: () => s.vpos(0.6), fov: 52, blend: 0.12 });
  });
  s.at(3.33, () => {                                       // slam into the ground, Amaterasu ignites
    const at0 = O.clone();
    s.flash(1); s.stop(0.1); s.shake(1); s.hit(0.07, { sfx: 'huge', power: 1.4 });
    s.vfx.crater(at0, 5.5, 0x0a0410); s.vfx.shock(at0.clone().setY(0.1), 14, VIOLET, 0.7, { ground: true }); s.vfx.shock(at0.clone().setY(1), 5, 0xffffff, 0.35);
    g.post.shockAt(at0.clone().setY(0.5), 0.8, 1.2, 0.6); s.sfx.boom(1.5); s.sfx.fire(1.4);
    x.field.visible = true; s.pose(s.v, P.down, true);
    g.fx.light(at0.clone().setY(2), VIOLET, 14, 1.2, 14);
    s.low(() => O, 9, Math.PI * 0.62, 50, 0.1);
    s.grade(0x6a40c0, 0.25);
  });
  s.span(3.33, 3.7, () => { s.v.pos.y = 0; });

  // ================================================================== HỒI 2 — Uy Linh Chi Thuật
  s.at(3.65, () => {
    s.sfx.rumble(2.2, 0.55); s.sfx.drum(6, 0.2, 60); s.grade(0xffd890, 0.28);
    s.cam({ pos: () => { const u = ease(seg(s.t, 3.65, 4.9)); return at(lerp(3, 25, u), lerp(-1, 0.5, u), lerp(0.7, 2.6, u)); }, look: () => at(-13, 0, lerp(3, 12, ease(seg(s.t, 3.65, 5.2)))), fov: 66, blend: 0.1 });
    s.vfx.glyph(x.giantPos.clone().setY(0.1), 21, GOLD, 'flame', 4.4, { spin: 0.2 }); s.vfx.glyph(x.giantPos.clone().setY(0.12), 14, VIOLET, 'void', 4.4, { spin: -0.3 });
    for (const p of [n, k]) { s.show(p, true, true); }
    x.field.visible = true;
  });
  s.every(3.65, 5.8, 0.09, i => { s.shake(0.26 + (i % 3) * 0.04); if (i % 3 === 0) { g.world.deform(O.x + (Math.random() - 0.5) * 20, O.z + (Math.random() - 0.5) * 20, 5, 0.3, 1.2, 'ring'); g.fx.debris(x.giantPos.clone().add(V((Math.random() - 0.5) * 18, 0.2, (Math.random() - 0.5) * 18)), 5, 0x6b5a48); } });
  s.span(3.4, 4.4, u => {                                   // Noruta & Saseke walk side by side and face the colossus-to-be
    const e = ease(u);
    const pn = at(lerp(-1.6, -9.5, e), lerp(-0.8, -3.4, e)), pk = at(lerp(2.4, -9.5, e), lerp(0.2, 3.4, e));
    s.place(n, pn.setY(0)); s.place(k, pk.setY(0)); n.pos.y = k.pos.y = lerp(n.pos.y, 0, 0.3); s.face(n, O.clone().addScaledVector(F, -40)); s.face(k, O.clone().addScaledVector(F, -40));
    s.pose(n, P.stand); s.pose(k, P.stand);
  });
  s.span(4.4, 5.7, () => {                                  // hand seals, alternating fast
    const seal = [P.cross, P.castOne, P.cast, P.guard][Math.floor(t * 9) % 4], seal2 = [P.castOne, P.cross, P.guard, P.cast][Math.floor(t * 9) % 4];
    s.pose(n, seal); s.pose(k, seal2);
  });
  s.at(4.0, () => {                                         // Kurama rises
    giant.root.visible = true; giant.root.position.copy(x.giantPos); giant.setPose('idle', 8);
    s.vfx.pillar(x.giantPos.clone(), 7, 70, GOLD, 0xff6a00, 1.6, 'light'); s.vfx.shock(x.giantPos.clone().setY(0.1), 34, GOLD, 1.2, { ground: true });
    s.vfx.particles({ at: x.giantPos.clone().setY(0.5), n: 500, spread: 'up', speed: 26, life: 1.8, colors: [0xfff0b0, GOLD], size: 0.3, gravity: 8 });
    g.post.shockAt(x.giantPos.clone().setY(2), 0.9, 1, 0.9); s.sfx.roar(1.6); s.sfx.boom(2.4); g.fx.light(x.giantPos.clone().setY(8), GOLD, 22, 2.4, 40);
  });
  s.span(4.0, 5.0, u => { giant.setReveal(easeOut(u)); });
  s.at(4.85, () => {
    s.flash(0.6); s.shake(1); g.post.punch(1, 0.5, giant.headWorld(), g.camera); s.sfx.roar(2.4); s.sfx.gong(70);
    s.vfx.shock(giant.headWorld(), 16, GOLD, 0.9); g.post.shockAt(giant.headWorld(), 1.0, 1, 0.9);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.fx.bolt(giant.headWorld(), giant.headWorld().add(V(Math.cos(a) * 30, (Math.random() - 0.3) * 10, Math.sin(a) * 30)), GOLD, 0.35, 1.2, 0.12); }
  });
  s.at(5.0, () => {                                         // Susanoo plates assemble around Kurama
    s.sfx.chord([0, 3, 7, 12], 98, 2.5, 'sawtooth', 0.07); s.sfx.riser(1.1, 120, 1800, 'sawtooth', 0.14); s.sfx.zap(8);
    s.vfx.particles({ at: giant.chestWorld(), n: 360, spread: 'implode', radius: 20, life: 1.0, colors: [VIOLET_HOT, VIOLET], size: 0.26 });
    s.cam({ pos: () => { const c = giant.root.position, a = Math.atan2(F.x, F.z) + (s.t - 5.0) * 2.08; return V(c.x + Math.sin(a) * 31, 11 + Math.sin((s.t - 5) * 2) * 3, c.z + Math.cos(a) * 31); }, look: () => giant.root.position.clone().setY(13.5), fov: 72, blend: 0.18 });
    g.post.setGrade(VIOLET, 0.3);
  });
  s.every(5.0, 6.1, 0.06, () => { const c = giant.root.position, to = V(c.x + (Math.random() - 0.5) * 16, 2 + Math.random() * 24, c.z + (Math.random() - 0.5) * 10); g.fx.bolt(k.pos.clone().setY(2), to, VIOLET, 0.2, 0.8, 0.12); });
  s.span(5.0, 6.15, u => { giant.setAssemble(ease(u)); giant.blend('roar', 'idle', ease(seg(t, 5.3, 6.0))); if (u < 0.05) giant.blend('roar', 'roar', 1); giant.setPulse(1 - u); });
  s.at(5.55, () => {                                        // Noruta & Saseke fuse into the chest — gold + violet motes
    s.sfx.shimmer(1, 2400); s.sfx.bell(880, 1.5);
    for (const [p, col] of [[n, GOLD], [k, VIOLET]] as [Player, number][]) { s.vfx.ribbon(() => p.pos.clone().setY(p.pos.y + 1), col, 1.1, 0.7, { len: 14 }); }
  });
  s.span(5.5, 6.05, u => {
    const c = giant.chestWorld(); const e = easeIn(u);
    for (const [p, side] of [[n, -1], [k, 1]] as [Player, number][]) { p.pos.x = lerp(p.pos.x, c.x + Rt.x * side * 1.2, e * 0.6 + 0.05); p.pos.z = lerp(p.pos.z, c.z + Rt.z * side * 1.2, e * 0.6 + 0.05); p.pos.y = lerp(p.pos.y, c.y, e * 0.5 + 0.05); s.pose(p, P.float); }
  });
  s.at(6.05, () => {
    for (const p of [n, k]) { s.vfx.shock(p.pos.clone().setY(p.pos.y + 1), 4, p === n ? GOLD : VIOLET, 0.4); p.setVisible(false); }
    s.flash(0.6); s.sfx.boom(1.2); g.post.shockAt(giant.chestWorld(), 0.8, 1.4, 0.5);
    giant.sword.visible = true;
  });
  // sword raised → hurled down; tip is calibrated onto the victim before the swing
  s.span(6.1, 6.75, u => giant.blend('idle', 'swordUp', easeOut(u)));
  s.at(6.2, () => {
    giant.blend('swordDown', 'swordDown', 1); giant.root.position.copy(x.giantPos); giant.root.rotation.y = x.yaw; giant.update(0);
    const tip = giant.swordTipWorld(); const dx = O.x - tip.x, dz = O.z - tip.z; x.giantPos.x += dx; x.giantPos.z += dz;
    giant.root.position.copy(x.giantPos); giant.update(0);
    giant.blend('idle', 'swordUp', 1);
    s.sfx.riser(0.7, 80, 900, 'sawtooth', 0.14); s.sfx.zap(4);
    s.cam({ pos: () => V(O.x + Rt.x * 27 - F.x * 4, 15, O.z + Rt.z * 27 - F.z * 4), look: () => giant.swordTipWorld().lerp(O, 0.5).setY(12), fov: 70, blend: 0.12 });
  });
  s.every(6.2, 6.75, 0.05, () => { const tip = giant.swordTipWorld(); g.fx.bolt(tip, tip.clone().add(V((Math.random() - 0.5) * 12, (Math.random() - 0.2) * 12, (Math.random() - 0.5) * 12)), Math.random() < 0.5 ? VIOLET_HOT : GOLD, 0.15, 0.7, 0.1, false); });
  s.span(6.75, 7.05, u => giant.blend('swordUp', 'swordDown', easeIn(u)));
  s.at(6.75, () => { s.sfx.whoosh(0.4, 900, 0.7); s.cam({ pos: () => at(-3, 12, 3.2), look: () => at(0, 0, 3), fov: 58, blend: 0.1 }); });
  s.at(7.05, () => {                                        // the earth is split: fissure + prison
    const tip = giant.swordTipWorld().setY(0.1);
    s.stop(0.14); s.flash(1); s.shake(1.2); s.sfx.boom(2.6); s.sfx.crack(); s.sfx.rumble(2, 0.6); s.hit(0.12, { sfx: 'huge', power: 1.6 });
    x.chasm.visible = true; g.world.deform(O.x, O.z, 7, 2.4, 5, 'dent'); g.world.deform(O.x, O.z, 22, 0.6, 3, 'ring'); g.world.blast(O.clone().setY(1), 22, 18);
    s.vfx.crater(O, 9, 0x050208); s.vfx.shock(tip.clone().setY(0.1), 26, GOLD, 0.8, { ground: true }); s.vfx.shock(tip.clone().setY(0.2), 20, VIOLET, 1.0, { ground: true, delay: 0.1 });
    g.post.shockAt(tip.clone().setY(0.5), 1, 1.1, 0.8); g.post.punch(1, 0.6, tip, g.camera);
    g.fx.debris(O.clone().setY(0.3), 24, 0x4a3a30);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, p = O.clone().add(V(Math.cos(a) * 4.6, 0, Math.sin(a) * 4.6)); s.vfx.pillar(p, 0.55, 14, i % 2 ? VIOLET : GOLD, 0x000000, 3.4, i % 2 ? 'void' : 'light', i * 0.03); }
    s.pose(s.v, P.bound); g.fx.light(O.clone().setY(2), 0xffffff, 18, 0.5, 30);
    s.cam({ pos: () => V(O.x + Rt.x * 24 + F.x * 6, 12, O.z + Rt.z * 24 + F.z * 6), look: () => O.clone().setY(3), fov: 62, blend: 0.1 });
  });
  s.span(7.05, 7.6, u => { x.chasmMat.uniforms.uOpen.value = easeOut(u); s.v.pos.y = -1.2 * easeOut(seg(t, 7.1, 7.5)); });
  s.span(7.6, 8.1, () => { s.v.pos.y = -1.2; });
  s.at(7.55, () => s.cam({ pos: () => at(-34, -5, 14), look: () => giant.root.position.clone().lerp(O, 0.5).setY(11), fov: 66, blend: 0.4 }));
  s.span(7.1, 8.0, u => giant.blend('swordDown', 'idle', ease(seg(u, 0.4, 1))));

  // ================================================================== HỒI 3 — Lục Đạo
  s.at(8.05, () => {
    s.grade(0xffc080, 0.3); s.sfx.riser(0.9, 60, 600, 'sine', 0.18); s.sfx.drum(3, 0.25, 55);
    x.clouds.visible = true; x.cloudM.uniforms.uHole.value.set(giant.root.position.x, 0, giant.root.position.z, 26);
    s.cam({ pos: () => at(-10, 10, 1.2), look: () => giant.root.position.clone().setY(13 + giant.root.position.y * 0.85), fov: 74, blend: 0.2 });
  });
  s.span(8.05, 8.4, u => giant.blend('idle', 'crouch', easeOut(u)));
  s.span(8.4, 9.3, u => { giant.root.position.y = 64 * easeOut(u); giant.blend('crouch', 'leap', easeOut(seg(u, 0, 0.35))); });
  s.at(8.4, () => {
    s.flash(0.8); s.shake(1.4); s.sfx.boom(2.4); s.sfx.whoosh(0.9, 700, 0.7); g.post.shockAt(giant.root.position.clone().setY(2), 1, 1.4, 0.7);
    s.vfx.shock(giant.root.position.clone().setY(0.1), 38, 0xffffff, 0.7, { ground: true }); g.world.deform(giant.root.position.x, giant.root.position.z, 12, 2.5, 4, 'dent');
    s.vfx.particles({ at: giant.root.position.clone().setY(1), n: 600, spread: 'disc', speed: 36, life: 1.4, colors: [0xfff0b0, GOLD], size: 0.34, gravity: 6 });
    s.vfx.particles({ at: giant.root.position.clone().setY(1), n: 380, spread: 'up', speed: 40, life: 1.8, colors: [VIOLET_HOT, VIOLET], size: 0.3, gravity: 4 });
    x.field.visible = false;
  });
  s.span(8.4, 9.3, () => {
    x.cloudM.uniforms.uA.value = easeOut(seg(t, 8.5, 9.0)) * 0.95; x.cloudM.uniforms.uHole.value.set(giant.root.position.x, 0, giant.root.position.z, 26);
    g.fx.light(giant.root.position.clone().add(V(0, 8, 0)), GOLD, 8, 0.1, 40);
  });
  s.span(8.2, 9.3, () => { const gy = giant.root.position.y; s.cam({ pos: () => at(-12, 12, 1.4 + gy * 0.55), look: () => giant.root.position.clone().setY(giant.root.position.y + 12), fov: 74, blend: 0.18 }); });
  s.span(9.3, 10.4, u => giant.blend('leap', 'aim', ease(u)));
  s.at(9.3, () => {
    giant.rasen.visible = true; giant.bow.visible = true; giant.arrow.visible = true; giant.rasenOn = true;
    s.sfx.chord([0, 7, 12, 19], 110, 2.2, 'sawtooth', 0.07); s.sfx.riser(1.1, 150, 2200, 'sawtooth', 0.14);
    s.cam({ pos: () => { const c = giant.chestWorld(); return V(c.x + Rt.x * 46 - F.x * 6, c.y + 4, c.z + Rt.z * 46 - F.z * 6); }, look: () => giant.chestWorld().add(V(0, 1, 0)).addScaledVector(F, 6), fov: 62, blend: 0.06 });
  });
  s.span(9.3, 10.35, u => {
    const e = easeOut(u); giant.rasen.scale.setScalar(Math.max(0.001, e)); giant.draw = easeIn(seg(u, 0.25, 1)); giant.setSheetFade(0.3 + e * 0.7); giant.setAmaGrow(e);
    const rp = giant.rasenWorld();
    if (Math.random() < 0.9) g.fx.bolt(rp.clone().add(V((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12)), rp, GOLD, 0.12, 0.5, 0.1, false);
    const nw = giant.nockWorld(); if (Math.random() < 0.9) g.fx.bolt(nw.clone().add(V((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16)), nw, VIOLET_HOT, 0.12, 0.5, 0.09, false);
  });
  s.at(9.55, () => { const rp = giant.rasenWorld(); s.vfx.particles({ at: rp, n: 420, spread: 'implode', radius: 13, life: 0.8, colors: [0xfff0b0, GOLD], size: 0.28, swirl: 4 }); });
  s.at(9.95, () => {
    s.cam({ pos: () => { const rp = giant.rasenWorld(), nw = giant.nockWorld(), m = rp.clone().lerp(nw, 0.5); return m.addScaledVector(F, -26).addScaledVector(Rt, -8).add(V(0, 5, 0)); }, look: () => giant.rasenWorld().lerp(giant.nockWorld(), 0.5), fov: 52, blend: 0.1 });
    s.sfx.riser(0.5, 400, 3000, 'square', 0.1); g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.7);
  });
  // ------------------------------------------------------------ release: double helix flight
  const T_FIRE = 10.4, T_HIT = 11.25;
  s.at(T_FIRE, () => {
    giant.blend('aim', 'throw', 1); giant.update(0);
    x.launch0.copy(giant.rasenWorld()); x.launch1.copy(giant.nockWorld());
    const a = x.launch0.clone().add(x.launch1).multiplyScalar(0.5), b = x.tgt;
    x.helix.setPath(a, a.clone().lerp(b, 0.5).add(Rt.clone().multiplyScalar(5)).add(V(0, 6, 0)), b);
    const sepLen = x.launch0.distanceTo(x.launch1) * 0.5;
    x.helix.mat.uniforms.uR0.value = Math.max(6, sepLen); x.helix.mat.uniforms.uR1.value = 2.2;
    x.helix.mesh.visible = true; giant.draw = 0; giant.detachArrow(scene); scene.attach(giant.rasen); x.arrowOut = x.rasenOut = true; giant.arrowOnBow = false;
    s.flash(0.8); s.shake(1.1); s.sfx.beam(1, 140); s.sfx.thunder(1.2); s.sfx.whoosh(0.8, 2400, 0.8); s.sfx.zap(8);
    g.post.shockAt(a, 1, 1.6, 0.6); g.post.punch(1, 0.8, a, g.camera);
    s.vfx.shock(a, 20, 0xffffff, 0.45);
  });
  s.span(T_FIRE, T_HIT, u => {
    const e = ease(u) * 0.35 + u * 0.65, h = x.helix, U = h.mat.uniforms;
    U.uHead.value = e; U.uPhase.value = (t - T_FIRE) * 11; U.uTail.value = lerp(0.3, 0.6, e);
    const pr = h.at(e, 0), pa = h.at(e, 1), pa2 = h.at(Math.min(1, e + 0.02), 1);
    giant.rasen.position.copy(pr); giant.arrow.position.copy(pa); giant.arrow.quaternion.setFromUnitVectors(V(0, -1, 0), pa2.sub(pa).normalize());
    if (Math.random() < 0.9) g.fx.bolt(pa, pa.clone().add(V((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7)), VIOLET_HOT, 0.12, 0.5, 0.1, false);
    if (Math.random() < 0.7) g.fx.bolt(pr, pr.clone().add(V((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6)), GOLD, 0.12, 0.5, 0.1, false);
    g.fx.light(pr, GOLD, 6, 0.1, 30); g.fx.light(pa, VIOLET, 6, 0.1, 30);
  });
  s.at(T_FIRE + 0.04, () => s.cam({
    pos: () => { const hh = x.helix, e = hh.mat.uniforms.uHead.value as number, c = hh.at(Math.max(0, e - 0.04), 0).lerp(hh.at(Math.max(0, e - 0.04), 1), 0.5); const d = x.tgt.clone().sub(c).normalize(); return c.addScaledVector(d, -16).add(V(0, 5, 0)).addScaledVector(Rt, 5); },
    look: () => { const hh = x.helix, e = hh.mat.uniforms.uHead.value as number; return hh.at(e, 0).lerp(hh.at(e, 1), 0.5).lerp(x.tgt, 0.2); }, fov: 66, blend: 0.05,
  }));
  s.at(T_FIRE + 0.45, () => s.cam({ pos: () => at(-10, 4, 1.4), look: () => { const hh = x.helix, e = hh.mat.uniforms.uHead.value as number; return hh.at(e, 0).lerp(hh.at(e, 1), 0.5).lerp(x.tgt, 0.1); }, fov: 58, blend: 0.05 }));

  // ------------------------------------------------------------ IMPACT FRAME + the Yin-Yang world-ender
  s.at(T_HIT, () => {
    s.stop(0.25); g.post.impactFrame(0.25, 0xffffff); if (!g.headless && g.overlay) impactBurst(g.overlay, 250);
    s.sfx.crack(); s.sfx.boom(3); s.sfx.thunder(1.6); s.flash(1);
    x.helix.mesh.visible = false; giant.rasen.visible = false; giant.arrow.visible = false;
    s.hit(0.1, { sfx: 'huge', power: 2 });
    g.fx.light(x.tgt, 0xffffff, 30, 1.2, 80);
  });
  s.at(T_HIT + 0.06, () => {
    s.cam({ pos: () => at(-50, 6, 18 + seg(s.t, T_HIT, T_HIT + 3) * 30), look: () => V(O.x, 18 + seg(s.t, T_HIT, T_HIT + 2.8) * 80, O.z), fov: 76, blend: 0.1 });
    x.sphere.visible = true; x.shells.forEach(m => { m.visible = true; }); x.seal.visible = true; x.column.mesh.visible = true;
    s.vfx.shock(O.clone().setY(0.1), 56, 0xffffff, 0.8, { ground: true }); s.vfx.shock(O.clone().setY(0.1), 80, GOLD, 1.2, { ground: true, delay: 0.1 }); s.vfx.shock(O.clone().setY(0.2), 70, VIOLET, 1.4, { ground: true, delay: 0.2 });
    g.post.shockAt(O.clone().setY(1), 1, 1.6, 1.2); g.post.punch(1, 1, O, g.camera);
    g.world.deform(O.x, O.z, 16, 3, 6, 'dent'); g.world.deform(O.x, O.z, 44, 0.8, 4, 'ring'); g.world.blast(O.clone().setY(1), 50, 40); g.world.swirl?.(O, 30, 30, 1.2);
    s.vfx.particles({ at: O.clone().setY(1), n: 900, spread: 'sphere', speed: 60, life: 2.2, colors: [0xfff0b0, GOLD], size: 0.4, gravity: -2, drag: 0.8 });
    s.vfx.particles({ at: O.clone().setY(1), n: 900, spread: 'sphere', speed: 60, life: 2.2, colors: [VIOLET_HOT, VIOLET], size: 0.4, gravity: -2, drag: 0.8 });
    s.vfx.particles({ at: O.clone().setY(1), n: 500, spread: 'up', speed: 80, life: 2.4, colors: [0xffffff, VIOLET], size: 0.36, drag: 0.5 });
    s.sfx.rumble(3, 0.7); s.sfx.roar(2); s.grade(0xfff4e0, 0.5);
    g.fx.light(O.clone().setY(8), 0xffffff, 40, 2.5, 120);
  });
  s.at(T_HIT + 0.1, () => s.finish({ kb: 16, up: 20 }));
  s.every(T_HIT + 0.1, T_HIT + 2.6, 0.11, i => { s.shake(0.85 - i * 0.025); const a = Math.random() * 6.28, r = 10 + Math.random() * 40; g.fx.bolt(O.clone().add(V(Math.cos(a) * r, 0.3, Math.sin(a) * r)), O.clone().add(V(Math.cos(a) * r * 0.6, 20 + Math.random() * 30, Math.sin(a) * r * 0.6)), i % 2 ? GOLD : VIOLET, 0.35, 1.4, 0.2); });
  s.at(T_HIT + 2.2, () => { s.sfx.shimmer(2, 1500); s.sfx.bell(440, 3); });
  s.at(12.75, () => { for (const p of [n, k]) { s.place(p, at(-9, p === n ? -3.5 : 3.5, 0), O); p.pos.y = 0; s.pose(p, P.stand, true); s.show(p, true, true); } s.say('Hai ta — một.'); });
  s.span(12.5, 13.6, u => { giant.setReveal(1 - easeIn(u)); giant.setDissolve(easeIn(u) * 0.85); });

  // ================================================================== per-frame state (time-driven)
  giant.root.position.set(x.giantPos.x, giant.root.position.y, x.giantPos.z);
  if (giant.root.visible) {
    if (t < 8.4 || t > 9.3) { /* y driven in span */ }
    if (t < 8.4) giant.root.position.y = 0;
    else if (t >= 9.3) giant.root.position.y = 64;
    giant.update(dt);
    if (t > 8.2 && t < 12.6) giant.root.position.y += Math.sin(t * 1.8) * 0.25;
  }
  // Amaterasu field growth & fade
  if (x.field.visible) {
    x.fieldMat.uniforms.uGrow.value = easeOut(seg(t, 3.33, 4.1));
    x.fieldMat.uniforms.uFade.value = t < 7.0 ? 1 : lerp(1, 0.55, seg(t, 7.0, 7.6)) * (1 - seg(t, 8.4, 8.6));
    if (t > 3.4 && Math.random() < 0.5) s.vfx.particles({ at: O.clone().add(V((Math.random() - 0.5) * 6, 0.3, (Math.random() - 0.5) * 6)), n: 6, spread: 'up', speed: 5, life: 0.9, colors: [VIOLET, 0x2a0a50], size: 0.2, gravity: -3 });
  }
  if (x.chasm.visible) x.chasmMat.uniforms.uFade.value = 1 - seg(t, 12.4, 13.4);
  if (x.clouds.visible && t > 11.2) x.cloudM.uniforms.uA.value = 0.95 * (1 - seg(t, 11.4, 12.4));
  // explosion body
  if (x.sphere.visible) {
    const u = t - T_HIT, r = u < 0 ? 0.01 : lerp(3, 22, easeOut(seg(u, 0, 0.7))) + seg(u, 0.7, 2.4) * 8, fade = 1 - easeIn(seg(u, 1.6, 2.7));
    x.sphere.position.set(O.x, 1.5 + r * 0.55 + seg(u, 0, 2.6) * 18, O.z); x.sphere.scale.setScalar(Math.max(0.01, r)); x.sphereM.uniforms.uA.value = fade;
    x.shells.forEach((m, i) => { const sr = (i ? 130 : 84) * easeOut(seg(u, 0, i ? 1.7 : 1.25)); m.position.set(O.x, 2, O.z); m.scale.setScalar(Math.max(0.01, sr)); x.shellM[i].uniforms.uA.value = (1 - seg(u, 0.5, i ? 1.9 : 1.4)) * 0.9; x.shellM[i].uniforms.uT.value = g.fx.timeU.value; });
    const cu = x.column, cp = O.clone();
    cu.setPath(cp.clone().setY(0), cp.clone().setY(150), cp.clone().setY(340));
    cu.mat.uniforms.uHead.value = easeOut(seg(u, 0.05, 0.9)); cu.mat.uniforms.uPhase.value = u * 6; cu.mat.uniforms.uFade.value = 1 - seg(u, 1.9, 2.8);
    x.sealM.uniforms.uRot.value = u * 2.2; x.sealM.uniforms.uA.value = 1 - seg(u, 1.4, 2.6); x.seal.scale.setScalar(Math.max(0.01, 40 * easeOut(seg(u, 0, 0.8))));
  }
  comboStats.owned = x.owned.length + 1;
}
