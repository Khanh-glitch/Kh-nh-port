import * as THREE from 'three';
import type { ArtScene } from './director';
import type { Lubao } from '../lubao';
import { RedHare, bladeTrail, skyHalberd, luboRScriptLegacy } from './luboRFx';
import { HuLaoRealm, smooth, RING_R, CHASM_HALF } from './luboRealm';
import { LB_RIDE, LB_REAR, LBST } from '../lubaoMoves';
import { merge, torso, POSE_HURT } from '../poses';
import { P_EMBER, rnd } from '../fx';
import { audio } from '../audio';

/**
 * XÍCH THỐ THIÊN LÝ — "HỔ LAO QUAN" cut (3 acts, Full-Arena scale).
 *
 * Damage budget is unchanged (8 × 6 % + finisher, 110 dmg, rush trigger). The presentation is now 13.8 s and runs on a
 * TIME-WARP: the script below is authored on the original 6.4 s axis ("old time" `o`), and W(T) maps real scene time onto it,
 * so every beat is held, slowed or snapped exactly where the eye needs it (slow stomp, slow horse reveal, readable lap, the
 * freeze before the cut) instead of rushing past. Only the presentation changed:
 *   ACT I   0.00–2.00  plant · black-thunder wave rewrites sky/floor/rim · Xích Thố out of a fire gate · lap of the whole arena,
 *                      victim hooked on the crescent, a lava trench ploughed behind the hooves · hurled to the blood moon
 *   ACT II  2.00–3.30  Lubo kicks off the horse's back, the Spirit Titan rises, rocks lift, thunder rains, the slash chain flies out
 *                      and really cuts the rim pillars/towers, closing a 3D cage of slashes
 *   ACT III 3.30–6.40  sky and thunder funnel into the halberd, 0.2 s freeze + impact frame, one cut: the sky and the ground split,
 *                      abyss, planted halberd + Xích Thố, then the realm dissolves and everything is handed back
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const TAU = Math.PI * 2;

const RIDE_THRUST = merge(LB_RIDE, torso(0.25, 0.45), { armR: [-1.52, 0.1, -0.15], elbowR: [-0.05, 0, 0], armL: [-1.4, -0.4, 0.2], elbowL: [-0.2, 0, 0] });
const RIDE_SWEEP = merge(LB_RIDE, torso(-0.85, 0.3), { armR: [-0.35, 0.15, -1.5], elbowR: [-0.15, 0, 0], armL: [-0.7, -0.4, 0.8], elbowL: [-0.4, 0, 0] });
const RIDE_HOOK = merge(LB_RIDE, torso(0.5, 0.6), { armR: [-1.0, 0.5, -0.6], elbowR: [-0.5, 0, 0], armL: [-1.2, -0.3, 0.3], elbowL: [-0.3, 0, 0] });
const OVERHEAD = merge(LB_REAR, { armR: [-2.9, 0.2, -0.3], armL: [-2.9, -0.2, 0.3] });
const PLANT = merge(torso(-0.3, 0.7), LBST[3], { armR: [-0.9, 0.2, -0.2], armL: [-1.0, -0.3, 0.25], P: [0, -0.34, 0] });
const AIR_A = merge(torso(-0.9, 0.35), LB_RIDE, { armR: [-2.2, 0.6, -0.9], elbowR: [-0.2, 0, 0], armL: [-1.6, -0.3, 0.6] });
const AIR_B = merge(torso(0.9, 0.35), LB_RIDE, { armR: [-0.4, -0.6, -1.7], elbowR: [-0.2, 0, 0], armL: [-1.2, 0.2, 0.9] });
const DIVE = merge(torso(-0.5, 0.7), LBST[3], { armR: [-1.35, 0.25, -0.3], armL: [-1.2, -0.35, 0.25], P: [0, -0.15, 0] });
const SLAM = merge(torso(-0.35, 0.55), LBST[3], { armR: [-0.95, 0.2, -0.3], elbowR: [-0.1, 0, 0], armL: [-1.1, -0.3, 0.25], P: [0, -0.32, 0] });
const FOOT = merge(torso(-0.12, 0.2), LBST[3], { thighR: [-1.2, 0, -0.1], kneeR: [1.55, 0, 0], armR: [-0.8, 0.15, -0.25], armL: [-0.9, -0.3, 0.3], P: [0, -0.15, 0] });


// ====================================================================== time warp: scene time T (13.8 s) → authored time o (6.4 s)
const DUR = 13.8;
const NODES: [number, number][] = [[0, 0], [1.4, 0.10], [2.0, 0.30], [2.9, 0.55], [3.5, 0.80], [3.9, 1.05], [6.2, 2.0], [6.9, 2.4], [9.1, 3.3], [10.3, 3.62], [10.9, 3.85], [11.9, 4.35], [12.8, 5.4], [13.8, 6.4]];
const SLOPE: number[] = (() => {      // monotone cubic Hermite (Fritsch–Carlson): smooth speed changes, never runs backwards
  const n = NODES.length, d: number[] = [], m: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((NODES[i + 1][1] - NODES[i][1]) / (NODES[i + 1][0] - NODES[i][0]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) { const h0 = NODES[i][0] - NODES[i - 1][0], h1 = NODES[i + 1][0] - NODES[i][0]; m[i] = d[i - 1] * d[i] > 0 ? 3 * (h0 + h1) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]) : 0; }
  return m;
})();
function W(T: number) {
  if (T <= 0) return Math.max(0, T * SLOPE[0]);
  if (T >= DUR) return NODES[NODES.length - 1][1] + (T - DUR);
  let i = 0; while (i < NODES.length - 2 && T > NODES[i + 1][0]) i++;
  const [x0, y0] = NODES[i], [x1, y1] = NODES[i + 1], h = x1 - x0, u = (T - x0) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * h * SLOPE[i] + (-2 * u3 + 3 * u2) * y1 + (u3 - u2) * h * SLOPE[i + 1];
}
export const LUBO_R_DURATION = DUR;

interface R2 {
  realm: HuLaoRealm; hare: RedHare; sky: ReturnType<typeof skyHalberd>; curve: THREE.CatmullRomCurve3; o: number;
  th1: number; dir: number; sweep: number; G: THREE.Vector3; H: THREE.Vector3; C0: THREE.Vector3; Xend: THREE.Vector3; D0: THREE.Vector3; D0set: boolean;
  jolt: THREE.Vector3; bump: number; spin: number; poseN: number; tn: THREE.Vector3; inward: THREE.Vector3; ovl: HTMLDivElement | null; ovT: number; fxT: number; ghostT: number;
  lastHare: THREE.Vector3; ambient: number; cards: HTMLDivElement[];
}

function impactFrame(s: ArtScene, ms: number) {
  const R = s.vars.R2 as R2, cv = s.g.renderer.domElement, host = cv.parentElement;
  if (!host) return;
  if (!R.ovl) {
    const ov = document.createElement('div'); ov.setAttribute('data-lubo-impact', '');
    ov.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:40;mix-blend-mode:multiply;background:radial-gradient(circle at 50% 44%,#ffffff 0,#ffffff 14%,#ff2a18 46%,#3a0000 100%)';
    host.appendChild(ov); R.ovl = ov;
  }
  cv.style.filter = 'grayscale(1) contrast(3.4) brightness(1.3)'; R.ovl.style.display = 'block';
  window.clearTimeout(R.ovT);
  R.ovT = window.setTimeout(() => { cv.style.filter = ''; if (R.ovl) R.ovl.style.display = 'none'; }, ms);
}

/** cinematic caption: letter-spaced condensed title that tightens in, holds, then dissolves (DOM over the canvas) */
function titleCard(s: ArtScene, title: string, sub: string, ms: number, pos: 'low' | 'mid' = 'low', hue = '#ff7a3a') {
  const R = s.vars.R2 as R2, host = s.g.renderer.domElement.parentElement; if (!host) return;
  const el = document.createElement('div'); el.setAttribute('data-lubo-card', '');
  el.style.cssText = `position:absolute;left:0;right:0;${pos === 'low' ? 'bottom:16%' : 'top:38%'};z-index:39;pointer-events:none;text-align:center;color:#fff3dc;font-family:"Barlow Condensed","Be Vietnam Pro",sans-serif;text-transform:uppercase;text-shadow:0 0 18px ${hue},0 0 42px ${hue}aa,0 3px 0 #2a0600;opacity:0`;
  el.innerHTML = `<div style="font-weight:700;font-size:${pos === 'low' ? 'clamp(30px,5.2vw,74px)' : 'clamp(40px,8vw,120px)'};line-height:1;letter-spacing:.14em">${title}</div><div style="margin-top:10px;font-size:clamp(12px,1.5vw,20px);letter-spacing:.5em;color:#ffd9a8;opacity:.9">${sub}</div>`;
  host.appendChild(el); R.cards.push(el);
  const a = el.animate([{ opacity: 0, letterSpacing: '.7em', transform: 'scale(1.08)' }, { opacity: 1, letterSpacing: '.14em', transform: 'scale(1)', offset: 0.22 }, { opacity: 1, letterSpacing: '.12em', transform: 'scale(1)', offset: 0.8 }, { opacity: 0, letterSpacing: '.2em', transform: 'scale(.98)' }], { duration: ms, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' });
  a.onfinish = () => { el.remove(); R.cards = R.cards.filter(x => x !== el); };
}

export function luboRScript(s: ArtScene) {
  const { c, v, col, g } = s;
  if (g.headless) {
    const t = W(s.t), prev = s.prevT < 0 ? -1 : W(s.prevT);
    const at = (time: number, fn: () => void) => { if (prev < time && t >= time) fn(); };
    [0.10, .82, 1.22, 1.52, 1.82, 2.04, 2.46, 2.86].forEach((time, i) => at(time, () => {
      s.hit(.06, { power: i === 5 ? 1.2 : .8 }); if (i === 2) s.stop(.06);
    }));
    at(.34, () => s.stop(.08)); at(2.04, () => s.stop(.08));
    at(.10, () => { s.stop(.16); s.slow(.45, .5); });
    at(3.62, () => s.stop(.32)); at(3.64, () => s.slow(.4, .45));
    at(3.85, () => { s.stop(.2); s.slow(.3, .7); s.finish({ kb: 14, up: 10, dir: s.right.clone() }); });
    return;
  }
  if ((globalThis as { __lbLegacyR?: boolean }).__lbLegacyR) { luboRScriptLegacy(s); return; }
  const lb = c as Lubao, FIRE = col[0], GOLD = col[1], BLOOD = 0xff2a18;
  const fwd = s.fwd, right = s.right, org = s.origin, vfx = s.vfx;
  const yawF = Math.atan2(fwd.x, fwd.z);
  const ringPt = (a: number, y = 0) => V(Math.cos(a) * RING_R, y, Math.sin(a) * RING_R);
  // authored ("old") time: t = W(scene time); every beat below is written on this axis
  const T = s.t, t = W(T), po = s.prevT < 0 ? -1 : W(s.prevT), dt = s.dt;
  const at = (x: number, fn: () => void) => { if (po < x && t >= x) fn(); };
  const atT = (x: number, fn: () => void) => s.at(x, fn);

  // ================================================================ setup
  at(0, () => {
    const realm = new HuLaoRealm(g);
    realm.begin({ org: org.clone(), fwd: fwd.clone(), right: right.clone(), lite: !s.full }, Math.random() * 100);
    realm.center.set(org.x, 15, org.z);
    const C0 = c.pos.clone().setY(0), G = C0.clone().addScaledVector(fwd, -5.5), H = org.clone().addScaledVector(fwd, -0.6).setY(0);
    const rp = org.clone().addScaledVector(right, 18), th1 = Math.atan2(rp.z, rp.x), E = ringPt(th1);
    const Pb = C0.clone().addScaledVector(right, 2.4).addScaledVector(fwd, 0.4), Pc = H.clone().addScaledVector(right, 0.6);
    const Pm = Pc.clone().lerp(E, 0.55).addScaledVector(right, 2.0);
    const curve = new THREE.CatmullRomCurve3([G, Pb, Pc, Pm, E], false, 'centripetal');
    const tan = curve.getTangent(1), dir = tan.x * -Math.sin(th1) + tan.z * Math.cos(th1) >= 0 ? 1 : -1, sweep = 4.35;
    const hare = new RedHare(g, vfx, FIRE, GOLD, DUR + 0.2); hare.scaleK = 1.25; hare.hide(); hare.pos.copy(G);
    bladeTrail(g, vfx, lb, DUR, 0xffd9b0, BLOOD);
    const sky = skyHalberd(g, vfx, lb, 0xffe0c0, BLOOD, DUR);
    const Xend = ringPt(th1 + dir * sweep);
    s.vars.R2 = { realm, hare, sky, curve, o: 0, th1, dir, sweep, G, H, C0, Xend, D0: V(), D0set: false, jolt: V(), bump: 0, spin: 0, poseN: 0, tn: V(0, 0, 1), inward: V(0, 0, -1), ovl: null, ovT: 0, fxT: 0, ghostT: 0, lastHare: G.clone(), ambient: 0, cards: [] } satisfies R2;
    const R = s.vars.R2 as R2;
    s.onExit(() => { realm.end(); R.sky.power = 0; window.clearTimeout(R.ovT); g.renderer.domElement.style.filter = ''; R.ovl?.remove(); R.ovl = null; R.cards.forEach(x => x.remove()); R.cards = []; });
    realm.onBoltStrike = (x, z, big) => {
      const p = V(x, 0.2, z); g.fx.burst(p.clone().setY(0.6), [BLOOD, 0xfff0e0, 0x300008], big ? 16 : 7); g.world.tint(x, z, big ? 3 : 1.6, 0x200200, 1, 0.02);
      if (big) { g.fx.dustPuff(p, 4, 0x4a3a34, 1.8); g.fx.light(p.clone().setY(3), BLOOD, 24, 0.2, 18); s.sfx.thunder(0.6); }
    };
    realm.onCut = ({ base, h, kind }) => {
      const p = base.clone().setY(h);
      g.fx.dustPuff(p, 10, 0x6a5a50, 3); g.fx.burst(p, [FIRE, 0xfff0c0], 24); g.fx.light(p, GOLD, 30, 0.3, 28);
      vfx.shards(p, kind === 'tower' ? 18 : 10, 0x4a3a34, 12, 2.0, { kind: 'box', size: kind === 'tower' ? 1.6 : 0.9, up: 1.5 });
      g.post.shockAt(p, 0.6, 1.4, 0.4); s.sfx.crack(); s.shake(0.45);
    };
    audio.warHorn(); s.sfx.drum(6, 0.09, 70);
  });
  const R = s.vars.R2 as R2 | undefined;
  if (!R) return;
  R.o = t;
  const { realm, hare } = R;
  const center = realm.center;
  const hangPos = () => V(org.x, 15, org.z);
  const out = smooth(5.45, 6.3, t), env = smooth(0.12, 0.6, t) * (1 - out);

  // ================================================================ PROLOGUE (0 – 1.4 s): the calm. embers lean in, the sky holds its breath, the war-god lifts his halberd
  if (T < 1.4 && dt > 0) {
    const tip = V(0, 0, 3.2); lb.lm.halberd.group.localToWorld(tip);
    if (Math.random() < 0.55) { const a = rnd(0, TAU), r = rnd(5, 16); g.fx.glow.spawn(org.x + Math.cos(a) * r, rnd(0.2, 1.5), org.z + Math.sin(a) * r, (c.pos.x - org.x - Math.cos(a) * r) * 0.3, rnd(1, 3), (c.pos.z - org.z - Math.sin(a) * r) * 0.3, rnd(0.8, 1.4), rnd(0.07, 0.13), Math.random() < 0.5 ? FIRE : GOLD, -1, 0.6, { kind: P_EMBER, hdr: 2.6 }); }
    if (T > 0.5 && Math.random() < 0.6) g.fx.chargeIn(tip, Math.random() < 0.5 ? BLOOD : GOLD, 1, 5);
    s.grade(0x501008, 0.26 * smooth(0.1, 1.35, T));
  }
  atT(0.05, () => { s.sfx.riser(1.3, 70, 420, 'sawtooth', 0.07); g.fx.ring(c.pos.clone().setY(0.1), 6, GOLD, 0.9, 0.08); });
  atT(0.35, () => titleCard(s, 'XÍCH THỐ THIÊN LÝ', 'PHƯƠNG THIÊN HỌA KÍCH · HỔ LAO QUAN', 2600));
  atT(0.9, () => { s.sfx.drum(3, 0.08, 62); g.fx.light(c.pos.clone().setY(3), 0xffc070, 20, 0.6, 14); s.shake(0.25); });

  // ================================================================ gameplay clock: 8 hits (same damage budget), placed on the beats
  [0.10, 0.82, 1.22, 1.52, 1.82, 2.04, 2.46, 2.86].forEach((ho, i) => at(ho, () => {
    s.hit(0.06, { power: i === 5 ? 1.2 : 0.8 });
    R.jolt.addScaledVector(fwd, 0.7 * (i % 2 ? 1 : -1)); R.bump = 1; R.spin += (i % 2 ? 1 : -1) * 7;
    const hit = v.center();
    s.sfx.slash(0.7); s.sfx.drum(2, 0.07, 70 + i * 4); s.sfx.whoosh(0.4, 1100, 0.35);
    g.fx.star(hit, 0xfff0e0, 4.0, 0.15, 4); g.fx.sparks(hit, 14, i < 2 ? BLOOD : GOLD, 12, 0.08);
    g.fx.light(hit, i < 2 ? BLOOD : FIRE, 30, 0.2, 15); g.post.shockAt(hit.clone(), 0.9, 1.5, 0.45); s.shake(0.32 + (i === 5 ? 0.3 : 0));
    if (i >= 6) g.fx.slash(v.pos, yawF + Math.PI / 2, { roll: (i % 2 ? 0.65 : -0.65), a0: -150, a1: 135, r: 3.2, w: 2.0, col: i % 2 ? GOLD : BLOOD }, 1.35, 1.1, { power: 0.95, theme: lb.theme });
    if (i === 2) s.stop(0.06);
  }));

  // ================================================================ ACT I — plant, wave, gate, lap
  at(0.10, () => {                                         // the stomp: black-thunder wave sweeps 100 % of the radius (now over ~2 s: you can SEE the world rewrite itself)
    s.flash(1); s.stop(0.16); s.shake(1.1); s.sfx.boom(2); s.sfx.thunder(1); s.sfx.gong(60); s.slow(0.45, 0.5);
    const p = c.pos.clone().setY(0.1);
    vfx.shock(p, 130, BLOOD, 2.2, { ground: true }); vfx.shock(p, 90, 0x1a0010, 2.6, { ground: true, delay: 0.15 });
    vfx.crater(p, 5, 0x200400); g.fx.burst(p.clone().setY(1.2), [BLOOD, 0xfff0e0, 0x200008], 40); g.post.shockAt(p.clone().setY(1), 1.4, 2.2, 0.9);
    g.fx.light(p.clone().setY(3), BLOOD, 60, 0.6, 40); g.fx.dustPuff(p, 12, 0x5a4a44, 3);
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; g.fx.crack(p.clone().add(V(Math.cos(a) * 2, 0, Math.sin(a) * 2)), 6, BLOOD); }
  });
  atT(1.9, () => { s.sfx.riser(0.9, 120, 700, 'sawtooth', 0.1); s.sfx.roar(0.8); });
  at(0.34, () => { hare.reveal(); s.shake(0.6); s.stop(0.08); g.fx.light(R.G.clone().setY(2.5), FIRE, 50, 0.6, 28); g.fx.burst(R.G.clone().setY(2.4), [FIRE, GOLD, 0xffffff], 50); s.sfx.whoosh(0.5, 900, 0.5); s.sfx.roar(1); g.fx.ring(R.G.clone().setY(0.2), 9, FIRE, 0.7, 0.1);
    g.post.shockAt(R.G.clone().setY(2.5), 1.0, 2.0, 0.8); vfx.shock(R.G.clone().setY(0.1), 14, GOLD, 0.6, { ground: true }); });
  at(0.40, () => { for (const e of hare.m.eyes) { const p = V(); e.getWorldPosition(p); g.fx.glow.spawn(p.x, p.y, p.z, 0, 0.3, 0, 0.5, 0.55, 0xffe08a, 0, 3, { kind: P_EMBER, hdr: 4 }); } });
  realm.gate(R.G.clone().setY(2.9), yawF, 3.6 * smooth(0.22, 0.42, t), smooth(0.22, 0.36, t) * (1 - smooth(0.6, 0.85, t)));

  const lap = (tt: number) => {                            // the horse's whole route as a function of time (same every frame)
    if (tt < 0.5) return { p: R.G, T: fwd, sp: 0 };
    if (tt < 1.05) {
      const u = (tt - 0.5) / 0.55, uu = u * (0.55 + 0.45 * u) / 1.0, p = R.curve.getPoint(clamp(uu, 0, 1)), Tn = R.curve.getTangent(clamp(uu, 0, 1));
      return { p, T: Tn.setY(0), sp: 1 };
    }
    const u = clamp((tt - 1.05) / 0.95, 0, 1), e = u * 0.65 + u * u * (3 - 2 * u) * 0.35, th = R.th1 + R.dir * R.sweep * e;
    return { p: ringPt(th), T: V(-Math.sin(th) * R.dir, 0, Math.cos(th) * R.dir), sp: tt < 2.0 ? 1 : 0, th, e };
  };
  const L = lap(Math.min(t, 2.0));
  if (t >= 0.34 && t < 2.9) {
    hare.pos.copy(L.p); hare.yawT = Math.atan2(L.T.x, L.T.z);
    hare.rear = t < 0.52 ? 1 - smooth(0.46, 0.54, t) : smooth(1.96, 2.2, t) * (1 - smooth(2.7, 2.9, t));
    if (t > 2.0) hare.pos.copy(R.Xend);
  }
  if (t >= 1.05) realm.setArc(R.th1, R.dir, R.sweep * (L.e ?? 0));
  R.tn.copy(L.T); R.inward.set(-L.p.x, 0, -L.p.z).normalize();

  // Lubo: stomp → hold → leap onto the saddle → ride
  if (t < 0.55) {
    s.place(c, R.C0); s.face(c, org);
    if (t < 0.10) s.pose(c, OVERHEAD); else s.pose(c, PLANT);
  } else if (t < 0.8) {
    const u = smooth(0.55, 0.8, t), p = R.C0.clone().lerp(hare.pos, u); p.y = Math.sin(u * Math.PI) * 3.4;
    c.pos.copy(p); c.yaw = hare.lag; c.root.rotation.y = hare.lag;
    if (t < 0.6) s.pose(c, LB_REAR); else if (t < 0.72) s.pose(c, AIR_A); else s.pose(c, RIDE_HOOK);
  } else if (t < 2.0) {
    c.pos.copy(hare.pos).setY(0); c.yaw = hare.lag; c.root.rotation.y = hare.lag;
    const stage = t < 1.05 ? 0 : 1 + Math.floor((t - 1.05) / 0.32);
    if (stage !== R.poseN) { R.poseN = stage; s.pose(c, stage === 0 ? RIDE_HOOK : stage % 2 ? RIDE_SWEEP : RIDE_THRUST); }
    if (t > 1.9) s.pose(c, LB_REAR);
  }
  at(0.8, () => { s.sfx.drum(3, 0.09, 58); s.shake(0.5); g.fx.dustPuff(hare.pos, 8, 0x6a5a50, 2); g.fx.ring(hare.pos, 5, GOLD, 0.35, 0.1); g.fx.burst(hare.pos.clone().setY(2.6), [FIRE, GOLD], 20); });

  // victim: stunned by the thunder → hooked on the crescent → dragged on its back along the ring → hurled to the moon
  if (t < 3.62) {
    R.jolt.multiplyScalar(Math.exp(-8 * dt)); R.bump *= Math.exp(-7 * dt); R.spin *= Math.exp(-2.2 * dt);
    if (t < 0.75) v.pos.set(org.x + R.jolt.x, 1.0 + Math.sin(T * 5) * 0.1 + R.bump * 0.5, org.z + R.jolt.z);
    else if (t < 2.0) {
      const hook = smooth(0.75, 0.95, t), p = hare.pos.clone().addScaledVector(R.tn, -3.4).addScaledVector(R.inward, 1.5).setY(0.75 + R.bump * 0.4);
      v.pos.copy(V(org.x, 1.0, org.z).lerp(p, hook)); R.D0.copy(v.pos); R.D0set = true;
      s.face(v, hare.pos);
    } else if (t < 2.4) {
      const u = (t - 2.0) / 0.4, e = 1 - (1 - u) * (1 - u), tgt = hangPos();
      v.pos.copy(R.D0.clone().lerp(tgt, e)); v.pos.y += Math.sin(u * Math.PI) * 7; v.root.rotation.y += (10 - 6 * u) * dt * 0.8;
    } else {
      const tgt = hangPos(); v.pos.set(tgt.x + R.jolt.x, tgt.y + Math.sin(T * 1.6) * 0.35 + R.bump * 0.6, tgt.z + R.jolt.z); v.root.rotation.y += (R.spin + 2) * dt;
      if (t > 3.0 && dt > 0 && Math.random() < 0.7) g.fx.chargeIn(v.pos.clone().setY(v.pos.y + 0.8), Math.random() < 0.5 ? BLOOD : GOLD, 1, 4.2);
    }
    v.vel.set(0, 0, 0);
    if (t < 0.75 || t > 2.0) s.pose(v, POSE_HURT);
  }
  if (t >= 0.75 && t < 2.0 && dt > 0) {                    // ride FX: embers, dust and torn stone along the ring, scorched ground, speed ghosts of horse and rider
    R.fxT -= dt; R.ghostT -= dt;
    const back = V(-R.tn.x, 0, -R.tn.z), hp = hare.pos;
    for (let n = 0; n < 3; n++) g.fx.glow.spawn(hp.x + rnd(-1, 1), 0.3, hp.z + rnd(-1, 1), back.x * 8 + rnd(-4, 4), rnd(3, 11), back.z * 8 + rnd(-4, 4), rnd(0.5, 1.0), rnd(0.1, 0.2), n % 2 ? FIRE : GOLD, 10, 0.6, { kind: P_EMBER, hdr: 3 });
    g.fx.dust.spawn(hp.x + rnd(-1, 1), 0.3, hp.z + rnd(-1, 1), back.x * 6 + rnd(-3, 3), rnd(2, 6), back.z * 6 + rnd(-3, 3), rnd(0.7, 1.3), rnd(0.5, 1.1), 0x4a3a30, 6, 1.2);
    if (R.ghostT <= 0 && t > 0.95) { R.ghostT = 0.16; g.fx.ghost(hare.m.group, FIRE, 0.28, 0.18); }
    if (t > 1.05 && R.fxT <= 0) { R.fxT = 0.07; vfx.shards(hp.clone().setY(0.6), 4, 0x3a2a22, 11, 1.2, { kind: 'box', size: 0.55, up: 1.8 }); s.shake(0.22); g.fx.sparks(v.pos, 6, GOLD, 9, 0.06); g.fx.dustPuff(v.pos, 2, 0x6a5a50, 1.1); }
    g.world.tint(hp.x, hp.z, 1.2, 0xff4010, 1, 0.02);
  }
  at(1.05, () => { s.sfx.whoosh(0.7, 700, 0.6); s.sfx.drum(4, 0.09, 60); g.fx.dustPuff(hare.pos, 10, 0x6a5a50, 2.4); });
  at(1.55, () => { s.sfx.whoosh(0.6, 500, 0.6); });

  // ================================================================ ACT II — anti-gravity, Spirit Titan, slash chain
  at(1.98, () => { hare.rear = 1; s.sfx.roar(1); g.fx.ring(hare.pos, 6, FIRE, 0.5, 0.1); g.fx.dustPuff(hare.pos, 14, 0x6a5a50, 3); });
  at(2.04, () => {                                         // Lubo stamps off the horse's back
    s.stop(0.08); s.shake(0.9); s.sfx.boom(1); g.fx.pillar(hare.pos.clone(), FIRE, 0.7, 1.0, 9); g.post.shockAt(hare.pos.clone().setY(1.5), 1.0, 1.8, 0.7);
    g.fx.burst(hare.pos.clone().setY(2), [FIRE, GOLD, 0xffffff], 36); s.sfx.riser(0.7, 150, 1100, 'sawtooth', 0.12);
  });
  if (t >= 2.0 && t < 3.3) {
    const u = smooth(2.04, 2.42, t), tgt = org.clone().addScaledVector(fwd, -3.2).setY(15);
    const p = R.Xend.clone().lerp(tgt, u); p.y = u * 15 + Math.sin(u * Math.PI) * 5 + (t >= 2.42 ? Math.sin(T * 1.5) * 0.4 : 0);
    if (t >= 2.42) { p.x += right.x * Math.sin(T * 1.2) * 1.1; p.z += right.z * Math.sin(T * 1.2) * 1.1; }
    c.pos.copy(p); const f = Math.atan2(v.pos.x - p.x, v.pos.z - p.z); c.yaw = f; c.root.rotation.y = f;
    if (t < 2.14) s.pose(c, OVERHEAD); else if (t < 2.4) s.pose(c, AIR_A);
  }
  at(2.1, () => { s.sfx.roar(1); s.sfx.boom(1.5); s.shake(0.9); g.fx.light(c.pos.clone().setY(8), BLOOD, 60, 0.6, 40); titleCardSoon(s); });
  const SL: [number, number, number][] = [[2.40, 0, 0], [2.52, 1, 7], [2.64, 2, 3], [2.76, 3, 10], [2.88, 4, 1], [3.00, 5, 8], [3.12, 6, 5], [3.24, 7, 11]];
  SL.forEach(([To, k, target], idx) => at(To, () => {
    realm.slash(k, To, target, 0.38); realm.cageRing(idx, To);
    if (idx % 3 === 1) realm.slashFree(8 + (idx % 2), To, yawF + (idx % 2 ? 2.2 : -2.2));
    s.pose(c, idx % 2 ? AIR_B : AIR_A); const swing = (idx % 2 ? 1 : -1) * 0.7; c.yaw += swing; c.root.rotation.y = c.yaw;
    s.sfx.slash(0.8); s.sfx.whoosh(0.4, 1800, 0.3); s.shake(0.35); g.fx.sparks(v.center(), 10, BLOOD, 11, 0.07); g.fx.light(center, BLOOD, 36, 0.18, 30);
    g.fx.slash(center, yawF + idx * 0.9, { roll: (idx % 2 ? 1 : -1) * (0.5 + idx * 0.13), a0: -150, a1: 135, r: 5.2, w: 2.4, col: idx % 2 ? GOLD : BLOOD }, 1.2, 0.9, { power: 0.9, theme: lb.theme });
  }));
  {
    const rise = smooth(2.1, 2.55, t), fold = smooth(3.15, 3.62, t), a = rise * (1 - smooth(3.55, 3.7, t));
    const behind = org.clone().addScaledVector(fwd, -17), tip = V(0, 0, 3.2); lb.lm.halberd.group.localToWorld(tip);
    const atp = behind.clone().lerp(tip.setY(tip.y - 9), fold * fold); atp.y = Math.max(0, atp.y);
    realm.spirit(lb as never, atp, c.yaw, 6.6 * (0.45 + 0.55 * rise) * (1 - fold * 0.9), a, dt);
    at(2.1, () => { g.fx.pillar(behind.clone(), BLOOD, 2.0, 1.4, 22); g.fx.ring(behind, 12, BLOOD, 0.7, 0.1); g.fx.burst(behind.clone().setY(8), [BLOOD, 0x300008, 0xfff0e0], 40); });
  }
  realm.lubo(lb as never, t > 0.34 ? 1 : 0, dt);

  // ================================================================ ACT III — ascent, funnel, freeze, the cut
  const apex = org.clone().addScaledVector(fwd, 28).setY(38);
  if (t >= 3.3 && t < 3.85) {
    if (t < 3.62) {
      const u = smooth(3.3, 3.62, t), from = org.clone().addScaledVector(fwd, -3.2).setY(15);
      c.pos.copy(from.lerp(apex, u)); c.pos.y += Math.sin(u * Math.PI) * 3; s.face(c, org); s.pose(c, OVERHEAD);
    } else {
      const u = (t - 3.62) / 0.23, e = u * u, to = org.clone().addScaledVector(fwd, -0.8).setY(0);
      c.pos.copy(apex.clone().lerp(to, e)); s.face(c, org); if (u > 0.25) s.pose(c, DIVE);
      v.pos.set(org.x, 15 * (1 - e) + 0.9 * e, org.z); v.root.rotation.y += 10 * dt;
      if (dt > 0 && Math.random() < 0.7) g.fx.ghost(c.root, BLOOD, 0.2, 0.3);
    }
  }
  R.sky.power = smooth(3.3, 3.62, t) * (t < 3.85 ? 1 : Math.max(0, 1 - (t - 3.85) * 2));
  at(3.3, () => { s.sfx.riser(1.2, 120, 1400, 'sawtooth', 0.14); audio.charge(); s.shake(0.7);
    const tip = () => { const p = V(0, 0, 3.2); lb.lm.halberd.group.localToWorld(p); return p; };
    const tip2 = () => { const p = V(0, 0, 9); lb.lm.halberd.group.localToWorld(p); return tip().add(p.sub(tip()).normalize().multiplyScalar(95)); };
    vfx.beam(tip, tip2, 1.6, BLOOD, 0xfff0d0, 1.2, { style: 'fire', grow: 0.5 });
  });
  if (t >= 3.3 && t < 3.62 && dt > 0) {                      // clouds, thunder and the titan are drawn into the blade
    const tip = V(0, 0, 3.2); lb.lm.halberd.group.localToWorld(tip);
    for (let n = 0; n < 6; n++) { const a = rnd(0, TAU), r = rnd(10, 34), from = V(tip.x + Math.cos(a) * r, rnd(14, 52), tip.z + Math.sin(a) * r), dd = tip.clone().sub(from), Ln = Math.max(1, dd.length());
      g.fx.glow.spawn(from.x, from.y, from.z, dd.x / Ln * 34, dd.y / Ln * 34, dd.z / Ln * 34, Ln / 34, rnd(0.1, 0.2), n % 2 ? BLOOD : GOLD, 0, 0, { kind: P_EMBER, hdr: 3 }); }
    g.fx.chargeIn(tip, Math.random() < 0.5 ? BLOOD : GOLD, 4, 9);
  }
  at(3.62, () => {                                          // freeze + impact frame (white · black · red) — the held breath before the cut
    s.stop(0.32); impactFrame(s, 280); audio.gong(); s.sfx.boom(1); g.flash(0.3);
    titleCard(s, 'NHẤT KÍCH PHÁ THIÊN', 'MỘT KÍCH · TRỜI ĐẤT PHÂN LY', 2200, 'mid', '#ff2a18');
  });
  at(3.64, () => { s.slow(0.4, 0.45); });

  at(3.85, () => {                                         // Nhất Kích Phá Thiên: damage + finish identical to before
    s.flash(1); s.stop(0.2); s.slow(0.3, 0.7); s.sfx.boom(2); s.sfx.crack(); s.sfx.thunder(1); s.sfx.gong(80); impactFrame(s, 90);
    const fin = org.clone();
    c.pos.set(org.x - fwd.x * 0.8, 0.03, org.z - fwd.z * 0.8); s.face(c, org); s.pose(c, SLAM);
    v.pos.set(org.x, 0.9, org.z);
    s.finish({ kb: 14, up: 10, dir: right.clone() });
    vfx.crater(fin, 9, 0x401000);
    vfx.shock(fin.clone().setY(0.1), 80, FIRE, 1.9, { ground: true }); vfx.shock(fin.clone().setY(0.12), 120, GOLD, 2.4, { ground: true, delay: 0.14 });
    for (let k = -6; k <= 6; k++) { if (Math.abs(k) < 1) continue; const off = k * 6.5; vfx.pillar(fin.clone().addScaledVector(fwd, off).setY(0), 1.1, 12 + Math.abs(k) % 3 * 3, GOLD, FIRE, 0.9, 'fire', Math.abs(off) * 0.016); }
    vfx.shards(fin.clone().setY(0.6), 30, 0x4a3a34, 22, 2.6, { kind: 'box', size: 1.3, up: 2.2 });
    vfx.shards(fin.clone().setY(0.6), 16, 0x2a1c14, 15, 2.4, { kind: 'tetra', size: 1.1, up: 2.6, emissive: 0x7a2208 });
    for (let n = 0; n < 140; n++) { const a = rnd(0, TAU), sp = rnd(8, 26);
      g.fx.dust.spawn(org.x + Math.cos(a) * 2, 0.3, org.z + Math.sin(a) * 2, Math.cos(a) * sp, rnd(2, 7), Math.sin(a) * sp, rnd(1.2, 2.6), rnd(0.5, 1.1), n % 3 ? 0x6a5040 : 0x3a2a22, 5, 1.3);
      if (n % 2) g.fx.glow.spawn(org.x, 0.8, org.z, Math.cos(a) * sp * 0.9, rnd(8, 26), Math.sin(a) * sp * 0.9, rnd(0.9, 1.8), rnd(0.12, 0.26), n % 4 ? FIRE : GOLD, 9, 0.4, { kind: P_EMBER, hdr: 3 }); }
    g.post.punch(1.4, 1.2, fin.clone().setY(1.2), g.camera); g.post.shockAt(fin.clone().setY(1.2), 1.4, 2.0, 0.9); g.post.shockAt(fin.clone().setY(0.4), 1.2, 2.6, 1.1);
    g.fx.light(fin.clone().setY(4), 0xffc070, 60, 0.9, 40); s.shake(1.6); g.fx.landing(c.pos, 1);
  });
  if (t >= 3.9 && t < 5.3 && dt > 0) {                       // lava jets along both lips, the abyss breathing
    const sp = smooth(3.85, 4.4, t);
    for (let n = 0; n < 4; n++) { const along = rnd(-40, 40), side = (Math.random() < 0.5 ? -1 : 1) * CHASM_HALF * sp, x = org.x + fwd.x * along + right.x * side, z = org.z + fwd.z * along + right.z * side;
      g.fx.glow.spawn(x, 0.2, z, rnd(-1.5, 1.5), rnd(10, 26), rnd(-1.5, 1.5), rnd(0.7, 1.4), rnd(0.12, 0.26), Math.random() < 0.6 ? FIRE : GOLD, 12, 0.5, { kind: P_EMBER, hdr: 3.2 }); }
    if (Math.random() < 0.12) { const along = rnd(-34, 34); vfx.pillar(org.clone().addScaledVector(fwd, along).addScaledVector(right, (Math.random() < 0.5 ? -1 : 1) * CHASM_HALF * 0.9).setY(0), 0.9, 10, GOLD, FIRE, 0.6, 'fire'); }
  }
  if (t >= 3.85) {
    if (t > 4.3) s.pose(c, FOOT);
    if (t > 5.4) s.pose(c, LBST[0]);
    if (t > 4.3) { c.pos.set(org.x - fwd.x * 0.8, 0.03, org.z - fwd.z * 0.8); s.face(c, org.clone().addScaledVector(fwd, 6)); }
  }
  at(4.35, () => {                                          // Xích Thố returns to stand by his master on the island
    hare.reveal(); s.sfx.roar(0.8); g.fx.ring(org, 4, FIRE, 0.5, 0.1); g.fx.burst(org.clone().setY(1.8), [FIRE, GOLD], 24); g.fx.pillar(org.clone().addScaledVector(right, -3.1), FIRE, 0.8, 1.0, 10);
  });
  if (t >= 4.35 && t < 6.2) { hare.pos.set(org.x - right.x * 3.1 - fwd.x * 0.2, 0.03, org.z - right.z * 3.1 - fwd.z * 0.2); hare.yawT = hare.lag = yawF + 0.5; hare.rear = t < 4.75 ? 1 - smooth(4.55, 4.75, t) : 0; }
  at(2.9, () => { hare.hide(); g.fx.burst(hare.pos.clone().setY(2), [FIRE, GOLD, 0xffffff], 40); s.sfx.boom(0.9); });
  at(6.2, () => hare.hide());
  at(6.3, () => realm.end());
  if (t < 6.3) s.grade(0xff3a22, 0.24 * env);

  realm.pre = 0.55 * smooth(0.1, 1.3, T) * (1 - out);
  realm.update(t, dt);
  cinema(s, R, lap);
}
const titleCardSoon = (_s: ArtScene) => { /* reserved beat marker: the cage sequence begins */ };

// ====================================================================== camera: ultra-wide · hero close-ups · ground-to-sky (authored on SCENE time T)
function cinema(s: ArtScene, R: R2, lap: (tt: number) => { p: THREE.Vector3; T: THREE.Vector3 }) {
  const { c, v } = s, org = s.origin, fwd = s.fwd, right = s.right, yawF = Math.atan2(fwd.x, fwd.z);
  const hare = R.hare;
  const keep = (p: THREE.Vector3) => { const r = Math.hypot(p.x, p.z); if (r > 56) { p.x *= 56 / r; p.z *= 56 / r; } return p; };
  const cam = (pos: () => THREE.Vector3, look: () => THREE.Vector3, fov: number, blend: number) => s.cam({ pos: () => keep(pos()), look, fov, blend });
  const at = (a: number, b: number, y: number) => () => org.clone().addScaledVector(fwd, a).addScaledVector(right, b).setY(y);
  const lub = (y: number) => () => c.pos.clone().setY(c.pos.y + y);
  const hy = (y: number) => () => hare.pos.clone().setY(hare.pos.y + y);
  const T0 = (t0: number) => () => Math.max(0, s.t - t0);                                                   // seconds since a cue
  s.at(0, () => { const k = T0(0); cam(() => c.pos.clone().addScaledVector(right, 4.4 - k() * 0.5).addScaledVector(fwd, -2.2).setY(0.7 + k() * 0.15), lub(2.3), 34, 0); });   // prologue: hero, low, a slow creeping push
  s.at(0.8, () => cam(() => c.pos.clone().addScaledVector(right, 5.6).addScaledVector(fwd, -3.4).setY(0.55), lub(2.9), 31, 0.5));                    // the war-god's face, red eyes, the plumes whipping
  s.at(1.28, () => cam(() => c.pos.clone().addScaledVector(right, 6).addScaledVector(fwd, -3).setY(0.35), lub(0.8), 46, 0));                          // the stomp, from the ground
  s.at(1.62, () => cam(() => V(-fwd.x * 52, 21, -fwd.z * 52), () => V(0, 12, 0), 68, 0.35));                                                       // ULTRA-WIDE: the whole battlefield rewrites itself
  s.at(2.28, () => cam(() => R.G.clone().addScaledVector(fwd, 9.5).addScaledVector(right, 2.6).setY(1.1), () => R.G.clone().setY(2.7), 38, 0.2));      // head-on at the fire gate: Xích Thố rears
  s.at(2.82, () => cam(() => hare.pos.clone().addScaledVector(right, 7.5).addScaledVector(fwd, 1).setY(2.3), hy(2.6), 46, 0.16));                    // profile: the leap into the saddle
  s.at(3.5, () => cam(() => hare.pos.clone().addScaledVector(lap(Math.min(R.o, 2)).T, -5).addScaledVector(R.inward, 8.5).setY(2.8), () => hare.pos.clone().addScaledVector(R.tn, 2.5).setY(2.2), 50, 0.25));   // chase
  s.at(4.7, () => cam(() => V(-fwd.x * 8, 62, -fwd.z * 8), () => V(0, 0, 0), 66, 0.6));                                                            // top ultra-wide: the lap and the trench
  s.at(5.5, () => cam(() => hare.pos.clone().addScaledVector(R.tn, 8.5).addScaledVector(R.inward, 3).setY(1.3), hy(2.2), 56, 0.2));                  // head-on: horse, hooked victim, dust
  s.at(6.1, () => cam(() => R.Xend.clone().addScaledVector(R.inward, 10).setY(1.2), () => V(org.x, 12, org.z), 62, 0.1));                           // the hurl, looking up
  s.at(6.3, () => cam(() => c.pos.clone().addScaledVector(right, 8).addScaledVector(fwd, -2.5).setY(c.pos.y + 0.4), lub(1.5), 40, 0.12));          // Lubo, close: the stamp-off
  s.at(6.98, () => { const t0 = s.t; cam(() => { const a = yawF + 1.0 + (s.t - t0) * 0.62; return V(org.x + Math.sin(a) * 18, 15.5, org.z + Math.cos(a) * 18); }, () => V(org.x, 15, org.z), 58, 0.4); });   // orbit the cage
  s.at(8.5, () => cam(at(-15, 0, 1.4), () => V(org.x, 17, org.z), 66, 0.3));                                                                        // from the floor: cage, titan, thunder
  s.at(9.1, () => cam(at(-17, 6, 1.2), () => c.pos.clone(), 58, 0.2));                                                                              // follow the ascent
  s.at(9.62, () => cam(() => c.pos.clone().addScaledVector(fwd, -5.2).addScaledVector(right, 1.6).setY(c.pos.y + 0.7), lub(1.9), 30, 0.15));      // face of the war-god at the heart of the moon
  s.at(10.32, () => cam(() => org.clone().addScaledVector(right, 11).addScaledVector(fwd, -4).setY(10), () => c.pos.clone().lerp(v.pos, 0.5), 56, 0.08));  // the dive from the side
  s.at(10.9, () => cam(() => org.clone().addScaledVector(fwd, -25).addScaledVector(right, 2.5).setY(2.2), () => org.clone().addScaledVector(fwd, 12).setY(42), 76, 0));   // GROUND → SKY: the rift
  s.at(11.7, () => cam(() => org.clone().addScaledVector(right, 50).addScaledVector(fwd, -8).setY(34), () => org.clone().setY(3), 60, 1.1));       // crane-out: the abyss and the cut walls
  s.at(12.5, () => cam(() => org.clone().addScaledVector(right, -7.5).addScaledVector(fwd, -8.5).setY(2.0), () => org.clone().setY(3.4), 52, 0.9)); // settle: Lubo, halberd, Xích Thố
  void T0; void v;
}
