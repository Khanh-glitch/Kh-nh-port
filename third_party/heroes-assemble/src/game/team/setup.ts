import { FIGHTERS, isCharId, savedFighter, type CharId } from '../roster';
import { LEVELS } from '../duelLevels';

export type TeamRoster = [CharId, CharId, CharId];
export interface TeamSetup { human: TeamRoster; foe: TeamRoster; level: number; training?: boolean }
export const DEFAULT_TEAM: TeamSetup = { human: ['thor', 'odin', 'loki'], foe: ['shiva', 'vishnu', 'brahma'], level: 1, training: false };

export function validTeamRoster(value: unknown): value is TeamRoster {
  return Array.isArray(value) && value.length === 3 && [...value].every(isCharId) && new Set(value).size === 3;
}

/** Keep valid slots from a previous draft; replace only removed/duplicate slots. */
export function savedTeamRoster(value: unknown, fallback: TeamRoster): TeamRoster {
  if (validTeamRoster(value)) return [...value];
  if (!Array.isArray(value) || value.length !== 3) return [...fallback];
  const roster = value.map(savedFighter);
  const used = new Set<CharId>();
  for (let i = 0; i < 3; i++) {
    const id = roster[i];
    if (!id || used.has(id)) roster[i] = undefined;
    else used.add(id);
  }
  for (let i = 0; i < 3; i++) if (!roster[i]) {
    const id = [...fallback, ...FIGHTERS].find(candidate => !used.has(candidate))!;
    roster[i] = id; used.add(id);
  }
  return roster as TeamRoster;
}

export function validTeamSetup(setup: TeamSetup) {
  return validTeamRoster(setup.human) && validTeamRoster(setup.foe) && Number.isInteger(setup.level) && setup.level >= 0 && setup.level < LEVELS.length;
}
