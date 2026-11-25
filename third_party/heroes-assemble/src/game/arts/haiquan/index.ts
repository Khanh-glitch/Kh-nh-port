import * as THREE from 'three';
import type { Player } from '../../player';
import { merge, torso, L_STAND, L_AIR, L_TUCK, L_STANCE, A_HIGH_R, A_GUARD_L, A_BACK_L, A_CROSSED_IDLE } from '../../poses';
import type { Pose } from '../../rig';
import { P, type ArtScene, type TeamArtDef } from '../director';
import { lerp, ease, easeIn, easeOut, bezier, hush } from '../kit';
import { hand, stageFloor } from '../blocking';
import { spawnRift } from '../lienHop/fx';
import { Bag, HaiQuanStage, RingLattice, GoldenPalm, HakiStar, NebulaStream, GalaxyColumn, BlastDome, GodRays, Aura, JusticeCloak, V, seg } from './fx';

/**
 * LIÊN HỢP · HẢI QUÂN HUYỀN THOẠI — "Thiên Địa Nghiền Nát"          Garb (thietquyen) × Senguko (kimquang)
 *
 *  I.   CÔNG LÝ TỐI CAO     0.0 – 3.6   the floor splits and becomes a golden naval sigil; a Haki galaxy swallows the sky;
 *                                       Justice coats billow; Senguko ignites in 24K gold and fires dozens of sonic rings that cage the target
 *  II.  ẤN CHƯỞNG × SAO     3.6 – 8.0   slow motion. Senguko claps, pushes up: a colossal golden palm unfurls inside a mandala in the clouds.
 *                                       Garb leaps to the galaxy's zenith and drinks the nebula into his fist: a blood-red Haki star cracks space
 *  III. THIÊN ĐỊA NGHIỀN NÁT 8.0 – 11.8 Galaxy Impact pierces the palm's back, palm + star slam the sigil, the floor shatters into
 *                                       falling slabs and a gold × red-black interference dome sweeps the arena
 */
const DUR = 11.8, IMPACT = 8.75, PUNCH = 8.0, STRIKE = 8.2;
const PALM_S = 3.6;

/** scene-time → simulation rate: slow-motion for the summoning, a held breath before the punch, a heartbeat at the impact */
function rate(t: number) {
  if (t < 3.3) return 1;
  if (t < 3.7) return lerp(1, .6, seg(t, 3.3, 3.7));
  if (t < 7.0) return .6;
  if (t < 7.5) return lerp(.6, .38, seg(t, 7.0, 7.5));
  if (t < 7.95) return .38;
  if (t < 8.2) return lerp(.38, 1, seg(t, 7.95, 8.2));
  if (t < IMPACT) return 1;
  if (t < 8.9) return .25;
  if (t < 10.3) return lerp(.5, .8, seg(t, 8.9, 10.3));
  return 1;
}

// ------------------------------------------------------------------------------------------------ poses
const SEAL: Pose = merge(torso(0, .04), L_STAND, { armR: [-.65, .55, -.15], elbowR: [-1.5, 0, 0], armL: [-.65, -.55, .15], elbowL: [-1.5, 0, 0], head: [.08, 0, 0] });
const UPPALM: Pose = merge(torso(-.1, -.2), L_STANCE, A_HIGH_R, { armL: [-.25, -.35, .3], elbowL: [-1, 0, 0] });
const SEN_STAND: Pose = merge(torso(0, .02), L_STAND, A_CROSSED_IDLE);
const GAR_STAND: Pose = merge(torso(0, .1), L_STANCE, { armR: [-.75, .25, -.5], elbowR: [-1.05, 0, 0], handR: [.5, 0, -.25], armL: [-.75, -.25, .5], elbowL: [-1.05, 0, 0], handL: [.5, 0, .25] });
const LEAP: Pose = merge(torso(0, -.25), L_AIR, A_HIGH_R, A_GUARD_L);
const HANG: Pose = merge(torso(.3, -.1), L_TUCK, { armR: [-2.9, .3, -.3], elbowR: [-1.8, 0, 0], handR: [1.2, 0, 0] }, A_GUARD_L);
const FIST_DOWN: Pose = merge(torso(-.4, .5), L_AIR, { armR: [-2.95, 0, -.1], elbowR: [-.05, 0, 0], handR: [1.5, 0, 0] }, A_BACK_L);

const cast = (s: ArtScene): Player[] => [s.c, ...s.mates];
const who = (s: ArtScene, ids: string[]) => cast(s).find(p => ids.includes(p.char));

// ------------------------------------------------------------------------------------------------ cinematic rail
/** Camera key in the combo's own frame: v = [posF, posR, posU, lookF, lookR, lookU, fov, roll]; `cut` starts a new unblended segment. */
interface Key { t: number; v: number[]; cut?: boolean }
class Rail {
  constructor(private k: Key[]) {}
  sample(t: number, out: number[]) {
    const K = this.k; let j = 0;
    while (j + 1 < K.length && t >= K[j + 1].t) j++;
    const nextOk = j + 1 < K.length && !K[j + 1].cut, prevOk = j > 0 && !K[j].cut;
    for (let c = 0; c < 8; c++) {
      const a = K[j];
      if (!nextOk) { out[c] = a.v[c]; continue; }
      const b = K[j + 1], h = b.t - a.t, u = Math.min(1, Math.max(0, (t - a.t) / h));
      const ma = prevOk ? (b.v[c] - K[j - 1].v[c]) / (b.t - K[j - 1].t) : (b.v[c] - a.v[c]) / h;
      const nn = j + 2 < K.length && !K[j + 2].cut;
      const mb = nn ? (K[j + 2].v[c] - a.v[c]) / (K[j + 2].t - a.t) : (b.v[c] - a.v[c]) / h;
      const u2 = u * u, u3 = u2 * u;
      out[c] = (2 * u3 - 3 * u2 + 1) * a.v[c] + (u3 - 2 * u2 + u) * h * ma + (-2 * u3 + 3 * u2) * b.v[c] + (u3 - u2) * h * mb;
    }
    return out;
  }
}
const KEYS: Key[] = [
  { t: 0.0, v: [-19.5, 1.5, 1.2, -11, 0, 3.4, 50, 0] },
  { t: 1.0, v: [-20, 2.5, 3.5, -9, 0, 1.0, 48, .01] },
  { t: 1.9, v: [-27, -9, 18, -3, 0, 0, 56, 0] },
  { t: 2.8, v: [-9.0, -7.5, 1.4, -11, -3.6, 3.3, 40, -.02] },
  { t: 3.55, v: [-1.5, -10, 2.4, 0, 0, 3.0, 48, 0] },
  { t: 4.4, v: [-6.6, -6.2, .9, -11, -3.6, 3.6, 34, -.03] },
  { t: 5.5, v: [-5.5, -9.5, .9, -2, 0, 24, 56, 0] },
  { t: 6.5, v: [-13, 8.5, 1.2, -4, 0, 30, 62, .02] },
  { t: 7.3, v: [-9, 10, 22, 0, 0, 40, 58, 0] },
  { t: 7.9, v: [-4.5, 6.5, 40.5, 0, 0, 46, 34, -.03] },
  { t: 8.1, v: [.5, -5, 53, 0, 0, 30, 50, 0] },
  { t: STRIKE, cut: true, v: [-21, -15, 26, 0, 0, 25, 56, 0] },
  { t: 8.5, v: [-20, -14, 14, 0, 0, 12, 58, .02] },
  { t: IMPACT, cut: true, v: [-25, -13, 2.2, 0, 0, 5, 62, 0] },
  { t: 9.8, v: [-38, -22, 10, 0, 0, 9, 64, -.02] },
  { t: 11.0, v: [-47, -18, 18, 0, 0, 8, 62, 0] },
  { t: DUR, v: [-40, -8, 8, 0, 0, 10, 54, 0] },
];

// ------------------------------------------------------------------------------------------------ state
interface Fx {
  bag: Bag; stage: HaiQuanStage; rings: RingLattice; palm: GoldenPalm; star: HakiStar; neb: NebulaStream; col: GalaxyColumn;
  blast: BlastDome; rays: GodRays; auraS: Aura; auraG: Aura; cloakS: JusticeCloak; cloakG: JusticeCloak;
}
interface St {
  fx: Fx | null; gar: Player; sen: Player; O: THREE.Vector3; ax: THREE.Vector3; per: THREE.Vector3;
  senPos: THREE.Vector3; garPos: THREE.Vector3; landPos: THREE.Vector3; starAt: THREE.Vector3; pulseE: number; palmY: number; gust: number;
  mono: [number, number, number][];
}

function build(s: ArtScene, gar: Player, sen: Player): St {
  const g = s.g, O = s.origin.clone(), ax = s.fwd.clone().setY(0).normalize(), per = s.right.clone();
  const lim = g.world.limit - 1.6; let D = 11;
  const at = (f: number, r: number) => O.clone().addScaledVector(ax, f).addScaledVector(per, r);
  while (D > 6 && (at(-D, 3.6).length() > lim || at(-D, -3.6).length() > lim)) D -= .5;
  const st: St = {
    fx: null, gar, sen, O, ax, per, senPos: at(-D, -3.6), garPos: at(-D, 3.6), landPos: at(-D - 3, 5.5), starAt: V(), pulseE: 0, palmY: 27.5, gust: 1,
    mono: [[IMPACT, IMPACT + .05, 0], [IMPACT + .05, IMPACT + .1, 1]],
  };
  gar.root.rotation.order = 'YXZ';
  if (!g.headless) {
    const bag = new Bag(g.scene), full = s.full;
    const stage = new HaiQuanStage(g, O, bag, full);
    const palm = new GoldenPalm(g, bag); bag.add(palm.root);
    const star = new HakiStar(g, bag); bag.add(star.group);
    const fx: Fx = {
      bag, stage, palm, star,
      rings: new RingLattice(bag, full ? 30 : 16, 1.1, 3.0), neb: new NebulaStream(g, bag, full ? 900 : 380), col: new GalaxyColumn(g, bag), blast: new BlastDome(g, bag, full), rays: new GodRays(g, bag),
      auraS: new Aura(g, sen, 0), auraG: new Aura(g, gar, 1),
      cloakS: new JusticeCloak(bag, sen, 'gold', 2.15, .6, 1.3), cloakG: new JusticeCloak(bag, gar, 'red', 2.5, .72, 4.1),
    };
    palm.root.visible = false; star.group.visible = false;
    st.fx = fx;
    bag.onDispose(() => { fx.auraS.dispose(); fx.auraG.dispose(); stage.dispose(); });
  }
  s.onExit(() => {
    st.fx?.bag.dispose(); st.fx = null;
    gar.root.rotation.order = 'XYZ'; gar.root.rotation.x = 0;
    g.post.clearLienHop(); g.post.setMono(0); g.darkA = 0;
  });
  return st;
}

const W = (st: St, f: number, r: number, u: number) => st.O.clone().addScaledVector(st.ax, f).addScaledVector(st.per, r).setY(st.O.y + u);

/** Everything that depends on continuous scene time: heroes' motion, staging uniforms, props, cloth. */
function frame(s: ArtScene, st: St) {
  const t = s.t, g = s.g, dt = s.dt, { O, gar, sen } = st;
  // ---- Garb: crouch → leap to the galaxy → hang → dive behind the column → land
  const A = st.garPos.clone().setY(0), C = O.clone().setY(46), B = A.clone().lerp(C, .3).setY(33);
  const yaw = Math.atan2(st.ax.x, st.ax.z);
  let pitch = 0;
  if (t >= 5.3 && t < 7.4) {
    const u = seg(t, 5.3, 7.4), e = 1 - Math.pow(1 - u, 2.2);
    gar.pos.copy(bezier(A, B, C, e)); gar.yaw = yaw; gar.root.rotation.y = yaw; pitch = -.2 * Math.sin(u * Math.PI);
  } else if (t >= 7.4 && t < STRIKE) {
    gar.pos.copy(C).y += Math.sin(t * 5) * .12 - seg(t, PUNCH, STRIKE) * 6; gar.yaw = yaw; gar.root.rotation.y = yaw;
    pitch = t < PUNCH ? -.15 : lerp(-.15, 1.05, ease(seg(t, PUNCH, PUNCH + .15)));
  } else if (t >= STRIKE && t < 9.4) {
    const u = seg(t, STRIKE, 9.3), e = easeIn(u);
    gar.pos.set(lerp(O.x, st.landPos.x, e), lerp(40, 0, e), lerp(O.z, st.landPos.z, e)); gar.yaw = yaw; gar.root.rotation.y = yaw;
    pitch = lerp(1.05, 0, ease(seg(t, 9.15, 9.4)));
  }
  gar.root.rotation.x = pitch;
  // ---- victim stays caged on the sigil, then is crushed by the palm
  if (t < IMPACT) {
    s.v.pos.x = O.x; s.v.pos.z = O.z;
    s.v.pos.y = t < 6.4 ? 1.1 + Math.sin(t * 2.2) * .09 : lerp(1.1, .05, ease(seg(t, 6.4, STRIKE)));
  }
  // ---- palm path
  st.palmY = t < STRIKE ? lerp(27.5, 22, ease(seg(t, 6.0, STRIKE))) : lerp(22, 1.4, easeIn(seg(t, STRIKE, IMPACT)));
  st.gust = .8 + .3 * Math.sin(t * .9) + (t > IMPACT ? 2.2 * Math.exp(-(t - IMPACT) * 1.1) : 0) + (t > 5.3 && t < 7.4 ? .8 : 0);

  const fx = st.fx; if (!fx) return;
  const { stage, rings, palm, star, neb, col, blast, rays } = fx;
  // ---- stage
  stage.sky = ease(seg(t, .1, .8)) * (1 - ease(seg(t, 11.15, 11.8)));
  stage.goldH = ease(seg(t, 1, 2.5)) * (1 - seg(t, 10.8, 11.6));
  stage.floorA = ease(seg(t, 0, .3)) * (1 - ease(seg(t, 11.2, 11.65)));
  stage.crack = 1 - Math.pow(1 - seg(t, .05, 1.5), 2.4);
  stage.gold = ease(seg(t, .3, 1.4));
  stage.draw = ease(seg(t, .55, 2.5));
  stage.spin = t * .08;
  stage.grav = ease(seg(t, 2, 3)) * (1 - seg(t, 8.1, 8.75));
  stage.lock = ease(seg(t, 2.9, 3.2)) * (1 - seg(t, 8.5, 8.75));
  stage.pulse = Math.max(.25 + .15 * Math.sin(t * 7), st.pulseE); st.pulseE = Math.max(0, st.pulseE - dt * 1.6);
  stage.abyss = stage.floorA;
  stage.breakT = t >= IMPACT ? t - IMPACT : -1;
  stage.heat = ease(seg(t, IMPACT, IMPACT + .5)) * (1 - seg(t, 10.4, 11.6));
  stage.drain = ease(seg(t, 5.7, 7.5)) * (1 - ease(seg(t, IMPACT, IMPACT + .6)));
  stage.rift = t > 6.4 && t < IMPACT ? .8 : 0;
  stage.cloud = ease(seg(t, 4.2, 5.2)) * (1 - ease(seg(t, 9.6, 10.6)));
  stage.hole = 14 + 6 * ease(seg(t, 4.4, 6));
  stage.cloudGold = ease(seg(t, 4.3, 5.4)) * (1 - seg(t, 9, 10));
  stage.mandalaK = ease(seg(t, 4.3, 5.5)); stage.mandalaA = ease(seg(t, 4.3, 4.9)) * (1 - ease(seg(t, STRIKE, 8.5)));
  stage.hideArena(t >= .45 && t < 11.3);
  stage.shadows([gar.pos, sen.pos, s.v.pos]);

  // ---- Senguko's sonic rings
  rings.lock = stage.lock; rings.alpha = 1 - ease(seg(t, IMPACT - .05, IMPACT + .25));
  rings.update(t, [hand(sen, 'R'), hand(sen, 'L')], s.vpos(1.2));

  // ---- golden palm
  const pScale = PALM_S * ease(seg(t, 4.8, 6)) * (1 - ease(seg(t, IMPACT + .25, IMPACT + .9)));
  palm.root.visible = pScale > .05;
  if (palm.root.visible) {
    palm.root.position.set(O.x, st.palmY, O.z); palm.root.scale.setScalar(pScale);
    palm.root.rotation.set(Math.PI / 2 + .18, yaw, 0);
    palm.pose(ease(seg(t, 4.8, 6.4)), t, .35 + .55 * seg(t, 6, STRIKE) + (t > STRIKE ? 1.6 : 0));
    palm.root.position.y += Math.sin(t * 1.6) * .12 * (t < STRIKE ? 1 : 0);
  }
  rays.set(O, st.palmY - .6, 7.2, ease(seg(t, 5.6, 6.6)) * (1 - seg(t, STRIKE, STRIKE + .35)) * .3);

  // ---- Haki star
  const fist = hand(gar, 'R');
  const lead = lerp(46, st.palmY + 1.8, seg(t, PUNCH, STRIKE));
  if (t < PUNCH) st.starAt.copy(fist).y += lerp(.9, -.9, Math.max(0, pitch));
  else if (t < STRIKE) st.starAt.set(O.x, lead, O.z);
  else st.starAt.set(O.x, st.palmY + 1.8 + (t < IMPACT ? .3 : 0), O.z);
  const growK = ease(seg(t, 5.8, 7.4));
  const size = t < PUNCH ? lerp(.2, 1.5, growK) * (t > 7.4 ? lerp(1, .78, seg(t, 7.4, PUNCH)) : 1) : t < IMPACT ? lerp(1.2, 2.3, seg(t, PUNCH, IMPACT)) : lerp(2.3, 0, seg(t, IMPACT, IMPACT + .12));
  star.group.position.copy(st.starAt);
  star.set(size, .5 + .5 * growK + (t > 7.4 ? .6 * seg(t, 7.4, PUNCH) : 0) + (t > STRIKE ? .5 : 0), t);
  stage.fist.copy(st.starAt).sub(O); if (stage.fist.lengthSq() < 1) stage.fist.set(0, 1, 0);
  neb.set(seg(t, 5.7, 7.5), st.starAt);
  if (t > 5.7 && t < PUNCH) g.post.warpKey('hq-s', st.starAt, 0, 6, .55 * ease(seg(t, 5.7, 7.2)));

  // ---- Galaxy Impact column
  const top = V(O.x, Math.max(st.starAt.y + 3, 0), O.z);
  const head = t < STRIKE ? lerp(top.y, st.palmY + 1.7, seg(t, PUNCH, STRIKE)) : st.palmY + 1.7;
  const colTop = t < STRIKE ? V(O.x, 52, O.z) : V(O.x, lerp(52, 40, seg(t, STRIKE, IMPACT)) , O.z);
  const colR = t < PUNCH ? 0 : lerp(1.7, 2.5, seg(t, PUNCH, IMPACT)) * (t > IMPACT ? 1 + 2.2 * seg(t, IMPACT, IMPACT + .7) : 1);
  col.set(colTop, V(O.x, head, O.z), colR, t < PUNCH ? 0 : t < IMPACT ? 1 : 1 - seg(t, IMPACT, IMPACT + .8));

  // ---- blast dome
  blast.set(O, 3 + 62 * easeOut(seg(t, IMPACT, 10.4)), t >= IMPACT ? 1 - seg(t, 9.5, 10.7) : 0);

  // ---- auras and Justice coats
  const flick = .9 + .1 * Math.sin(t * 31);
  const fade = 1 - ease(seg(t, 10.6, 11.6));
  fx.auraS.update(ease(seg(t, 1, 2.2)) * (1.5 + .8 * seg(t, 3.7, 4.3) + .5 * Math.sin(t * 6)) * flick * fade * (t > 8.2 ? 1.3 : 1));
  fx.auraG.update(ease(seg(t, 1.4, 2.6)) * (1.5 + .9 * seg(t, 5.3, 6)) * flick * fade);
  fx.cloakS.step(dt, t, st.gust); fx.cloakG.step(dt, t, st.gust * (t > 5.3 && t < 9.4 ? 1.6 : 1));

  // ---- space lens, screen mono frames, scene grade
  let mono = 0, inv = 0; for (const [a, b, i] of st.mono) if (t >= a && t < b) { mono = 1; inv = i; }
  g.post.setMono(mono, inv);
  stage.sync();
}

export const haiquan: TeamArtDef = {
  id: 'haiquan', name: 'LIÊN HỢP · HẢI QUÂN HUYỀN THOẠI', vi: 'Công Lý Tối Cao — Ấn Chưởng Đại Phật × Galaxy Impact — Thiên Địa Nghiền Nát', style: 'power',
  desc: 'Garb + Senguko: Đại Trận Đồ Hoàng Kim khóa mục tiêu → Pháp Ấn Bàn Tay Vàng 24K và Ngôi Sao Bá Vương → cột Galaxy xuyên ấn chưởng, nghiền nát chiến trường.',
  members: [['thietquyen'], ['kimquang']],
  trigger: { kind: 'rush', range: 20, speed: 38 }, dmg: 190, dur: DUR, col: [0xffcf5a, 0xff2a3a, 0x050008], authoredFinish: true,
  sceneStep: (t, dt) => dt * rate(t),
  motif: { notes: [0, 7, 12, 15, 19, 24], base: 98, type: 'sawtooth' },
  script(s) {
    const g = s.g, t = s.t, side = s.c === g.player ? 'p' : 'b';
    const gar = who(s, ['thietquyen']) ?? s.c, sen = who(s, ['kimquang']) ?? s.c;
    let st = s.vars.st as St | undefined;

    // =============================================================================== I · CÔNG LÝ TỐI CAO
    s.at(0, () => {
      st = s.vars.st = build(s, gar, sen);
      const S = st!;
      for (const [p, at] of [[sen, S.senPos], [gar, S.garPos]] as const) { if (!p.root.visible) s.show(p, true); s.place(p, at, S.O); p.pos.y = 0; }
      s.pose(sen, SEN_STAND, true); s.pose(gar, GAR_STAND, true); s.pose(s.v, P.bound, true);
      hush(s, 0xffc060, .22); g.darkA = .3;
      g.callout('CÔNG LÝ TỐI CAO', 'Mặt đất nứt toạc — Đại Trận Đồ Hải Quân Hoàng Kim khóa chặt chiến trường', 'ult', side);
      s.sfx.gong(98); s.sfx.riser(1.8, 70, 520, 'sawtooth', .13); s.sfx.voidHum(3);
      const rail = new Rail(KEYS), cur: number[] = new Array(8).fill(0); let ct = -1;
      const sample = () => { if (ct !== s.t) { rail.sample(s.t, cur); ct = s.t; } return cur; };
      const jit = (k: number) => (Math.sin(s.t * 1.7 + k) + Math.sin(s.t * 2.9 + k * 2.1) * .6) * .035;
      s.cam({
        pos: () => { const c = sample(); return W(S, c[0] + jit(1), c[1] + jit(2), c[2] + jit(3) * .6); },
        look: () => { const c = sample(); return W(S, c[3], c[4], c[5]); },
        fov: () => sample()[6], roll: () => sample()[7], blend: 0,
      });
    });
    if (!st) return;
    const S = st;
    frame(s, S);

    s.at(.05, () => {
      s.flash(.6); s.shake(.9); s.sfx.crack(); s.sfx.boom(1.5); S.pulseE = 1;
      s.vfx.shock(stageFloor(S.O), 62, 0xffcf5a, 1.5, { ground: true }); s.vfx.shock(stageFloor(S.O), 40, 0xff2a3a, 1.2, { ground: true, delay: .12 });
      g.post.shockAt(S.O.clone().setY(1), .9, 1, .8);
      for (let i = 0; i < 9; i++) { const a = i * 0.7 + .3, r = 3 + i * 3.2; g.fx.crack(S.O.clone().add(V(Math.cos(a) * r, .05, Math.sin(a) * r)), 5 + (i % 3) * 2, i % 2 ? 0xffcf5a : 0xff3a1a); }
    });
    s.at(.7, () => g.say2(sen, 'Công lý… phải được thực thi.'));
    s.at(1.0, () => {
      s.sfx.shimmer(1.8, 1700); s.sfx.chord([0, 7, 12, 19], 196, 2, 'sine', .06);
      s.vfx.particles({ at: sen.pos.clone().setY(.2), n: 160, spread: 'up', speed: 9, life: 1.8, colors: [0xffe08a, 0xffa820], gravity: -3, size: .13 });
      g.fx.light(sen.pos.clone().setY(1.5), 0xffc850, 6, 1.4, 12);
      s.vfx.glyph(stageFloor(sen.pos), 4.2, 0xffcf5a, 'star', 3.6, { spin: .6 });
    });
    s.at(1.5, () => {
      g.say2(gar, 'Biển cả này… không dung kẻ ác.');
      s.sfx.rumble(2, .5); s.vfx.glyph(stageFloor(gar.pos), 4.2, 0xff2a3a, 'cut', 3.6, { spin: -.6 });
      s.vfx.particles({ at: gar.pos.clone().setY(1.2), n: 140, spread: 'implode', radius: 3.4, life: 1, colors: [0xff4050, 0x300008], size: .12 });
    });
    s.every(.3, 3.5, .16, i => {
      const gp = gar.pos.clone().setY(1.3), a = i * 2.1;
      g.fx.bolt(gp, gp.clone().add(V(Math.cos(a) * 2.2, .6 + (i % 4) * .7, Math.sin(a) * 2.2)), i % 2 ? 0xff2a3a : 0x5a0010, .14, .6, .045, false);
      if (i % 3 === 0) g.fx.sparks(sen.pos.clone().setY(1.2 + (i % 5) * .15), 4, 0xffd870, 6);
    });
    s.every(1.1, 3.1, .21, i => {
      s.pose(sen, i % 2 ? P.palm : P.punchR, true); s.sfx.sonic(.35);
      g.fx.ring(hand(sen, i % 2 ? 'L' : 'R'), 1.1, 0xffd870, .3, undefined, false);
    });
    s.at(2.9, () => {
      s.flash(.45); s.stop(.06); s.shake(.5); S.pulseE = 1; s.sfx.click(); s.sfx.bell(784, 1.6); s.sfx.boom(.7);
      s.vfx.shock(s.vpos(1.2), 7, 0xffd870, .6, { r0: 1 }); s.vfx.shock(stageFloor(S.O), 16, 0xffcf5a, .8, { ground: true });
      g.post.shockAt(s.vpos(1.2), .8, 1.2, .6);
      s.vfx.glyph(stageFloor(S.O), 9, 0xffe08a, 'grid', 3, { spin: -.3 });
    });
    s.every(2, 3.5, .28, () => { s.hit(.02, { sfx: 'light', power: .35 }); g.fx.sparks(s.vpos(1.2), 5, 0xffe08a, 6); });
    s.at(3.0, () => { s.pose(s.v, P.hurt); });

    // =============================================================================== II · ẤN CHƯỞNG × NGÔI SAO BÁ VƯƠNG
    s.at(3.7, () => {
      g.callout('ẤN CHƯỞNG ĐẠI PHẬT CHE TRỜI', 'Senguko chắp tay — Pháp Ấn Bàn Tay Hoàng Kim hiện giữa tầng mây', 'ult', side);
      s.pose(sen, SEAL); s.sfx.choir(98, 3.4); s.sfx.riser(2.4, 80, 900, 'sawtooth', .12);
      s.pose(gar, P.cross);
    });
    s.at(4.15, () => {
      s.flash(.35); s.shake(.5); s.sfx.boom(.9); s.sfx.bell(523, 2); S.pulseE = 1;
      const c = hand(sen, 'R'); s.vfx.shock(c, 5, 0xffd870, .5, { r0: .5 }); g.post.shockAt(c, .5, 1.1, .45);
    });
    s.at(4.4, () => {
      s.pose(sen, UPPALM); g.say2(sen, 'Hải Quân Chính Nghĩa — Ấn Chưởng Đại Phật!');
      s.sfx.shimmer(2, 1400); s.vfx.glyph(S.O.clone().setY(29.1), 15, 0xffcf5a, 'star', 3.5, { vertical: false, spin: .3 });
      s.vfx.particles({ at: S.O.clone().setY(27), n: 200, spread: 'disc', radius: 12, life: 2.2, colors: [0xffe08a, 0xffa820], size: .18, gravity: -1 });
    });
    s.at(5.0, () => { s.pose(gar, P.land); s.sfx.rumble(1.4, .35); s.vfx.shock(stageFloor(gar.pos), 4, 0xff3a4a, .5, { ground: true }); });
    s.at(5.3, () => {
      s.pose(gar, LEAP, true); s.sfx.whoosh(.5, 2200, .35); s.shake(.5); s.flash(.2);
      s.vfx.shock(stageFloor(gar.pos), 9, 0xff2a3a, .8, { ground: true }); g.fx.dustPuff(stageFloor(gar.pos), 8, 0x6a5a5a, 1.4);
      s.vfx.ribbon(() => gar.pos.clone().setY(gar.pos.y + 1), 0xff3040, 1.1, 2.2, { len: 22 });
      g.post.shockAt(gar.pos.clone().setY(1), .6, 1.2, .5);
    });
    s.at(5.9, () => {
      g.callout('NGÔI SAO BÁ VƯƠNG', 'Garb hút toàn bộ tinh vân vào nắm đấm — không gian rạn nứt', 'ult', side);
      s.sfx.riser(2.6, 60, 1100, 'sawtooth', .14); s.sfx.voidHum(3);
    });
    s.at(7.4, () => { s.pose(gar, HANG, true); s.sfx.drum(6, .12, 70); hush(s, 0xff2030, .38); S.pulseE = 1; });
    for (const [tt, k] of [[6.5, 0], [6.9, 1], [7.25, 2], [7.7, 3]] as const) s.at(tt, () => {
      const a = k * 1.7 + .4, c = S.starAt.clone().add(V(Math.cos(a) * 3, (k % 2 ? 2 : -1.4), Math.sin(a) * 3)), d = V(Math.cos(a + 1.6), .5 - k * .3, Math.sin(a + 1.6));
      spawnRift(g, c, d, 11 + k * 2, k % 2 ? 0xffd870 : 0xff3040, 1.1); s.sfx.crack(); s.shake(.35);
      g.post.cutLine(c.clone().addScaledVector(d, -6), c.clone().addScaledVector(d, 6), .6, .04);
    });
    s.every(5.9, PUNCH, .09, () => { const sp = S.starAt; g.fx.chargeIn(sp.clone(), Math.random() < .5 ? 0xff3040 : 0xff9a80, 2, 3.2); });
    s.every(4.4, 8.0, .22, i => {                                               // gold motes falling off the palm
      if (!S.fx) return; const a = i * 2.4;
      g.fx.sparks(V(S.O.x + Math.cos(a) * 3.5, S.palmY - 1 - (i % 3), S.O.z + Math.sin(a) * 3.5), 3, 0xffd870, 3);
    });
    s.every(5.4, STRIKE, .34, i => {
      s.hit(.012, { sfx: 'light', power: .4 }); if (i % 2 === 0) s.pose(s.v, P.hurt); else s.pose(s.v, P.bound);
      s.vfx.shock(stageFloor(S.O), 7 + (i % 3) * 2, 0xffcf5a, .5, { ground: true });
    });

    // =============================================================================== III · THIÊN ĐỊA NGHIỀN NÁT
    s.at(PUNCH - .1, () => {
      g.callout('GALAXY IMPACT', 'Cột trụ thiên hà đỏ-đen xuyên thẳng xuống lưng Pháp Ấn', 'ult', side);
      g.say2(gar, 'Thiên Hà… Phá Quyền!');
    });
    s.at(PUNCH, () => {
      s.pose(gar, FIST_DOWN, true); s.flash(.7); s.shake(1); S.pulseE = 1; s.sfx.beam(1.2, 80); s.sfx.thunder(1.2); s.sfx.whoosh(.4, 3000, .5);
      g.post.shockAt(S.starAt, 1, 1.3, .6);
      s.vfx.particles({ at: S.starAt.clone(), n: 280, speed: 22, life: 1, colors: [0xffffff, 0xff2a3a], size: .16, drag: 2.4 });
    });
    s.at(STRIKE, () => {
      s.flash(1); s.stop(.14); s.shake(1); s.sfx.boom(2); s.sfx.crack(); s.sfx.bell(330, 2.4); S.pulseE = 1;
      const c = V(S.O.x, S.palmY + 1.7, S.O.z);
      s.vfx.shock(c, 22, 0xffffff, .7, { r0: 1 }); s.vfx.shock(c, 30, 0xff2a3a, .9, { r0: 1, delay: .06 }); s.vfx.shock(c, 26, 0xffcf5a, 1, { r0: 1, delay: .12 });
      g.post.shockAt(c, 1, 1.3, .8);
      s.vfx.particles({ at: c, n: 600, speed: 30, life: 1.4, colors: [0xffd870, 0xff2a3a], size: .18, drag: 2, swirl: 3 });
      for (let i = 0; i < 6; i++) { const a = i * 1.05; spawnRift(g, c.clone().add(V(Math.cos(a) * 2, 0, Math.sin(a) * 2)), V(Math.cos(a), .15, Math.sin(a)), 14, i % 2 ? 0xffd870 : 0xff3040, .9); }
      s.hit(.17, { sfx: 'huge', power: 1.3 }); s.pose(s.v, P.hurt, true);
    });
    s.every(STRIKE, IMPACT, .07, () => {
      const c = V(S.O.x, S.palmY + 1.7, S.O.z); g.fx.bolt(c, c.clone().add(V((Math.random() - .5) * 12, -1 - Math.random() * 6, (Math.random() - .5) * 12)), Math.random() < .5 ? 0xff2a3a : 0xffd870, .12, .8, .06, false);
    });
    s.at(IMPACT, () => {
      const O = S.O, c = O.clone().setY(1.2);
      s.flash(1); s.stop(.16); s.shake(1); s.slow(.3, .4);
      s.sfx.boom(3); s.sfx.thunder(1.8); s.sfx.crack(); s.sfx.rend(1.4); s.sfx.gong(65); S.pulseE = 1;
      g.callout('THIÊN ĐỊA NGHIỀN NÁT', 'Vàng Hoàng Kim giao thoa Đỏ-Đen Thiên Hà — mặt sàn đấu trường vỡ vụn', 'ult', side);
      s.vfx.shock(c, 14, 0xffffff, .6, { r0: 1 });
      s.vfx.shock(stageFloor(O), 70, 0xffcf5a, 1.6, { ground: true }); s.vfx.shock(stageFloor(O), 56, 0xff2a3a, 1.9, { ground: true, delay: .12 });
      s.vfx.shock(stageFloor(O), 40, 0xffffff, 1.2, { ground: true, delay: .2 });
      g.post.shockAt(c, 1, 1.2, 1); g.post.warpKey('hq-i', c, 1, 12, .9, .6);
      s.vfx.particles({ at: c, n: 700, speed: 28, life: 1.8, colors: [0xffd870, 0xff2a3a], size: .2, drag: 1.8, swirl: 3 });
      s.vfx.particles({ at: O.clone().setY(.5), n: 420, spread: 'up', speed: 24, life: 2.4, colors: [0xffffff, 0xff3040], gravity: 18, size: .22 });
      s.vfx.crater(O, 12, 0xff8a20); g.world.tint(O.x, O.z, 12, 0xff3a00, 1.4, .015);
      hush(s, 0xffd890, .3);
      s.hit(.04, { sfx: 'huge', power: 1.5 });
      s.pose(s.v, P.hurt, true);
      s.finish({ kb: 18, up: 12 });
    });
    s.at(IMPACT + .35, () => { s.pose(sen, SEN_STAND); s.sfx.shimmer(2, 1200); });
    s.at(9.3, () => {
      s.pose(gar, P.land, true); s.shake(.7); s.sfx.boom(1); S.pulseE = 1;
      s.vfx.shock(stageFloor(gar.pos), 12, 0xff2a3a, .8, { ground: true }); g.fx.dustPuff(stageFloor(gar.pos), 10, 0x7a6a6a, 1.6);
    });
    s.at(10.1, () => { s.pose(gar, GAR_STAND); s.sfx.chord([0, 7, 12, 19], 98, 2.2, 'sine', .06); });
    s.every(IMPACT, 10.6, .12, i => { if (i % 2) g.fx.sparks(S.O.clone().setY(.4 + Math.random() * 3), 6, i % 4 ? 0xffd870 : 0xff3040, 14); });
  },
};

