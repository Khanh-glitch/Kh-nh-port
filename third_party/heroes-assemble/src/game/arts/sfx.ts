import { audio, referencePreview } from '../audio';
import { combatSfx } from '../combatSfx';
import type { CharId } from '../roster';
type Osc = OscillatorType;

/** Existing authored event API; implementation is exclusively named OGG samples. */
export interface ArtSfx {
  activate: (hot?: boolean) => void;
  riser: (dur?: number, f0?: number, f1?: number, type?: Osc, vol?: number) => void;
  motif: (notes: number[], base: number, type?: Osc, step?: number, vol?: number, dur?: number) => void;
  chord: (notes: number[], base: number, dur?: number, type?: Osc, vol?: number) => void;
  whoosh: (dur?: number, hi?: number, vol?: number) => void;
  slash: (bright?: number) => void;
  hit: (power?: number) => void;
  boom: (size?: number) => void;
  crack: () => void;
  zap: (n?: number) => void;
  thunder: (size?: number) => void;
  shimmer: (dur?: number, base?: number) => void;
  bell: (f?: number, dur?: number) => void;
  gong: (f?: number) => void;
  drum: (n?: number, gap?: number, f?: number) => void;
  rumble: (dur?: number, vol?: number) => void;
  ice: () => void;
  fire: (dur?: number) => void;
  beam: (dur?: number, f?: number) => void;
  gun: (n?: number, gap?: number) => void;
  missile: () => void;
  heart: () => void;
  stone: () => void;
  roar: (dur?: number) => void;
  click: () => void;
  voidHum: (dur?: number) => void;
  step: (weight?: number) => void;
  kirin: (phase: "eye" | "guard" | "leader" | "coil" | "drop" | "strike" | "embers" | "draw" | "precut" | "cleave" | "ground" | "drain" | "land" | "seal" | "gather" | "send" | "ignite" | "burn" | "return" | "restrike" | "settle") => void;
  clang: (f?: number, vol?: number) => void;
  sonic: (size?: number) => void;
  crowd: (dur?: number, vol?: number) => void;
  whiz: () => void;
  jet: (dur?: number) => void;
  whistle: (dur?: number) => void;
  caw: (pitch?: number) => void;
  hoof: (vol?: number) => void;
  gallop: (n?: number, gap?: number) => void;
  carve: (f?: number) => void;
  horn: (f?: number, dur?: number) => void;
  choir: (base?: number, dur?: number) => void;
  rend: (size?: number) => void;
  drip: () => void;
  silence: () => void;
}

export function createArtSfx(owner?: object, fighter?: CharId): ArtSfx {
  return new Proxy({} as ArtSfx, { get(_target,key) {
    return (...args: unknown[]) => {
      if (!audio.ctx || audio.muted || audio.referenceOnly || referencePreview()) return;
      combatSfx.play(String(key),args,owner,fighter);
    };
  } });
}
export const artSfx = createArtSfx();
