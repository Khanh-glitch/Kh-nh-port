import type { Game } from './game';
import type { Player } from './player';
import { FIGHTER_INFO } from './roster';

const footprints = new WeakMap<Player, { scale: Player['root']['scale']; radius: number; height: number }>();

/** Preserve the actual kit silhouette, not a generic unit-size actor. */
export function setStoryBossSize(boss: Player, scale: number) {
  if (!footprints.has(boss)) footprints.set(boss, { scale: boss.root.scale.clone(), radius: boss.radius, height: boss.height });
  boss.root.scale.setScalar(scale);
  boss.radius = 0.5 * scale;
  boss.height = 1.8 * scale;
}

/** Expose a roster fighter to the campaign's combat hooks, never to the BO3 controller. */
export function bindStoryBoss(g: Game, boss: Player) {
  boss.bossActor = boss.storyDuel = true;
  boss.opp = g.player;
  g.player.opp = boss;
  g.bot = boss;
}

export function releaseStoryBoss(g: Game, boss: Player) {
  if (g.bot === boss) g.bot = null;
  if (g.player.opp === boss) g.player.opp = null;
  if (g.player.target === boss) g.player.target = null;
  boss.ai = null;
  boss.opp = null;
  boss.bossActor = boss.storyDuel = false;
  const footprint = footprints.get(boss);
  if (footprint) {
    boss.root.scale.copy(footprint.scale);
    boss.radius = footprint.radius;
    boss.height = footprint.height;
    footprints.delete(boss);
  }
  boss.reachMul = boss.dmgOut = boss.armorMul = 1;
  boss.maxHp = FIGHTER_INFO[boss.char].hp;
  boss.reset();
  boss.setVisible(false);
}
