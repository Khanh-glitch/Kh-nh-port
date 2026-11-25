import * as THREE from 'three';
import { P, type ArtDef } from './director';
import { merge, torso, L_CROUCH, L_AIR, L_WIDE, L_TUCK, A_BACK_R, A_BACK_L, A_THRUST_R } from '../poses';
import { hand } from './blocking';
import { V, ease, easeOut, easeIn, lerp } from './kit';
import { circuit, practical } from './sceneDetails';
import { GalaxyStage, GX, TL, garbRate } from './garbGalaxyFx';

/**
 * GARB · R — "GALAXY IMPACT · NGÂN HÀ PHÁ THIÊN QUYỀN"
 * Three-act cinematic. Gameplay is unchanged from the previous R: same trigger (rush 20 m), same 108 damage
 * (small non-lethal ticks, then the finisher), same K.O. rules. Only the staging is new.
 *
 *  I   EVENT HORIZON  0.00–2.00   arena → deep space, black mirror floor, red/black gravity array, rocks rise
 *  II  STILLNESS      2.00–4.00   Garb hovers, time almost stops (rate 0.36), the galaxy is dragged into his fist,
 *                                 a blood-red singularity forms, reality cracks into 3D glass
 *  III COLLAPSE       4.00–8.00   the star is thrown, column + 16 shock rings, glass and floor shatter, crater,
 *                                 Garb lands on the last slab, laughs, the arena re-knits itself
 */
const clamp = THREE.MathUtils.clamp, sm = THREE.MathUtils.smoothstep;
const CROUCH = merge(torso(0, .55), L_CROUCH, { armR: [.5, 0, -.6], armL: [.5, 0, .6], elbowR: [-.9, 0, 0], elbowL: [-.9, 0, 0] });
const LEAP = merge(torso(0, -.12), L_AIR, { armR: [-2.5, 0, -.3], armL: [-2.5, 0, .3], elbowR: [-.3, 0, 0], elbowL: [-.3, 0, 0] });
const HOVER = merge(torso(.2, -.1), L_TUCK, { armL: [-.9, .2, .8], elbowL: [-.2, 0, 0], armR: [.4, 0, -.5], elbowR: [-.5, 0, 0] });
const PULL = merge(torso(1.05, .3), L_AIR, A_BACK_R, { armL: [-1.25, .3, .55], elbowL: [-.6, 0, 0] });
const SMASH = merge(torso(-.85, .75), { thighL: [-.9, 0, .1], kneeL: [1.3, 0, 0], thighR: [.4, 0, -.1], kneeR: [.6, 0, 0] }, A_THRUST_R, A_BACK_L);
const LAUGH_A = merge(torso(0, -.42), L_WIDE, { armR: [.25, .2, -.55], elbowR: [-1.9, 0, 0], handR: [1.2, 0, 0], armL: [.25, -.2, .55], elbowL: [-1.9, 0, 0], handL: [1.2, 0, 0], head: [-.6, 0, 0] });
const LAUGH_B = merge(LAUGH_A, torso(0, -.3), { head: [-.4, 0, 0] });
const APEX = 7.4;

export const GARB_GALAXY: ArtDef = {
  id: 'thietquyen', name: 'THIẾT QUYỀN BÁ KHÍ', vi: 'Galaxy Impact — Ngân Hà Phá Thiên Quyền', style: 'power',
  authoredResolution: true,
  trigger: { kind: 'rush', range: 20, speed: 38 }, dmg: 108, dur: TL.end, col: [GX.blood, GX.gold, GX.ink],
  motif: { notes: [0, 0, 7, 5, 0], base: 165, type: 'square' },
  sceneStep: (t, dt) => dt * garbRate(t),
  script(s) {
    const { c, v, g } = s, F = s.fwd, R = s.right, O = s.origin, G0 = s.start.clone();
    const headless = !!g.headless;
    const IC = G0.clone().addScaledVector(F, -2.2).setY(0);
    const fist = () => hand(c);
    const stage = () => s.vars.stage as GalaxyStage | undefined;
    const starPos = () => {
      if (s.t < TL.release || !s.vars.rel) return fist();
      const u = clamp((s.t - TL.release) / (TL.hit - TL.release), 0, 1);
      return (s.vars.rel as THREE.Vector3).clone().lerp(O.clone().setY(1.1), easeIn(u));
    };

    // ===================================================================== ACT I · EVENT HORIZON
    s.at(0, () => {
      s.pose(c, CROUCH); s.pose(v, P.float);
      s.sfx.voidHum(3.2); s.sfx.gong(41); s.sfx.rumble(2.2, .35);
      s.flash(.26);
      if (headless) return;
      const arena = g.combatArena, w = g.world;
      const saved = { bg: g.scene.background, fog: g.scene.fog, dim: w.mood.dim, amt: w.mood.amt, tint: w.mood.tint.clone(), vis: arena?.group.visible ?? true };
      let done = false;
      const restoreWorld = () => {
        if (done) return; done = true;
        if (arena) arena.group.visible = saved.vis;
        g.scene.background = saved.bg; g.scene.fog = saved.fog; w.mood.dim = saved.dim; w.mood.amt = saved.amt; w.mood.tint.copy(saved.tint);
      };
      s.vars.restoreWorld = restoreWorld;
      if (arena) arena.group.visible = false;
      g.scene.background = new THREE.Color(0x030007); g.scene.fog = null;
      w.mood.dim = .42; w.mood.amt = .2; w.mood.tint.setHex(0x7a1424);
      const st = new GalaxyStage({ O: O.clone(), G: G0, apex: G0.clone().setY(APEX), fwd: F, right: R });
      s.vars.stage = st;
      s.vfx.attach(st.root, TL.end + .4, () => {
        const T = s.t;
        st.fist.copy(starPos());
        st.starVis = T >= TL.suck0 && T < TL.hit ? 1 : 0;
        const k = clamp((T - TL.suck0) / (TL.suck1 - TL.suck0), 0, 1);
        st.starR = T < TL.suck0 ? 0 : T < TL.release ? .08 + easeOut(k) * 1.07 + .05 * Math.sin(T * 14) * k : lerp(1.15, .85, clamp((T - TL.release) / (TL.hit - TL.release), 0, 1));
        st.update(T, g.camera);
        // keep the laugh readable: the generic R haki halo would flood the close hero shot
        if (T > TL.hit + 1.5) { const h = g.scene.getObjectByName('art-haki-halo'); if (h) h.visible = false; }
        if (T >= TL.heal0) restoreWorld();
      });
      s.onExit(() => { restoreWorld(); });
      // the victim's gravity lock reads as a pressure plate in the floor — local red practical under it
      practical(s, 0xff1a14, TL.hit + 1.5, 16, (a, l) => { l.position.copy(O).setY(.8); l.intensity = 4 * sm(a, .2, 1.4) * (1 - sm(a, TL.hit - .1, TL.hit)) + 1.6 * sm(a, TL.hit, TL.hit + .1) * (1 - sm(a, TL.hit + .3, TL.hit + 1.5)); });
    });
    // shot 1 — wide: the whole arena turns into space, low and behind Garb
    s.at(0, () => s.cam({
      pos: () => { const u = clamp(s.t / TL.apex, 0, 1); return O.clone().addScaledVector(F, -15 + u * 3.2).addScaledVector(R, 8 - u * 4.5).setY(2.2 + easeOut(u) * 3.4); },
      look: () => O.clone().setY(2.8 + s.t * .7), fov: 70, blend: 0,
    }));
    s.span(.3, TL.apex, u => { v.pos.y = easeOut(u) * 1.5; });
    s.span(TL.apex, TL.release, () => { v.pos.y = 1.5 + Math.sin(s.t * 1.3) * .08; });
    s.at(.35, () => { s.hit(.05, { sfx: 'light', power: .4 }); s.sfx.thunder(.5); s.shake(.35); });
    s.every(0, 1.8, .45, i => { if (i > 0) s.sfx.hit(.4 + i * .12); });
    // crouch → leap
    s.at(TL.jump, () => {
      s.pose(c, LEAP); s.sfx.whoosh(.7, 900, .4); s.sfx.step(1.2); s.shake(.5);
      s.vfx.shock(O.clone().setY(.2).addScaledVector(F, -1.7), 6, GX.gold, .5, { ground: true, r0: .7 });
      if (!headless) s.vfx.particles({ at: G0.clone().setY(.3), n: 80, spread: 'disc', radius: 2.2, speed: 4, life: 1.4, gravity: -2, colors: [GX.silver, GX.ember], size: .12 });
    });
    s.span(TL.jump, TL.apex, u => { c.pos.y = easeOut(u) * APEX; });
    s.at(TL.jump + .55, () => s.pose(c, HOVER));
    // shot 2 — track the leap from the side
    s.at(TL.jump + .02, () => s.cam({
      pos: () => c.pos.clone().addScaledVector(R, 8.8).addScaledVector(F, 3.4).setY(c.pos.y * .5 + 1.1),
      look: () => c.pos.clone().setY(c.pos.y + 1.3), fov: 54, blend: .12,
    }));
    s.span(TL.apex, TL.release, () => { c.pos.y = APEX + Math.sin(s.t * 1.7) * .1; });

    // ===================================================================== ACT II · STILLNESS & THE TEAR
    s.at(TL.pull, () => { s.pose(c, PULL); s.sfx.riser(1.9, 48, 520, 'sawtooth', .14); s.sfx.silence(); });
    s.at(TL.suck0, () => { s.hit(.04, { sfx: 'light', power: .4 }); s.sfx.choir(55, 2.4); });
    // shot 3 — extreme close-up on the fist, bullet-time: the camera backs away as the star grows
    s.at(TL.pull + .12, () => {
      const t0 = s.t;
      s.cam({
        pos: () => {
          const t = s.t - t0, R0 = stage()?.starR ?? .1, a = -.95 + t * .32, d = 4.8 + R0 * 3.6, f = fist();
          return f.clone().addScaledVector(F, Math.cos(a) * d).addScaledVector(R, Math.sin(a) * d).add(V(0, .45 + t * .06, 0));
        },
        look: () => fist().lerp(c.pos.clone().setY(c.pos.y + 1.3), .24), fov: () => 36 - 6 * sm(s.t, TL.suck0, TL.suck1), roll: .06, blend: 0,
      });
    });
    // reality cracks: veins from the fist, each beat a small non-lethal pressure tick
    for (const [t, f] of [[3.0, .03], [3.32, .03], [3.62, .04]] as const) s.at(t, () => { s.hit(f, { sfx: 'light', power: .5, stop: .05 }); s.sfx.crack(); s.sfx.rend(.5); s.shake(.45); });
    s.at(2.9, () => circuit(s, 'rift-veins', TL.release - 2.9 + .1, 0x9c172a, 0xf78370, (b, age) => {
      const from = fist(), amp = sm(age, 0, .4) * (1 - sm(age, .95, 1.2));
      for (let i = 0; i < (s.full ? 7 : 4); i++) {
        const a = i * 2.4 + 1, el = Math.sin(i * 1.7) * .8, reach = 2.2 + 3.2 * sm(age, 0, .8) + (i % 3);
        const to = from.clone().add(V(Math.cos(a) * Math.cos(el) * reach, Math.sin(el) * reach, Math.sin(a) * Math.cos(el) * reach));
        b.channel(from, to, { seed: 300 + i * 17 + Math.floor(age * 9), rough: .3, width: .05 + (i % 3) * .02, heat: .6, branches: 2, amp: amp * (.55 + .45 * Math.sin(age * 22 + i) ** 2) });
      }
    }));
    // One authored fist light, not a new PointLight on every script tick.
    // The accidental per-frame allocation grew NUM_POINT_LIGHTS continuously,
    // recompiling every lit material and accumulating hundreds of light loops.
    s.at(TL.suck0, () => practical(s, GX.hot, 2.2, 15, (a, l) => { const T = TL.suck0 + a; l.position.copy(fist()); l.intensity = (10 + 5 * Math.sin(a * 24) ** 2) * sm(T, TL.suck0, TL.suck1) * (1 - sm(T, TL.release, TL.release + .35)); }));
    // shot 4 — low silhouette: Garb against the dragged galaxy, glass tearing around him
    s.at(3.3, () => s.cam({
      pos: () => c.pos.clone().addScaledVector(F, 7.2).addScaledVector(R, -2.6).setY(.7),
      look: () => c.pos.clone().setY(c.pos.y + .5), fov: 50, roll: -.04, blend: 0,
    }));
    // shot 5 — over the shoulder, release
    s.at(TL.release - .3, () => s.pose(c, PULL));
    s.span(TL.release - .26, TL.release + .12, u => s.animate(c, [[0, PULL], [1, SMASH]], ease(u), true));
    s.at(TL.release - .28, () => s.cam({
      pos: () => c.pos.clone().addScaledVector(F, -3.6).addScaledVector(R, 2.0).setY(c.pos.y + 1.7),
      look: () => s.t < TL.release ? fist() : starPos(),
      fov: () => lerp(40, 66, sm(s.t, TL.release, TL.hit)), roll: .05, blend: .06,
    }));
    s.at(TL.release, () => {
      s.vars.rel = fist(); s.sfx.whoosh(.5, 1800, .6); s.sfx.sonic(1.1); s.shake(.7); s.flash(.12);
      if (!headless) s.vfx.ribbon(() => starPos(), GX.hot, .7, .75, { len: 28 });
    });

    // ===================================================================== ACT III · COLLAPSE
    const lt = TL.hit;
    s.at(lt, () => {
      s.pose(c, SMASH, true); s.pose(v, P.hurt, true);
      s.stop(.16); s.flash(.26); s.shake(1.6);
      s.sfx.boom(2.2); s.sfx.thunder(1.4); s.sfx.hit(1.7); s.sfx.rend(2); s.sfx.gong(55);
      const hit = v.center(), floor = O.clone().setY(.24);
      if (!headless) {
        s.vfx.particles({ at: hit, dir: V(0, 1, 0), n: s.full ? 140 : 60, spread: 'cone', cone: 1.2, life: 1.6, speed: 24, colors: [GX.gold, GX.hot], size: .13, gravity: 9 });
        circuit(s, 'rupture-fan', 1.1, 0xb61326, 0xffb888, (b, a) => {
          for (let i = 0; i < (s.full ? 9 : 5); i++) {
            const t = a - .03 * i; if (t < 0) continue;
            const ang = i * (Math.PI * 2 / 9) + .3, reach = 14.5 - (i % 3) * 1.8;
            b.channel(floor, floor.clone().add(V(Math.cos(ang) * reach, .2 + .5 * (i % 3), Math.sin(ang) * reach)), { seed: 1207 + i * 35, depth: 4, rough: .13, width: .2 - (i % 3) * .03, heat: .56, amp: (1 - sm(a, .5, 1)) * (t < .4 ? 1.3 : .5), branches: s.full ? 3 : 2 });
          }
        }, .09);
        s.vfx.particles({ at: floor.clone().setY(.4), n: s.full ? 220 : 90, spread: 'disc', radius: 11, speed: 3, life: 3.2, gravity: -2.4, colors: [GX.ember, GX.gold], size: .14 });
        practical(s, 0xffb040, 2.6, 46, (a, l) => { l.position.copy(O).setY(5); l.intensity = 34 * (1 - sm(a, 0, 1.8)); });
      }
      s.finish({ kb: 16, up: 5, koEchoUntil: lt + .5 });
    });
    s.at(lt + .01, () => s.cam({
      pos: () => { const u = clamp((s.t - lt) / 1.4, 0, 1); return O.clone().addScaledVector(F, -22 + u * 5).addScaledVector(R, 13 - u * 3).setY(11 + u * 5); },
      look: () => O.clone().setY(5), fov: 60, blend: .0,
    }));
    s.every(lt + .2, lt + 1.5, .3, i => s.shake(Math.max(.15, .6 - i * .1)));
    s.at(lt + .9, () => s.sfx.rumble(1.8, .45));

    // Garb drifts down onto the last slab of the arena (the island under him is never broken)
    s.span(lt + .15, TL.heal0 - 1.45, u => {
      const e = ease(u); c.pos.x = lerp(G0.x, IC.x, e); c.pos.z = lerp(G0.z, IC.z, e); c.pos.y = APEX * (1 - easeIn(u));
      s.face(c, O);
    });
    const land = lt + 1.55;
    s.at(land, () => {
      c.pos.set(IC.x, 0, IC.z); s.pose(c, P.land, true); s.sfx.step(1.4); s.sfx.boom(.7); s.shake(.7);
      if (!headless) s.vfx.shock(IC.clone().setY(.1), 5, GX.gold, .5, { ground: true, r0: .6 });
    });
    s.at(land + .4, () => { s.pose(c, LAUGH_A); s.say('GWA-HA-HA-HA-HA!'); s.sfx.roar(1.4); });
    s.every(land + .4, TL.end, .22, i => { s.pose(c, i % 2 ? LAUGH_B : LAUGH_A); if (i % 4 === 3) s.shake(.12); });
    // shot 6 — low hero angle: Garb laughing through the embers
    s.at(land - .05, () => s.cam({
      pos: () => { const u = clamp((s.t - land) / 2, 0, 1); return IC.clone().addScaledVector(F, 9.6 - u * 1.2).addScaledVector(R, 1.8).setY(.9 + u * .5); },
      look: () => IC.clone().setY(1.9), fov: 40, blend: .35,
    }));
    s.at(TL.heal0 + .3, () => s.pose(c, P.stand));
    s.at(TL.heal0, () => { s.sfx.shimmer(1.2, 900); s.vfx.shock(IC.clone().setY(.1), 14, GX.silver, .9, { ground: true, r0: .6 }); });
    s.span(TL.heal0, TL.end, u => { if (u >= 1) { c.pos.set(IC.x, 0, IC.z); v.pos.y = Math.max(0, v.pos.y); } });
  },
};
