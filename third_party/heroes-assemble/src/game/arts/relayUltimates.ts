import { MissileSys } from '../missileSys';
import { BRIDGE, relayBridge } from './relayBridge';
import * as THREE from 'three';
import { P, type ArtScene } from './director';
import type { Player } from '../player';
import { Layer } from '../divine';
import { thor } from './thor';
import { cover, joint } from './blocking';
import type { ThorStorm } from './thorStorm';

// Pilot: execute the real L implementations, not a transcription of their poses.
export const LLR = { sword: 1.05, divine: 5.75, split: 12.05, handoff: 12.77, impact: 13.95, end: 16.42 };
interface Cast {
  actor: Player; layer: Layer; tick: (dt: number) => void; time: number;
  hold: (dt: number) => void;
  connect: (id: string) => { tick: (dt: number) => void; restore: () => void };
}
export function castL(s: ArtScene, p: Player, seat: number, lifecycle = false, start = true): Cast {
  const layer = new Layer(s.g.fx.scene);
  let holding = false, heldAge = 0;
  const updateLayer = layer.update.bind(layer);
  layer.update = dt => {
    if (!holding) { updateLayer(dt); return; }
    heldAge += dt;
    for (const item of layer.items) item.fn?.(Number.isFinite(item.life) ? item.age / item.life : 0, dt, item.age + heldAge);
  };
  // Native acquisition rejects frozen targets; expose a private capturable view,
  // never release the real director-owned victim or let native DOT deliver KO.
  const victim = lifecycle ? new Proxy(s.v, {
    get(target, key, receiver) {
      if (key === 'frozen') return false;
      if (key === 'invulnT') return 0;
      if (key === 'takeHit') return (damage: number) => { s.hit(damage / 850); return true; };
      return Reflect.get(target, key, receiver);
    },
    set(target, key, value) {
      if (key === 'frozen' || key === 'invulnT') return true;
      if (key === 'hp' && value < target.hp) { s.hit((target.hp - value) / 850); return true; }
      return Reflect.set(target, key, value);
    },
  }) : s.v;
  // Private cast state is separate from the reserve's persistent combat state.
  const state = new Map<PropertyKey, unknown>([
    ['fired', new Set()], ['ultWheels', []], ['circles', []], ['vel', new THREE.Vector3()],
    ['frozen', false], ['humanInput', { pressed: [], released: [], held: {}, x: 0, z: 0 }],
    ['ultHold', { take() { return true; }, height() { return s.origin.y; }, release() {}, clear() {} }], ['layer', layer],
  ]);
  const style = p.style, haki = p.haki;
  const owned = new Set<THREE.Object3D>();
  const scene = new Proxy(s.g.scene, { get(target, key) {
    if (key === 'add') return (...objects: THREE.Object3D[]) => { objects.forEach(o => { owned.add(o); o.userData.relayPanelOwner = p.root.id; }); return target.add(...objects); };
    const value = Reflect.get(target, key); return typeof value === 'function' ? value.bind(target) : value;
  } });
  if (lifecycle) ((s.vars.relayNativeActors ??= new Set<Player>()) as Set<Player>).add(p);
  const game = new Proxy(s.g, { get(g, k) {
    if (lifecycle && k === 'scene') return scene;
    if (lifecycle && k === 'player') return actor;
    if (lifecycle && k === 'bot') return victim;
    if (lifecycle && k === 'targetsFor') return () => [victim];
    if (k === 'team') return null; // nested L must not start another director
    if (k === 'cineShot') return () => {}; // scored by this combination's camera
    if (k === 'damageNumber') return () => {}; // no fictitious heal/resource gain
    const value = Reflect.get(g, k); return typeof value === 'function' ? value.bind(g) : value;
  } });
  const actor = new Proxy(p, {
    get(target, key, receiver) {
      if (key === 'g') return game;
      if (lifecycle && holding && key === 'updateUlt') return () => p.updateUlt.call(actor, 0);
      if (lifecycle && (key === 'hostile' || key === 'opp' || key === 'target')) return victim;
      if (lifecycle && key === 'foes') return [victim];
      if (lifecycle && key === 'foesNear') return () => [victim];
      if (key === 'cinematicTarget') return () => victim;
      if (key === 'strike') return (_victim: unknown, damage: number, _kb: number, _up: number, _react: unknown, _dir: unknown, fx: 'light' | 'heavy' | 'huge') => {
        s.hit(damage / 850, { power: damage > 50 ? 1.2 : .45, sfx: fx, stop: damage > 50 ? .09 : .025 });
        s.react(p.char === 'mihawk' ? 'cut' : damage > 50 ? 'crush' : 'thrust');
        s.pose(s.v, damage > 50 ? P.float : P.hurt, true);
        if (lifecycle) {
          const contacts = (s.vars.relayNativeContacts ??= []) as unknown[];
          contacts.push({ actor: p.char, move: actor.move?.id, t: s.t, kb: _kb, up: _up, damage, local: state.get('ultT') });
        }
        const hits = (s.vars.relayLHits as unknown[] | undefined) ?? [];
        hits.push({ seat, t: s.t, local: state.get('ultT'), damage }); s.vars.relayLHits = hits;
        return true;
      };
      if (state.has(key)) return state.get(key);
      return Reflect.get(target, key, receiver);
    },
    set(target, key, value) {
      if (key === 'yaw') return Reflect.set(target, key, value);
      state.set(key, value); return true;
    },
  });
  if (lifecycle && p.char === 'missile') {
    const sys = new MissileSys(actor); state.set('sys', sys); s.onExit(() => sys.clear());
  }
  const addLayer = layer.add.bind(layer);
  if (lifecycle) layer.add = (obj, ...args) => { obj.userData.relayPanelOwner = p.root.id; return addLayer(obj, ...args); };
  if (start) s.g.fx.withRelayPanel(p.root, () => actor.startUlt());
  const cast: Cast = { actor, layer, time: 0,
    hold(dt) {
      // Keep the private kit's post-update/VFX alive without recasting any event
      // or advancing its held native ultimate clock.
      holding = true;
      try { if (lifecycle) actor.update(dt); else { actor.updateUlt(0); layer.update(dt); } }
      finally { holding = false; }

    },
    connect(id) {
      const saved = new Map(state), time = cast.time;
      state.set('fired', new Set()); state.set('grounded', true); state.set('move', null);
      actor.startMove(id);
      return { tick(dt) { actor.update(dt); }, restore() {
        state.clear(); for (const [key, value] of saved) state.set(key, value);
        cast.time = time; actor.applyStyle(actor.style, true);
      } };
    },
    tick(dt) {
    if (lifecycle) actor.update(dt);
    else { s.pose(p, actor.updateUlt(dt)); layer.update(dt); }
    s.place(p, p.pos); p.root.rotation.y = p.yaw; cast.time += dt;
  } };
  s.onExit(() => {
    layer.clear(); p.applyStyle(style, true);
    if (lifecycle) {
      p.haki = haki;
      for (const object of owned) { s.g.fx.expireTimed(object); object.removeFromParent(); }
      (s.vars.relayNativeActors as Set<Player>)?.delete(p);
    }
  });
  return cast;
}

export function llrPilot(s: ArtScene) {
  s.at(0, () => {
    s.vars.relayLHits = []; s.vars.relayLCasts = [];
    s.place(s.c, s.rel(-9, 0, 0), s.origin); s.pose(s.c, P.throwFwd, true);
    for (const [i, p] of s.mates.entries()) {
      s.place(p, s.rel(-5, i ? 5 : -5, 0), s.origin); s.show(p, true); s.pose(p, P.ready, true);
    }
    const status = { rootT: s.v.rootT, slowT: s.v.slowT, slowAmt: s.v.slowAmt };
    s.onExit(() => Object.assign(s.v, status));
  });
  s.at(.05, () => {
    const from = s.c.center(), to = s.v.center();
    s.vars.sharedHammerFlight = thor.shotProp?.(s, () => from.clone().lerp(to, Math.min(1, Math.max(0, (s.t - .05) / .5))), () => to.clone().sub(from).normalize());
  });
  s.at(.55, () => { const prop = s.vars.sharedHammerFlight as THREE.Object3D | undefined; if (prop) prop.visible = false; });
  // Hold each real L just before its native ending; release those existing
  // endings against the same impact clock as Stormbreaker, not new attacks.
  for (const [i, start] of [LLR.sword, LLR.divine].entries()) {
    s.at(start, () => {
      s.vars[`nativeL${i}`] = castL(s, s.mates[i], i);
      (s.vars.relayLCasts as string[]).push(s.mates[i].char);
    });
    const cast = s.vars[`nativeL${i}`] as Cast | undefined;
    if (cast) {
      const hold = i ? 6.20 : 2.9, release = i ? LLR.impact - .58 : LLR.impact - .2;
      const desired = Math.min(hold, Math.max(0, s.t - start)) + Math.max(0, s.t - release);
      const end = i ? 8.3 : 3.8;
      const dt = Math.max(0, Math.min(end, desired) - cast.time);
      if (dt > 0) cast.tick(dt);
      else cast.layer.update(s.dt); // props stay alive while the attack is held
    }
  }
  const thorClock = (t: number) => t <= 1.95 ? t : t < LLR.split
    ? 1.95 + (t - 1.95) * 4.4 / (LLR.split - 1.95)
    : 6.35 + Math.max(0, t - LLR.handoff);
  const local = thorClock(s.t);
  const vars = (s.vars.relayNative ??= {}) as Record<string, unknown>;
  vars.relayNailAt = .55; vars.relayNailAnchor ??= s.origin.clone();
  const view = (s.vars.relayNativeView ??= new Proxy(s, { get(target, key, receiver) {
    if (key === 't') return thorClock(target.t);
    if (key === 'prevT') return (vars.relayLast as number | undefined) ?? -.001;
    if (key === 'vars') return vars;
    if (key === 'def') return thor;
    if (key === 'cam') return () => {}; // the shared ending needs all three lanes
    if (key === 'pose') return (p: Player, ...args: Parameters<ArtScene['pose']> extends [Player, ...infer T] ? T : never) => { if (p !== s.v || s.t < LLR.sword) s.pose(p, ...args); };
    if (key === 'finish') return s.finish.bind(s);
    return Reflect.get(target, key, receiver);
  } })) as ArtScene;
  vars.relaySharedFinal = true;
  thor.script(view); vars.relayLast = local;
  // Keep the three native finish trajectories readable through the storm.
  const storm = vars.st as ThorStorm | undefined;
  if (s.t < LLR.impact) { storm?.set('cover', .12); storm?.set('funnel', 0); storm?.set('ext', 0); }
  relayBridge(s);
  s.at(BRIDGE.end, () => {
    // Return to the held native L wind-up after the linking normal recovers.
    const cast = s.vars.nativeL0 as Cast;
    s.pose(s.mates[0], cast.actor.updateUlt(0), true);
  });
  s.v.frozen = true;
  s.vars.relaySplit = s.t >= LLR.split && s.t < LLR.handoff;
  s.vars.relaySplitAge = s.t - LLR.split;
  s.at(LLR.handoff, () => { s.vars.relayHandoff = s.t; });
  s.at(LLR.impact + .04, () => { s.vars.relaySharedImpact = s.t; });

  // Isolate the foreground cast, not just a tighter lens around three bodies.
  // Visibility is restored before the three-portrait signal and shared finish.
  // Visibility changes are EVENTS. Calling show every tick used to emit
  // smoke/rings at 180 calls/sec even while nothing changed.
  const reveal = (p: Player, visible: boolean) => { if (p.root.visible !== visible) s.show(p, visible); };
  reveal(s.c, s.t < LLR.sword || s.t >= LLR.split);
  reveal(s.mates[0], s.t < LLR.divine || s.t >= LLR.split);
  reveal(s.mates[1], s.t >= BRIDGE.start);
  if (s.t >= BRIDGE.start && s.t < LLR.divine) {
    s.vars.relayHeroInsert = undefined; s.vars.llrLens = 'bridge';
    s.vars.relayCameraPhase = `mihawk → vishnu · ${s.t < BRIDGE.launch ? 'bridge-cut' : s.t < BRIDGE.catch ? 'bridge-flight' : 'bridge-catch'}`;
    return;
  }
  let phase: string;
  const second = s.t >= LLR.divine, p = s.mates[second ? 1 : 0];
  const t = s.t - (second ? LLR.divine : LLR.sword);
  if (s.t < LLR.sword) phase = 'hammer';
  else if (s.t >= LLR.handoff) phase = 'shared-finish';
  else if (s.t >= LLR.split) phase = 'triple-signal';
  else phase = t < .3 ? 'rush' : t < (second ? 1.2 : 1.1) ? (second ? 'divine' : 'steel')
    : t < (second ? 1.9 : 1.5) ? 'anticipation' : t < (second ? 4.98 : 2.54) ? 'contact' : 'carry';
  s.vars.relayHeroInsert = ['rush', 'steel', 'divine', 'anticipation'].includes(phase) ? p : undefined;
  const key = `${second}:${phase}`;
  s.vars.relayCameraPhase = `${p.char} · ${phase}`;
  if (s.vars.llrLens !== key) {
    s.vars.llrLens = key;
    if (phase === 'shared-finish') {
      cover(s, () => [s.c, ...s.mates, s.v], { yaw: -.78, radius: 24, rise: 7, fov: 54, margin: 1.1, blend: .06 });
      return;
    }
    const born = s.t;
    const age = () => Math.min(1, Math.max(0, (s.t - born) / .65));
    if (['rush', 'steel', 'divine'].includes(phase)) {
      // First cut is a hero insert: face, shoulders and the weapon wind-up.
      // Approach from the fighter's FRONT, not a generic rear arena diagonal.
      const head = () => joint(p, 'head').add(new THREE.Vector3(0, p.char === 'mihawk' ? .5 : .35, 0));
      const facing = () => p.facing(new THREE.Vector3()).setY(0).normalize();
      const right = () => { const f = facing(); return new THREE.Vector3(f.z, 0, -f.x); };
      s.cam({
        pos: () => head().addScaledVector(facing(), 4.4 - age() * .55).addScaledVector(right(), -1.25 + age() * .15).add(new THREE.Vector3(0, -.08, 0)),
        look: head, fov: () => s.g.camera.aspect < 1 ? 48 : 34,
        roll: () => -.025 + age() * .012, blend: 0,
      });
    } else if (phase === 'anticipation') {
      // Cut on the rising weapon, then ease out just enough to reveal the foe
      // down the same eyeline. This is preparation, not the impact wide yet.
      const face = () => joint(p, 'head').add(new THREE.Vector3(0, .35, 0));
      const look = () => face().lerp(s.v.center(), .18 + age() * .12);
      const f = () => p.facing(new THREE.Vector3()).setY(0).normalize();
      s.cam({ pos: () => face().addScaledVector(f(), 4.3 + age() * 1.4)
        .addScaledVector(new THREE.Vector3(f().z, 0, -f().x), -2.5 - age()).add(new THREE.Vector3(0, .4, 0)),
        look, fov: () => s.g.camera.aspect < 1 ? 56 : 40, blend: .06 });
    } else if (phase === 'contact') {
      // The first impact earns the wider shot. Fit the live native teleports,
      // relics' caster and victim without dragging the hidden reserves in.
      cover(s, () => [p, s.v], { yaw: -.92, radius: 8.4, rise: 2.2, fov: 48, margin: .6, blend: .07,
        move: { radius: 9.2, rise: 2.7, seconds: .55 } });
    } else if (phase === 'carry') {
      cover(s, () => [p, s.v], { yaw: -.65, radius: second ? 11 : 8.6, rise: second ? 3.8 : 1.6, fov: 50, margin: .7, blend: .16,
        move: { yaw: -.52, seconds: .9 } });
    } else {
      // Establish the nail's trajectory before cutting to the first face.
      s.over(() => s.c.center(), () => s.v.center(), 3.8, -2, .7, 46, .05);
    }
  }
}
