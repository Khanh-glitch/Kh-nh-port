import type { CharId } from '../roster';
import type { ArtDef } from './director';
import { ARTS_1 } from './arts1';
import { ARTS_2 } from './arts2';
import { ARTS_3 } from './arts3';

export const ALL_ARTS: ArtDef[] = [...ARTS_1, ...ARTS_2, ...ARTS_3];
export const ART_BY_CHAR = Object.fromEntries(ALL_ARTS.map(a => [a.id, a])) as Record<CharId, ArtDef>;
export { TEAM_ARTS, teamArtFor, teamArtsFor } from './teamArts';
export { ArtDirector } from './director';
export type { ArtDef, TeamArtDef } from './director';
