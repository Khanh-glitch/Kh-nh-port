import * as THREE from 'three';
import type { ArtScene } from './director';
import type { VishnuModel } from '../vishnuModel';
import { hand, joint, tip } from './blocking';

interface CutBeat { seat: 0 | 1; at: number; move: string; hits: number[]; entry?: boolean }
const mix = THREE.MathUtils.lerp;
const smooth = (x: number) => THREE.MathUtils.smoothstep(x, 0, 1);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** A lens score, not another combat timeline. All clocks/contacts are read-only.
 * Close-ups intentionally frame a face/weapon, not the whole idle trio. The
 * impact lens fits the striking hand, victim and attacker instead of backing
 * away to include every reserve's feet. No random cuts or per-frame setShot. */
export function relayCamera(s: ArtScene, beats: readonly CutBeat[], handoff: number) {
  if (s.t >= handoff) return; // native R retains its complete authored ending
  let index = -1;
  for (let i = 0; i < beats.length; i++) if (s.t >= beats[i].at) index = i;
  const beat = beats[Math.max(0, index)], p = s.mates[beat.seat];
  const windup = beat.at + (beat.entry ? .38 : .08);
  const first = windup + beat.hits[0], last = windup + beat.hits[beat.hits.length - 1];
  const elapsed = s.t - beat.at;
  const sword = p.char === 'mihawk', hammer = p.char === 'thor', heavy = hammer || beat.move === 'vs_chuy';
  // Keep one screen-side through a sequence. Reverse angles are motivated by
  // the next fighter's entrance, not an arbitrary orbit through the victim.
  const side = -1;
  let phase: string;
  if (index < 0) phase = 'tableau';
  else if (beat.entry && elapsed < .24) phase = 'rush';
  else if (s.t < first - .19) phase = sword ? 'steel' : heavy ? 'load' : 'divine';
  else if (s.t < first - .025) phase = 'anticipation';
  else if (s.t < last + .12) phase = 'contact';
  else phase = 'carry';
  if (sword && beat.move === 'm_kokuto' && s.t >= windup + .39 && s.t < first - .025) phase = 'iai-still';
  const transfer = s.vars.relayTransfer as { start: number; until: number; receiver: typeof p } | undefined;
  if (transfer && s.t >= transfer.start + .08 && s.t < transfer.until) phase = 'relay-flight';
  // One brief parallel-action insert after the last support contact, not a
  // replay of the Main's R opening. Return to the victim before the native cut.
  if (s.t > handoff - .3 && s.t > last + .12) phase = 'main-ready';
  const id = `${index}:${phase}`;
  if (s.vars.relayCameraCut === id) return;
  s.vars.relayCameraCut = id;
  s.vars.relayCameraPhase = `${p.char} · ${phase}`;
  const born = s.t;
  const head = (a = p) => joint(a, 'head').add(V(0, a.char === 'vishnu' ? 1.0 : a.char === 'mihawk' ? .6 : .35, 0));
  const chest = (a = p) => a.center().add(V(0, .25, 0));
  const blade = () => hand(p).lerp(tip(p), .55);
  const F = () => p.facing(new THREE.Vector3()).setY(0).normalize();
  const R = () => { const f = F(); return V(f.z, 0, -f.x); };
  const age = () => s.t - born;
  let points: () => THREE.Vector3[], aim: () => THREE.Vector3, eye: () => THREE.Vector3;
  let fov: number | (() => number) = 42;
  let roll: number | (() => number) = 0;
  let blend = 0;
  if (phase === 'relay-flight' && transfer) {
    // Continuous travelling bridge: outgoing victim foreground, the waiting
    // receiver revealed at the end of the lane. Do not jump to another brawl.
    aim = () => s.v.center().lerp(chest(transfer.receiver), .24);
    eye = () => s.v.center().addScaledVector(s.right, -3.8).addScaledVector(s.fwd, -4.4).add(V(0, 1.5, 0));
    points = () => [s.v.center(), chest(transfer.receiver), head(transfer.receiver)];
    fov = 54; blend = .10;
  } else if (phase === 'tableau') {
    aim = () => chest().lerp(s.v.center(), .28);
    eye = () => aim().addScaledVector(s.fwd, 6).addScaledVector(s.right, -4).add(V(0, 3.4, 0));
    points = () => [chest(), head()]; fov = 44;
  } else if (phase === 'rush') {
    // Front-quarter crane tracks the fighter's face as the floor streaks past.
    aim = () => chest().addScaledVector(F(), .35);
    eye = () => chest().addScaledVector(F(), mix(4.1, 2.8, smooth(age() / .24)))
      .addScaledVector(R(), side * 1.5).add(V(0, 2.0 - smooth(age() / .24) * .6, 0));
    points = () => [head(), chest()]; fov = () => mix(48, 38, smooth(age() / .24)); roll = -.045;
  } else if (phase === 'steel' || phase === 'load') {
    // Low steel insert, guard and grip occupy the foreground. Dolly climbs
    // with the actual weapon, not an unconnected camera orbit around the arena.
    aim = () => blade().lerp(chest(), .28);
    eye = () => aim().addScaledVector(F(), 1.6).addScaledVector(R(), side * (3.0 - Math.min(.5, age())))
      .add(V(0, -.55 + Math.min(.65, age()), 0));
    points = () => [hand(p), tip(p), head()]; fov = 35; roll = sword ? -.065 : .035;
  } else if (phase === 'divine') {
    aim = () => { const model = p.m as VishnuModel; const prop = beat.move === 'vs_shankha' ? model.conch : model.chakraHold; return (prop ? prop.getWorldPosition(V()) : hand(p)).lerp(head(), .38); };
    eye = () => chest().addScaledVector(F(), 3.7).addScaledVector(R(), -1.7).add(V(0, .7, 0));
    points = () => [head(), aim(), hand(p)]; fov = 35;
  } else if (phase === 'anticipation') {
    // Compression before release: subject gets larger, not another wide shot.
    aim = () => joint(p, 'head').lerp(blade(), .3);
    eye = () => aim().addScaledVector(F(), 1.0).addScaledVector(R(), -3.1 + Math.min(.25, age())).add(V(0, .2, 0));
    points = () => [head(), joint(p, 'head'), hand(p)]; fov = 31;
  } else if (phase === 'iai-still') {
    // The delayed cut reads in depth: still swordsman foreground, victim behind.
    aim = () => chest().lerp(s.v.center(), .36);
    eye = () => chest().addScaledVector(s.fwd, 3.7).addScaledVector(s.right, -2.4).add(V(0, .1, 0));
    points = () => [head(), s.v.center()]; fov = 39;
  } else if (phase === 'contact') {
    const multi = beat.hits.length > 2;
    // Let a flurry play within one shot. The last hit opens the lens without
    // cutting every two tenths of a second or orbiting across the screen axis.
    aim = () => s.v.center().lerp(hand(p), .25);
    eye = () => aim().addScaledVector(s.right, - (multi ? 5.2 : 4.2))
      .addScaledVector(s.fwd, multi ? -2.1 : 1.3).add(V(0, hammer ? -.25 : .15, 0));
    points = () => [chest(), head(), s.v.center(), hand(p)];
    fov = () => mix(multi ? 47 : 42, multi ? 52 : 47, smooth((s.t - first) / Math.max(.18, last - first)));
    roll = () => -.055 * (1 - smooth((s.t - first) / .22));
  } else if (phase === 'main-ready') {
    aim = () => chest(s.c).lerp(head(s.c), .45);
    eye = () => aim().addScaledVector(s.fwd, 4.2).addScaledVector(s.right, -2.3).add(V(0, -.4, 0));
    points = () => [head(s.c), hand(s.c)]; fov = 35;
  } else {
    // Recoil travelling shot: read the launched body's trajectory in the
    // foreground, with the striker receding in depth and the next seat beyond.
    aim = () => s.v.center().lerp(chest(), .18);
    eye = () => s.v.center().addScaledVector(s.right, -4.7 - Math.min(.8, age() * 1.4))
      .addScaledVector(s.fwd, 2.7).add(V(0, .65 + age() * .25, 0));
    points = () => [s.v.center(), chest(), head()]; fov = 46; blend = .12;
  }
  // Fit only narratively necessary marks; face inserts remain inserts. This
  // is aspect-aware so a phone widens the lens rail, not crops a fighter's head.
  const fitted = () => {
    const look = aim(), camera = eye(), ray = camera.clone().sub(look);
    let distance = ray.length(); ray.normalize();
    const horizontal = V().crossVectors(V(0, 1, 0), ray).normalize();
    const vertical = V().crossVectors(ray, horizontal).normalize();
    const angle = typeof fov === 'function' ? fov() : fov;
    const tanV = Math.tan(THREE.MathUtils.degToRad(angle / 2)), tanH = tanV * s.g.camera.aspect;
    for (const point of points()) {
      const local = point.clone().sub(look), margin = .24;
      distance = Math.max(distance, local.dot(ray) + Math.max((Math.abs(local.dot(horizontal)) + margin) / (tanH * .84), (Math.abs(local.dot(vertical)) + margin) / (tanV * .82)));
    }
    camera.copy(look).addScaledVector(ray, distance); camera.y = Math.max(.45, camera.y);
    if (['anticipation', 'steel', 'load', 'divine', 'rush'].includes(phase)) {
      // A front insert must not look through the victim's torso/extra arms.
      // Move the lens sideways, not the actors, when they occlude that rail.
      const segment = camera.clone().sub(look), victim = s.v.center();
      const u = THREE.MathUtils.clamp(victim.clone().sub(look).dot(segment) / Math.max(.01, segment.lengthSq()), 0, 1);
      if (u > .12 && look.clone().addScaledVector(segment, u).distanceTo(victim) < 1.4) camera.addScaledVector(R(), -2.2).add(V(0, .35, 0));
    }
    const sight = s.g.combatArena?.sight;
    if (sight?.blocked(camera, look, true)) camera.y += 2;
    return camera;
  };
  s.cam({ pos: fitted, look: aim, fov, roll, blend });
}
