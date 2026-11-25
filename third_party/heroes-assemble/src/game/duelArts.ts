import type { Game } from './game';
import type { Player } from './player';
import { ArtDirector } from './arts/director';
import { ART_BY_CHAR } from './arts';

/** The same solo R definition/director used by 3v3, without reserves or T.
 * Haki continues to pay for native L; R uses its own one-bar combat meter. */
export class DuelArts {
  readonly director: ArtDirector;
  readonly storm: [number, number] = [0, 0];
  pendingDown: Player | null = null;
  private hp: [number, number];
  private readonly combatLimit: number;
  constructor(private g: Game) {
    this.combatLimit = g.world.limit;
    this.director = new ArtDirector(g);
    this.director.onEnd = () => { g.world.limit = this.combatLimit; };
    this.hp = [g.player.hp, g.bot!.hp];
  }
  reset() {
    this.director.abort(); this.pendingDown = null;
    this.storm.fill(0); this.hp = [this.g.player.hp, this.g.bot!.hp];
  }
  tryArt(side: 0 | 1, team = false) {
    const g = this.g, p = side ? g.bot! : g.player, foe = side ? g.player : g.bot!;
    if (team || this.director.busy || g.duel?.phase !== 'fight' || g.mode !== 'play' || !p.alive || !foe.alive || p.frozen || this.storm[side] < 100 ||
      !(p.state === 'move' || p.state === 'fly' || p.state === 'attack' && p.move && p.mt >= p.move.cancel * .6)) return false;
    if (p.state === 'attack') p.finishDelayed();
    if (!this.director.start(ART_BY_CHAR[p.char], p, foe)) return false;
    g.world.limit = 34; // the same cinematic staging room, not extra combat movement range
    this.storm[side] -= 100; return true;
  }
  update(dt: number, rd: number) {
    const g = this.g, actors = [g.player, g.bot!] as const;
    if (g.duel?.phase === 'fight') {
      const taken = actors.map((p,i) => Math.max(0, this.hp[i] - p.hp));
      for (const side of [0,1] as const) this.storm[side] = Math.min(300, this.storm[side] + taken[1-side]*.85 + taken[side]*.6 + dt*1.6);
      this.hp = [actors[0].hp, actors[1].hp];
      this.director.update(dt, rd);
      if (g.input.keyPresses.some(k => k === 'KeyR' || k === 'KeyO')) this.tryArt(0);
      // The opponent has the same R, with its ordinary native AI still owning L.
      if (!g.onlineDuel && g.time % 9 < dt && !g.inputLocked()) this.tryArt(1);
    }
    if (this.pendingDown && !this.director.busy) {
      const p = this.pendingDown; this.pendingDown = null; g.onFighterDown(p);
    }
  }
  dispose() { this.director.dispose(); }
}
