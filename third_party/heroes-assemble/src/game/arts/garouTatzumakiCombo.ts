import * as THREE from 'three';
import { P, type ArtScene, type TeamArtDef } from './director';
import { V, lerp, ease, easeIn, easeOut, bezier } from './kit';
import { ComboKit, ANCHORS } from './comboVfx';
import { audio } from '../audio';
import type { Player } from '../player';
import type { CharId } from '../roster';
import type { Pose } from '../rig';
import type { GarouModel } from '../garouModel';

/**
 * LIÊN HỢP · GARUO × TATZUMAKI — "TÂM LINH LƯU THỦY · THIÊN THẠCH HẠT NHÂN"
 *
 *  Hồi I   (0.00 → 3.08)  Lốc Xoáy Tâm Linh & Bàn Đạp Đá Bay: Tatzumaki bóc mặt đất thành đại lốc xoáy, Garuo vẽ Lưu Thủy
 *                         Nham Toái Quyền (lam) + Toàn Phong Thiết Trảm Quyền (đỏ) rồi nhảy bậc thang đá lên không trung.
 *  Hồi II  (3.08 → 6.38)  Bàn Đạp Gia Tốc Tâm Linh & Liên Hoàn Quyền Vũ Trụ: Garuo hóa Cosmic Fear Mode, 11 lần bị Tatzumaki
 *                         bắn từ bàn đạp này sang bàn đạp kia xuyên qua mục tiêu — hàng trăm vệt quyền xanh-đỏ-tím 360°.
 *  Hồi III (6.38 → 11.5)  Thiên Thạch Trọng Lực & Cú Đấm Hạt Nhân: thiên thạch rơi, Garuo đứng trên đỉnh, đấm xuyên lõi đá,
 *                         thiên thạch hóa bom nhiệt hạch tâm linh xanh lục–tím, hủy diệt mặt sân.
 */

const TAU = Math.PI * 2;
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const cast = (s: ArtScene): Player[] => [s.c, ...s.mates];
const who = (s: ArtScene, ids: CharId[]) => cast(s).find(p => ids.includes(p.char));

/** the beats (seconds into the take) — exported so the lab can scrub / label them */
export const BEATS = {
  squeeze: 1.05, arcs: 1.25, hopStart: 1.88, hopDur: 0.24, hops: 5,
  ignite: 3.08, dashDur: 0.3, dashes: 11,
  act3: 6.4, meteor: 6.5, launch: 7.55, land: 8.15, punch: 9.3, touch: 9.4, boom: 9.8, calm: 11.0, dur: 11.5,
} as const;
const DASH_END = BEATS.ignite + BEATS.dashDur * BEATS.dashes;      // 6.38
const R_MET = 7, Y_TOUCH = R_MET + 2.3, Y_SPAWN = 62;

interface St {
  kit: ComboKit; tatz: Player; garou: Player; chain: number[];
  g0: THREE.Vector3; gEnd: THREE.Vector3; tBase: THREE.Vector3;
  gc: THREE.Vector3; gdir: THREE.Vector3; gprev: THREE.Vector3; vc: THREE.Vector3;
  pitch: number; lastPose: string; dashStruck: number; dashPushed: number; hopLanded: number; pulse: number; strikes: number; ghostT: number; gMode: string;
  vy: number; trailsC: boolean; fistR: THREE.Object3D | null; fistL: THREE.Object3D | null; blasted: boolean; fistW: THREE.Vector3;
}

function buildChain(kit: ComboKit): number[] {
  const chain = [4], ang = (k: number) => kit.rocks.anchorAngle(k), h = (k: number) => kit.rocks.rocks[k].h;
  for (let i = 0; i < BEATS.dashes; i++) {
    const cur = chain[chain.length - 1], recent = chain.slice(-4);
    let best = -1, bs = 1e9;
    for (let k = 0; k < ANCHORS; k++) {
      if (k === cur || recent.includes(k)) continue;
      const d = Math.abs((((ang(k) - ang(cur)) % TAU) + TAU) % TAU - Math.PI);      // 0 = exactly opposite
      const sc = d - Math.abs(h(k) - h(cur)) * 0.09 + ((i * 0.37 + k * 0.91) % 0.35);
      if (sc < bs) { bs = sc; best = k; }
    }
    chain.push(best);
  }
  return chain;
}

const meteorY = (t: number) => {
  const p = cl((t - BEATS.meteor) / (BEATS.touch - BEATS.meteor));
  const y = Y_TOUCH + (Y_SPAWN - Y_TOUCH) * (1 - p * p);
  return t > BEATS.touch ? Y_TOUCH - cl((t - BEATS.touch) / 0.4) * 0.9 : y;
};

export const garouTatzumaki: TeamArtDef = {
  id: 'tamlinh', name: 'TÂM LINH LƯU THỦY · THIÊN THẠCH HẠT NHÂN', vi: 'Bàn đạp đá bay · Liên hoàn quyền vũ trụ · Bom nhiệt hạch tâm linh',
  style: 'space', desc: 'Garuo + Tatzumaki: lốc xoáy đá bay làm bậc thang không trung, quyền vũ trụ xuyên 360°, thiên thạch hóa bom nhiệt hạch.',
  members: [['garou'], ['huyenvan']],
  trigger: { kind: 'field', range: 13, radius: 13, time: 0.6 }, dmg: 150, dur: BEATS.dur, authoredFinish: true,
  col: [0x6dffc4, 0xb35cff, 0x06140e],
  motif: { notes: [0, 3, 7, 10, 12, 15, 19], base: 220, type: 'sawtooth' },
  startup(s) {
    if (Math.random() < 0.55) s.g.fx.chargeIn(s.c.pos.clone().setY(s.c.pos.y + 1.2), 0x6dffc4, 2, 3.2);
  },
  script(s) {
    const t = s.t, dt = s.dt, g = s.g, B = BEATS;
    const tatz = who(s, ['huyenvan']) ?? s.c, garou = who(s, ['garou']) ?? s.c, O = s.origin;
    const full = g.post.cinematic;
    const side = s.c === g.player ? 'p' : 'b';

    // ------------------------------------------------------------------ one-time setup
    if (!s.vars.st) {
      const g0 = s.rel(-8.5, -6.5, 0), tBase = s.rel(-10, 7, 0);
      const phiG = Math.atan2(g0.z - O.z, g0.x - O.x);
      const kit = new ComboKit(g, s.vfx, { full, origin: O, phiG, life: B.dur + 3 });
      const gm = garou.m as unknown as GarouModel;
      const st: St = {
        kit, tatz, garou, chain: buildChain(kit), g0, tBase, gEnd: s.rel(-7, -3.5, 0),
        gc: g0.clone().setY(1), gdir: s.fwd.clone(), gprev: g0.clone(), vc: O.clone().setY(1.1),
        pitch: 0, lastPose: '', dashStruck: -1, dashPushed: -1, hopLanded: -1, pulse: 0, strikes: 0, ghostT: 0, gMode: 'stand',
        vy: 0, trailsC: false, fistR: gm.fistR ?? null, fistL: gm.fistL ?? null, blasted: false, fistW: V(),
      };
      kit.tatz = tatz; kit.garou = garou;
      s.vars.st = st;
    }
    const st = s.vars.st as St, kit = st.kit;
    const tmp = V(), tmp2 = V(), tmp3 = V();

    // ------------------------------------------------------------------ helpers
    const poseOnce = (p: Player, key: string, pose: Pose) => { const k = `${p.char}:${key}`; if (s.vars[k] !== 1) { s.vars[k] = 1; s.pose(p, pose); } };
    const poseState = (key: string, pose: Pose) => { if (st.lastPose !== key) { st.lastPose = key; s.pose(garou, pose); } };
    const fist = (right: boolean, out: THREE.Vector3) => { const o = right ? st.fistR : st.fistL; return o ? o.getWorldPosition(out) : out.copy(garou.pos).setY(garou.pos.y + 1.1); };
    const anchorTop = (k: number, at: number, out: THREE.Vector3) => kit.rocks.anchorTop(k, at, O, out);
    const meteorTop = (at: number, out: THREE.Vector3) => out.set(O.x, meteorY(at) + R_MET + 0.12, O.z);
    const dashStart = (i: number) => B.ignite + B.dashDur * i;
    const body = (p: Player, at: THREE.Vector3, yaw: number, pitch: number, roll: number, centre: boolean) => {
      p.yaw = yaw; p.root.rotation.y = yaw; kit.tilt(p, pitch, roll);
      if (centre) { tmp3.set(0, 1, 0).applyEuler(p.root.rotation); p.pos.copy(at).sub(tmp3); } else p.pos.copy(at);
      if (p.pos.y < 0) p.pos.y = 0;
    };
    const yawTo = (from: THREE.Vector3, to: THREE.Vector3) => Math.atan2(to.x - from.x, to.z - from.z);
    const tracker = (back: number, sideOff: number, up: number, fov: number, blend: number, lead = 0.3) => s.cam({
      pos: () => st.gc.clone().addScaledVector(st.gdir, -back).addScaledVector(s.right, sideOff).setY(st.gc.y + up),
      look: () => st.gc.clone().lerp(st.vc, lead), fov, blend,
    });
    const arm = (key: string, pose: Pose) => poseOnce(tatz, key, pose);

    // ------------------------------------------------------------------ victim + Tatzumaki + rocks ambient state (every frame)
    {
      let vy = 0;
      if (t >= 1.0) vy = 3 * ease(cl((t - 1.0) / 0.8));
      if (t > 1.8) vy = 3 + Math.sin(t * 17) * 0.07;
      if (t >= 8.2) vy = lerp(3, 0, easeIn(cl((t - 8.2) / 0.8)));
      if (!st.blasted) { s.v.pos.y = vy; st.vy = vy; }
      st.vc.set(O.x, vy + 1.1, O.z);
      if (t > 1.8 && t < 8.2) s.v.root.rotation.y += dt * (1.1 + st.pulse * 9);
      s.face(tatz, O);
      let ty = 0;
      if (t < 1.0) ty = 6.2 * easeOut(t / 1.0);
      else if (t < B.act3) ty = 6.2 + Math.sin(t * 2) * 0.25;
      else if (t < 8.0) ty = lerp(6.2, 9.5, ease((t - B.act3) / (8.0 - B.act3)));
      else if (t < 10.2) ty = 9.5 + Math.sin(t * 3) * 0.12;
      else ty = lerp(9.5, 0, ease(cl((t - 10.2) / 1.0)));
      s.place(tatz, st.tBase); tatz.pos.y = ty;
      // rock vortex parameters
      let rs = 1, lift = 0, swirl = 1;
      if (t > 3.0) rs = lerp(1, 0.55, ease(cl((t - 3.0) / 0.5)));
      if (t > B.act3) { rs = lerp(0.55, 1.7, ease(cl((t - B.act3) / 0.9))); lift = 4 * ease(cl((t - B.act3) / 1.5)); swirl = lerp(1, 2.1, ease(cl((t - B.act3) / 0.9))); }
      st.pulse = Math.max(0, st.pulse - dt * 5);
      kit.radScale = rs * (1 - 0.2 * st.pulse); kit.lift = lift; kit.swirl = swirl;
      kit.funnelA = cl((t - 1.0) / 0.9) * 0.55 * (1 - cl((t - B.act3) / 0.8));
      kit.funnelH = 16;
      kit.auraOn.t = cl(t / 0.6) * (1 - cl((t - 10.4) / 0.5));
      kit.auraOn.g = t >= B.ignite ? cl((t - B.ignite) / 0.5) * (1 - cl((t - B.boom - 0.2) / 0.8)) : 0;
      if (t >= B.ignite) kit.skinFlash(1 - cl((t - B.ignite) / 0.45));
    }

    // ------------------------------------------------------------------ Garuo choreography (single owner of his transform)
    {
      const G = garou;
      const prev = st.gprev.copy(G.pos);
      if (t < B.hopStart) {
        st.gMode = 'stand'; body(G, st.g0, yawTo(st.g0, O), 0, 0, false);
      } else if (t < B.ignite) {
        const el = t - B.hopStart, k = Math.min(B.hops - 1, Math.floor(el / B.hopDur)), u = cl((el - k * B.hopDur) / B.hopDur);
        const t0 = B.hopStart + k * B.hopDur, t1 = t0 + B.hopDur;
        const from = k === 0 ? tmp.copy(st.g0) : anchorTop(k - 1, t0, tmp), to = anchorTop(k, t1, tmp2);
        const p = from.lerp(to, ease(u)); p.y += Math.sin(u * Math.PI) * (1.1 + k * 0.1);
        st.gMode = 'hop'; body(G, p, yawTo(p, O), 0, 0, false);
        if (u < 1 && k !== st.hopLanded) poseState(`hop${k}`, k % 2 ? P.kickR : P.air);
      } else if (t < DASH_END) {
        const i = Math.min(B.dashes - 1, Math.floor((t - B.ignite) / B.dashDur)), t0 = dashStart(i), u = cl((t - t0) / B.dashDur);
        const A = anchorTop(st.chain[i], t0, V()).add(V(0, 1, 0)), Bp = anchorTop(st.chain[i + 1], t0 + B.dashDur, V()).add(V(0, 1, 0));
        const ctl = st.vc.clone().multiplyScalar(2).sub(A.clone().add(Bp).multiplyScalar(0.5));
        const eu = u * 0.62 + ease(u) * 0.38, pos = bezier(A, ctl, Bp, eu, V());
        const ahead = bezier(A, ctl, Bp, Math.min(1, eu + 0.03), V()), dir = ahead.clone().sub(pos);
        if (dir.lengthSq() > 1e-6) dir.normalize(); else dir.copy(s.fwd);
        const elev = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
        st.gMode = 'dash'; const blend = ease(cl(u / 0.12)) * (1 - ease(cl((u - 0.88) / 0.12)));
        body(G, pos, Math.atan2(dir.x, dir.z), (Math.PI / 2 - elev) * 0.88 * blend, Math.sin(t * 13) * 0.35 * blend, true);
        poseState(`dash${i}:${u < 0.38 ? 0 : u < 0.62 ? 1 : 2}`, u < 0.38 ? P.lean : u < 0.62 ? [P.punchR, P.punchL, P.kickR, P.palm, P.slashSide, P.punchR, P.kickHigh][i % 7] : P.air);
      } else if (t < B.launch) {
        st.gMode = 'perch'; const p = anchorTop(st.chain[B.dashes], t, tmp); body(G, p, yawTo(p, O), 0, 0, false);
        poseState('perch', P.cross);
      } else if (t < B.land) {
        const u = cl((t - B.launch) / (B.land - B.launch));
        const from = anchorTop(st.chain[B.dashes], B.launch, tmp), to = meteorTop(B.land, tmp2);
        const p = tmp.copy(from).lerp(to, u < 0.5 ? easeIn(u * 2) * 0.5 : 0.5 + easeOut((u - 0.5) * 2) * 0.5); p.y += Math.sin(u * Math.PI) * 3;
        const dir = tmp3.copy(to).sub(from).normalize(), elev = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
        st.gMode = 'rocket'; body(G, p.add(V(0, 1, 0)), yawTo(from, to) || 0, (Math.PI / 2 - elev) * 0.75, 0, true);
        poseState('rocket', P.dive);
      } else if (t < B.boom) {
        st.gMode = 'ride'; const p = meteorTop(t, tmp);
        body(G, p, yawTo(p, O) + Math.PI * 0.25, 0, 0, false);
        if (t < B.punch) poseState('ride', P.cross);
        else poseState('punch', P.slam);
        if (t >= B.punch) kit.tilt(G, 0.35);
      } else if (t < B.calm) {
        const u = cl((t - B.boom) / (B.calm - B.boom));
        const p0 = meteorTop(B.boom, tmp), end = st.gEnd, mid = tmp2.copy(p0).lerp(end, 0.5).setY(p0.y + 6);
        const pos = bezier(p0, mid, end, ease(u), V());
        st.gMode = 'fling'; body(G, pos.setY(Math.max(0, pos.y)), yawTo(pos, O), (1 - ease(u)) * 4.4, 0, false);
        poseState('fling', P.airSpread);
        if (u > 0.9) poseState('land', P.land);
      } else {
        st.gMode = 'done'; body(G, st.gEnd, yawTo(st.gEnd, O), 0, 0, false); poseState('stand', P.stand);
      }
      // smoothed centre + direction for the tracking camera
      st.gc.lerp(tmp.copy(G.pos).setY(G.pos.y + 1), 1 - Math.exp(-dt * 30));
      if (dt > 0) { const v = tmp.copy(G.pos).sub(prev).divideScalar(dt); if (v.length() > 6) st.gdir.lerp(v.normalize(), 1 - Math.exp(-dt * 14)); else st.gdir.lerp(tmp2.copy(O).sub(G.pos).setY(0).normalize(), 1 - Math.exp(-dt * 3)); st.gdir.normalize(); }
    }
    kit.tick(t, dt);

    // ================================================================== HỒI I — LỐC XOÁY TÂM LINH & BÀN ĐẠP ĐÁ BAY
    s.at(0, () => {
      s.pose(s.v, P.bound); s.pose(tatz, P.float); s.pose(garou, P.ready);
      for (const p of [tatz, garou]) if (!p.root.visible) { s.show(p, true); }
      s.place(tatz, st.tBase, O); s.place(garou, st.g0, O);
      kit.raiseHair(tatz);
      g.callout('HỒI I · LỐC XOÁY TÂM LINH', 'Đá tảng thành bậc thang giữa bầu trời', 'ult', side);
      s.sfx.voidHum(3); s.sfx.riser(1.0, 90, 900, 'sine', 0.12);
      s.vfx.glyph(tatz.pos.clone().setY(0.08), 3.4, 0x6dffc4, 'wave', 3.2, { spin: 0.5 });
      s.vfx.shock(tatz.pos.clone().setY(tatz.pos.y + 1), 5, 0x6dffc4, 0.7, { r0: 0.6 });
      s.vfx.particles({ at: tatz.pos.clone().setY(0.2), n: full ? 220 : 90, spread: 'up', speed: 9, life: 1.4, colors: [0xffffff, 0x6dffc4], size: 0.12, gravity: -2 });
      s.g.post.bloomBoost = Math.max(s.g.post.bloomBoost, 0.5);
      s.low(() => tatz.pos, 8, 0.5, 46, 0.0);
    });
    if (s.c === tatz) s.at(0.3, () => s.say('Đứng yên. Tôi sẽ nén cả mặt đất quanh cậu.'));
    s.every(0.1, 1.0, 0.07, () => { s.g.fx.chargeIn(tatz.pos.clone().setY(tatz.pos.y + 1.1), 0x6dffc4, 2, 2.2); });
    s.at(0.9, () => { s.orbit(() => O.clone().setY(3), 15, 5, 0.3, 0.5, 56, 0.45); });
    s.at(B.squeeze, () => {
      arm('squeeze', P.castOne); s.pose(s.v, P.float);
      s.flash(0.25); s.shake(0.55); s.sfx.rumble(2.4, 0.5); s.sfx.stone(); s.sfx.crack();
      s.vfx.glyph(O.clone().setY(0.08), 9.5, 0x6dffc4, 'rune', 7, { spin: 0.7 });
      s.vfx.shock(O.clone().setY(0.1), 15, 0x6dffc4, 0.9, { ground: true });
      s.vfx.crater(O, 7, 0x1a120c);
      for (let k = 0; k < 10; k++) {
        const r = kit.rocks.rocks[k < 5 ? k : 10 + k], site = r.site;
        s.g.world.tint(site.x, site.z, 3.2, 0x1a120c, 1, 0.012); s.g.fx.dustPuff(site.clone(), 6, 0xb8a890, 1.5);
        if (k % 3 === 0) s.g.world.deform(site.x, site.z, 3.6, 0.8, 7, 'dent');
      }
      s.vfx.particles({ at: O.clone().setY(0.4), n: full ? 320 : 120, spread: 'disc', speed: 14, life: 1.1, colors: [0xcfc2a8, 0x6dffc4], size: 0.16, swirl: 3, gravity: 3 });
    });
    s.at(1.5, () => { s.cam({ pos: () => st.gc.clone().add(V(0, 2.2, 0)).addScaledVector(s.fwd, -6).addScaledVector(s.right, 3.2).setY(2.6), look: () => st.gc.clone().lerp(st.vc, 0.35), fov: 50, blend: 0.4 }); });
    // Garuo draws the two fists: Lưu Thủy Nham Toái Quyền (blue) → Toàn Phong Thiết Trảm Quyền (red)
    s.at(B.arcs, () => {
      s.pose(garou, P.punchR); s.sfx.slash(0.8); s.sfx.stone();
      const at = garou.pos.clone().setY(garou.pos.y + 1.2).addScaledVector(s.fwd, 0.9), yaw = yawTo(garou.pos, O);
      s.vfx.crescent(at, yaw, -0.7, 2.1, 0x2ce8ff, 0x061a2a, 0.5, { pitch: 0.35, width: 0.16 });
      s.vfx.particles({ at, n: 60, speed: 7, life: 0.6, colors: [0xffffff, 0x2ce8ff], size: 0.1, spread: 'cone', dir: s.fwd.clone() });
      kit.trail(() => fist(true, tmp), 0x2ce8ff, 0x0a3a66, 0.7, 5.2, 40);
      if (s.c === garou) s.say('Hahaha — cô cho tôi mượn bậc thang nhé!');
    });
    s.at(B.arcs + 0.28, () => {
      s.pose(garou, P.punchL); s.sfx.slash(1.3);
      const at = garou.pos.clone().setY(garou.pos.y + 1.2).addScaledVector(s.fwd, 0.9), yaw = yawTo(garou.pos, O);
      s.vfx.crescent(at, yaw, 0.7, 2.4, 0xff2e58, 0x2a0610, 0.5, { pitch: -0.25, width: 0.16 });
      s.vfx.particles({ at, n: 60, speed: 8, life: 0.6, colors: [0xffffff, 0xff2e58], size: 0.1, spread: 'cone', dir: s.fwd.clone() });
      kit.trail(() => fist(false, tmp), 0xff2e58, 0x5a0a1a, 0.7, 5.0, 40);
    });
    // stair hops — every landing is on a stone that the vortex is actually carrying
    for (let k = 0; k < B.hops; k++) {
      const land = B.hopStart + B.hopDur * (k + 1);
      s.at(land, () => {
        st.hopLanded = k;
        const top = anchorTop(k, land, V());
        kit.rocks.pulse(k, 1); s.pose(garou, P.land); st.lastPose = `land${k}`;
        s.vfx.shock(top, 2.2, 0x6dffc4, 0.38, { flat: true });
        s.vfx.particles({ at: top, n: 28, speed: 6, life: 0.55, colors: [0xffffff, 0x6dffc4], size: 0.1, spread: 'disc', gravity: 6 });
        s.sfx.stone(); audio.martialHit('light'); s.shake(0.18); s.afterimage(garou, 0x6dffc4, 0.3);
        if (k < B.hops - 1) { s.pose(tatz, k % 2 ? P.castOne : P.point); st.lastPose = ''; }
      });
    }
    s.at(B.hopStart + 0.01, () => { arm('lend', P.cast); });
    s.at(2.6, () => { tracker(6.2, 3.4, 2.2, 52, 0.18, 0.35); });

    // ================================================================== HỒI II — GIA TỐC TÂM LINH & LIÊN HOÀN QUYỀN VŨ TRỤ
    s.at(B.ignite, () => {
      kit.igniteGalaxy(garou);
      g.callout('HỒI II · LIÊN HOÀN QUYỀN VŨ TRỤ', 'Cosmic Fear Mode · Giao Long Quyền 360°', 'ult', side);
      s.flash(0.9); s.stop(0.1); s.shake(0.6); s.slow(0.35, 0.28);
      audio.evolve(); s.sfx.shimmer(1.4, 2400); s.sfx.boom(0.8);
      s.vfx.shock(garou.pos.clone().setY(garou.pos.y + 1), 7, 0xb35cff, 0.6, { r0: 0.5 });
      s.vfx.particles({ at: garou.pos.clone().setY(garou.pos.y + 1), n: full ? 420 : 160, spread: 'sphere', speed: 13, life: 1.1, colors: [0xffffff, 0xb35cff], size: 0.12 });
      kit.trail(() => garou.pos.clone().setY(garou.pos.y + 1.0), 0xb35cff, 0x2a1470, 1.1, B.dashDur * B.dashes + 0.6, 46, { r: 0.55, phase: 0, speed: 22 });
      if (full) kit.trail(() => garou.pos.clone().setY(garou.pos.y + 1.0), 0x2ce8ff, 0xff2e58, 0.8, B.dashDur * B.dashes + 0.6, 46, { r: 0.55, phase: Math.PI, speed: 22 });
      kit.trail(() => fist(true, V()), 0x2ce8ff, 0x0a3a66, 0.6, B.dashDur * B.dashes + 0.6, 36);
      kit.trail(() => fist(false, V()), 0xff2e58, 0x5a0a1a, 0.6, B.dashDur * B.dashes + 0.6, 36);
      tracker(5, 2.5, 1.5, 54, 0.12, 0.45);
      s.vfx.dome(O, 15, 0x6dffc4, 0x050a10, 4.2, 'star', { grow: 0.3, opacity: 0.18 });
    });
    // per-dash events (departure push / strike) are derived from the dash clock
    for (let i = 0; i < B.dashes; i++) {
      const t0 = dashStart(i);
      s.at(t0, () => {
        const from = anchorTop(st.chain[i], t0, V());
        kit.rocks.pulse(st.chain[i], 1); st.pulse = 0.6;
        s.pose(tatz, i % 2 ? P.castOne : P.point); st.lastPose = '';
        s.vfx.shock(from, 2.6, 0x6dffc4, 0.28, { r0: 0.4 });
        s.vfx.beam(tatz.pos.clone().setY(tatz.pos.y + 1.4), from, 0.1, 0xb8ffe6, 0x0a3a28, 0.2, { style: 'light' });
        const d = st.gdir.clone();
        for (let k = 0; k < 7; k++) kit.streaks.spawn(from.clone().add(V((Math.random() - 0.5) * 0.7, 1 + (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7)), d, 3.5 + Math.random() * 2, 3, 0.26, 0.1);
        s.sfx.whoosh(0.22, 3200, 0.3); s.shake(0.12);
        if (i === 0 || i === 6) s.sfx.riser(0.35, 300, 2400, 'triangle', 0.08);
      });
      s.at(t0 + B.dashDur * 0.5, () => {
        st.strikes++;
        const c = st.vc.clone();
        kit.streaks.burst(c, full ? 30 : 14, 1.0, 3.2, 8, 0.34);
        kit.rocks.pulseNear(c, 4, 0.9); st.pulse = 1; s.v.root.rotation.y += 0.8;
        const colA = [0x2ce8ff, 0xff2e58, 0xb35cff][i % 3], colB = [0x061a2a, 0x2a0610, 0x160a30][i % 3];
        s.vfx.crescent(c, Math.random() * TAU, Math.random() * TAU, 2.6, colA, colB, 0.3, { pitch: (Math.random() - 0.5) * 2.2, width: 0.12 });
        if (i % 2 === 0) s.vfx.shock(c, 4.6, colA, 0.26, { r0: 0.4 });
        s.vfx.particles({ at: c, n: 36, speed: 11, life: 0.5, colors: [0xffffff, colA], size: 0.1, spread: 'sphere' });
        s.hit(0.045, { sfx: i % 3 === 2 ? 'heavy' : 'light', power: 0.7 });
        audio.martialHit(i % 3 === 2 ? 'heavy' : 'light'); s.shake(0.3);
        s.g.post.shockAt(c.clone(), 0.28, 1.2, 0.3);
        if (i % 4 === 3) s.stop(0.05);
      });
    }
    // the hundred-fist flurry: dense line spray while Garuo crosses the target
    s.every(B.ignite + 0.05, DASH_END, 0.03, () => {
      const u = ((s.t - B.ignite) % B.dashDur) / B.dashDur;
      if (Math.abs(u - 0.5) < 0.2) kit.streaks.burst(st.vc, full ? 7 : 3, 0.6, 2.2, 5, 0.26);
    });
    if (full) s.every(B.ignite + 0.1, DASH_END, 0.1, () => { if (st.gMode === 'dash') s.afterimage(garou, [0x2ce8ff, 0xff2e58, 0xb35cff][st.strikes % 3], 0.22); });
    // dynamic tracking camera: one angle family per beat of the dash chain
    s.at(4.0, () => s.orbit(() => st.vc.clone(), 6.8, 2.4, 0.0, 1.9, 52, 0.16));
    s.at(4.85, () => s.low(() => O.clone().setY(st.vy), 7.5, 0.9, 46, 0.14));
    s.at(5.45, () => tracker(3.6, 1.3, 0.7, 38, 0.1, 0.5));
    s.at(6.0, () => s.top(() => st.vc.clone(), 15, 56, 0.2));
    s.at(DASH_END, () => { s.flash(0.4); kit.rocks.pulse(st.chain[B.dashes], 1); audio.martialHit('heavy'); s.shake(0.4); });

    // ================================================================== HỒI III — THIÊN THẠCH TRỌNG LỰC & CÚ ĐẤM HẠT NHÂN
    s.at(B.act3, () => {
      arm('lift', P.cast); st.lastPose = '';
      g.callout('HỒI III · THIÊN THẠCH TRỌNG LỰC', 'Cú đấm Hạt Nhân xuyên lõi đá', 'ult', side);
      s.slow(0.5, 0.4); s.sfx.riser(1.4, 70, 1200, 'sawtooth', 0.14); s.sfx.voidHum(3.4); s.grade(0x7dffd0, 0.28);
      s.vfx.shock(tatz.pos.clone().setY(tatz.pos.y + 1), 9, 0x6dffc4, 0.8, { r0: 0.8 });
      s.cam({ pos: () => tatz.pos.clone().addScaledVector(s.right, 4.4).addScaledVector(s.fwd, -5).setY(0.9), look: () => tatz.pos.clone().add(V(0, 9, 0)), fov: 60, blend: 0.22 });
    });
    s.at(B.meteor, () => {
      kit.showMeteor(true); kit.placeMeteor(V(O.x, Y_SPAWN, O.z), 0, 0);
      s.sfx.thunder(1.2); s.sfx.rumble(3, 0.4);
      s.wide(() => V(O.x, meteorY(s.t) * 0.5 + 2, O.z), 50, 8, 0.8, 62, 0.35);
    });
    s.span(B.meteor, B.punch, () => { kit.placeMeteor(V(O.x, meteorY(s.t), O.z), 0, 0, 0); });
    s.every(B.meteor, B.touch, full ? 0.1 : 0.2, () => {
      const c = V(O.x, meteorY(s.t), O.z);
      s.vfx.particles({ at: c.clone().add(V(0, R_MET * 0.6, 0)), n: 26, spread: 'cone', dir: V(0, 1, 0), cone: 0.9, speed: 16, life: 0.7, colors: [0xffffff, 0x6dffc4], size: 0.2, drag: 2 });
    });
    // Garuo is pushed up onto the meteor by Tatzumaki's psychic force
    s.at(B.launch, () => {
      const from = anchorTop(st.chain[B.dashes], B.launch, V());
      s.pose(tatz, P.point); st.lastPose = '';
      s.vfx.beam(tatz.pos.clone().setY(tatz.pos.y + 1.4), from, 0.18, 0xdcfff0, 0x0a3a28, 0.3, { style: 'light' });
      s.vfx.shock(from, 4.2, 0x6dffc4, 0.4, { r0: 0.4 }); kit.rocks.pulse(st.chain[B.dashes], 1);
      s.sfx.whoosh(0.5, 2600, 0.4); s.sfx.beam(0.5, 220); s.shake(0.5);
      kit.trail(() => garou.pos.clone().setY(garou.pos.y + 1.0), 0x6dffc4, 0x0a3a28, 1.2, 1.4, 34, { r: 0.4, phase: 0, speed: 18 });
      kit.trail(() => garou.pos.clone().setY(garou.pos.y + 1.0), 0xb35cff, 0x2a1470, 1.0, 1.4, 34, { r: 0.4, phase: Math.PI, speed: 18 });
      tracker(7, 3.5, -1.5, 56, 0.12, 0.2);
    });
    s.every(B.launch, B.land, 0.03, () => { kit.streaks.spawn(garou.pos.clone().setY(garou.pos.y + 1), V(0, -1, 0), 6, 3, 0.3, 0.12); });
    s.at(B.land, () => {
      s.pose(garou, P.land); st.lastPose = 'landMet';
      const top = meteorTop(B.land, V());
      s.vfx.shock(top, 5, 0xb35cff, 0.45, { flat: true }); s.flash(0.35); s.shake(0.55); audio.martialHit('heavy'); s.sfx.stone();
      s.vfx.particles({ at: top, n: 70, speed: 9, life: 0.6, colors: [0xffffff, 0xb35cff], size: 0.12, spread: 'disc' });
      s.cam({ pos: () => V(O.x, meteorY(s.t) + R_MET, O.z).addScaledVector(s.right, 9).addScaledVector(s.fwd, -6).add(V(0, -0.5, 0)), look: () => garou.pos.clone().add(V(0, 0.4, 0)), fov: 52, blend: 0.18 });
    });
    s.at(B.land + 0.12, () => { s.pose(garou, P.cross); });
    // gravity squeeze: Tatzumaki crushes the field, the victim is driven into the stone
    s.at(8.2, () => {
      arm('crush', P.charge); st.lastPose = '';
      s.sfx.rumble(1.6, 0.5); s.vfx.dome(O, 13, 0x6dffc4, 0x061a10, 1.4, 'void', { grow: 0.3, opacity: 0.3 });
      s.vfx.glyph(O.clone().setY(0.08), 12, 0x6dffc4, 'void', 1.4, { spin: -1.2 });
      s.pose(s.v, P.hurt);
    });
    s.every(8.2, B.touch, 0.28, () => { s.vfx.shock(O.clone().setY(0.15), 2.0, 0x6dffc4, 0.5, { r0: 15, ground: true }); s.g.fx.dustPuff(O.clone().add(V((Math.random() - 0.5) * 8, 0, (Math.random() - 0.5) * 8)), 3, 0xb8a890, 1.3); });
    s.at(8.9, () => { s.g.world.deform(O.x, O.z, 5, 1.2, 4, 'dent'); s.pose(s.v, P.land); s.shake(0.4); s.sfx.crack();
      s.cam({ pos: () => V(O.x, meteorY(s.t) + R_MET, O.z).addScaledVector(s.right, 3.4).addScaledVector(s.fwd, -4).add(V(0, 0.3, 0)), look: () => garou.pos.clone().add(V(0, 1.0, 0)), fov: 40, blend: 0.25 }); });
    // Garuo gathers a nuclear fist on the crown of the falling stone
    s.span(8.7, B.punch, u => {
      if (Math.random() < 0.9) s.g.fx.chargeIn(fist(true, V()), 0xd9b8ff, 2, 2.4 * (1 - u) + 0.5);
      if (dt > 0 && Math.random() < 0.6) kit.streaks.spawn(fist(true, V()).add(V((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2)), V(0, 0, 0).set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), 1.4, 2, 0.25, 0.08);
    });
    s.at(8.75, () => { s.vfx.orb(() => fist(true, V()), 0.9, 0xffffff, 0xb35cff, 0.62, { style: 2, grow: 0.45 }); s.sfx.riser(0.6, 120, 2400, 'sawtooth', 0.13); });
    s.at(B.punch - 0.05, () => s.slow(0.3, 0.2));
    // THE PUNCH — Gamma Ray Burst straight down through the core
    s.at(B.punch, () => {
      s.stop(0.14); s.flash(1); s.g.post.impactFrame(0.09, 0xd9b8ff); s.shake(0.9);
      const from = fist(true, V()), to = V(O.x, 0, O.z), core = V(O.x, meteorY(s.t), O.z);
      s.vfx.beam(from, to, 0.7, 0xffffff, 0xd9b8ff, 0.8, { style: 'light' });
      s.vfx.beam(from.clone().setY(from.y + 3), to, 1.9, 0x6dffc4, 0x3a1a90, 0.9, { style: 'plasma' });
      s.vfx.beam(from.clone().setY(from.y + 6), to, 3.2, 0xb35cff, 0x0a0420, 0.75, { style: 'void', delay: 0.04 });
      s.vfx.shock(from, 7, 0xffffff, 0.45); s.vfx.shock(core, 12, 0xb35cff, 0.7);
      s.vfx.particles({ at: from, n: full ? 500 : 180, spread: 'cone', dir: V(0, -1, 0), cone: 0.35, speed: 34, life: 0.9, colors: [0xffffff, 0xb35cff], size: 0.14 });
      s.sfx.beam(1.1, 70); s.sfx.boom(1.2); s.sfx.thunder(0.8); audio.martialHit('huge');
      s.g.fx.light(core, 0xc9a8ff, 9, 0.6, 30);
      s.cam({ pos: () => V(O.x, meteorY(s.t) + R_MET, O.z).addScaledVector(s.right, 4.6).addScaledVector(s.fwd, -5).add(V(0, -3.8, 0)), look: () => V(O.x, meteorY(s.t) + 1, O.z), fov: 46, blend: 0.05 });
    });
    // the stone cracks from the inside and leaks cosmic light
    s.span(B.punch, B.boom, () => {
      const k = cl((s.t - B.punch) / (B.boom - B.punch)), c = V(O.x, meteorY(s.t), O.z);
      kit.placeMeteor(c, k * k, k, 0.1 + 0.5 * k * k);
      kit.rocks.uCrack.value = k;
      if (s.t > B.touch && s.t < B.touch + 0.4) s.v.pos.y = 0;
    });
    s.every(B.punch + 0.1, B.boom, 0.07, i => {
      const c = V(O.x, meteorY(s.t), O.z), d = V(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize();
      s.vfx.beam(c, c.clone().addScaledVector(d, R_MET * 1.8), 0.28, i % 2 ? 0x6dffc4 : 0xb35cff, 0x0a1a10, 0.2, { style: 'light' });
      kit.streaks.spawn(c.clone().addScaledVector(d, R_MET * 0.6), d, 5, (i % 2 ? 3 : 2) as 2 | 3, 0.3, 0.14);
    });
    s.at(B.touch, () => {
      s.shake(0.7); s.sfx.crack(); s.sfx.stone(); s.g.fx.landing(O.clone(), 1.2);
      s.g.world.deform(O.x, O.z, 6, 1.4, 5, 'dent'); s.vfx.crater(O, 9, 0x101018);
      s.vfx.shock(O.clone().setY(0.1), 12, 0x6dffc4, 0.5, { ground: true });
    });
    s.at(B.boom - 0.35, () => {
      s.sfx.riser(0.5, 60, 3000, 'sawtooth', 0.16); s.slow(0.35, 0.3);
      s.wide(() => O.clone().setY(8), 38, 15, 0.9, 62, 0.25);
    });

    // ---- DETONATION: the stone becomes a psychic thermonuclear bomb
    s.at(B.boom, () => {
      const c = V(O.x, meteorY(s.t), O.z);
      st.blasted = true; s.v.pos.y = 0;
      kit.detonate(c, s.t);
      s.flash(1); s.stop(0.2); s.g.post.impactFrame(0.12, 0xb8ffe0); s.shake(1); s.grade(0xcaffea, 0.4);
      s.sfx.boom(2.8); s.sfx.crack(); s.sfx.thunder(1.4); s.sfx.shimmer(1.8, 1200); s.sfx.rumble(3, 0.7);
      s.g.post.shockAt(O.clone().setY(0.5), 1.0, 0.9, 1.0); s.g.post.bloomBoost = Math.max(s.g.post.bloomBoost, 1.2);
      s.vfx.dome(O, 40, 0x58ffb4, 0x1a0a3a, 2.0, 'void', { grow: 0.12, opacity: 0.5 });
      s.vfx.shock(c, 40, 0xffffff, 0.9); s.vfx.shock(c, 26, 0xb35cff, 1.1, { delay: 0.1 });
      s.vfx.shock(O.clone().setY(0.1), 48, 0x58ffb4, 1.3, { ground: true }); s.vfx.shock(O.clone().setY(0.1), 32, 0xb35cff, 1.0, { ground: true, delay: 0.18 });
      s.vfx.pillar(O.clone(), 6, 70, 0xffffff, 0x58ffb4, 1.7, 'plasma'); s.vfx.pillar(O.clone(), 3.4, 95, 0xe2c8ff, 0xa24dff, 1.9, 'spiral', 0.1);
      s.vfx.crater(O, 14, 0x08060c);
      s.vfx.particles({ at: c, n: full ? 800 : 300, spread: 'sphere', speed: 40, life: 1.9, colors: [0xffffff, 0x58ffb4], size: 0.18, drag: 1.1, gravity: 8 });
      s.vfx.particles({ at: c, n: full ? 600 : 220, spread: 'disc', speed: 30, life: 1.7, colors: [0xe2c8ff, 0xa24dff], size: 0.16, drag: 0.9, swirl: 1.5 });
      s.g.world.deform(O.x, O.z, 17, 2.8, 5, 'dent'); s.g.world.deform(O.x, O.z, 30, 1.0, 4, 'ring'); s.g.world.deform(O.x, O.z, 44, 0.6, 4, 'ring');
      s.g.world.tint(O.x, O.z, 36, 0x08060a, 1, 0.01); s.g.world.tint(O.x, O.z, 22, 0x58ffb4, 0.9, 0.03); s.g.world.blast(O.clone().setY(1), 36, 16);
      s.g.fx.light(c, 0xb8ffe0, 12, 0.9, 50);
      s.pose(tatz, P.armsWide); st.lastPose = '';
      s.wide(() => O.clone().setY(5), 36, 14, 0.9, 64, 0.08);
      s.finish({ kb: 22, up: 17, dir: s.fwd.clone() });
    });
    // after-blast: ground keeps breaking, the arena burns out
    s.every(B.boom + 0.15, 10.9, 0.2, i => {
      const a = i * 2.39996, r = 6 + (i * 5.7) % 24, p = V(O.x + Math.cos(a) * r, 0, O.z + Math.sin(a) * r);
      s.g.fx.dustPuff(p, 6, 0x6a6a78, 2); s.g.fx.crack(p, 3 + (i % 3), i % 2 ? 0x58ffb4 : 0xa24dff);
      if (full && i % 2 === 0) s.g.fx.bolt(p.clone().add(V(0, 14, 0)), p, i % 4 ? 0x58ffb4 : 0xc9a8ff, 0.3, 0.7, 0.07, false);
      if (i % 3 === 0) s.sfx.stone();
    });
    s.at(10.3, () => s.grade(0xffffff, 0));
    s.at(10.45, () => s.orbit(() => O.clone().setY(7), 34, 18, 0.9, 0.35, 60, 0.7));
    s.at(10.7, () => { s.pose(tatz, P.float); });
    s.at(11.0, () => { s.pose(tatz, P.stand); s.pose(garou, P.land); s.sfx.stone(); s.shake(0.2); });
    s.at(11.3, () => { s.pose(garou, P.stand); });
  },
};
