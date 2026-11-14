/**
 * ORBITA · Boot stage plan.
 *
 * The island used to be committed to the scene graph in ONE React commit: sky,
 * lights, platform, nine exhibits, the SHOWTIME stage, the Reality-Write hex
 * shell and the whole UEH campus (with a dozen procedural 2048²/512² canvases)
 * were all built inside a single synchronous block. That block ran on the same
 * main thread the spacecraft cockpit animates on, which is why the cockpit
 * panels "assembled" with a few inexplicable stutters.
 *
 * The island is completely invisible while the cockpit covers it, so the build
 * is split into ordered stages. Each stage is one React commit, the conductor
 * waits for that commit to be confirmed by a real presented frame before
 * unlocking the next one, and the visitor's finished world is pixel-identical —
 * only the moment each part is constructed changes.
 *
 * STAGE BOUNDARIES AND LIGHTS
 * ───────────────────────────
 * three.js derives a program cache key from the scene's light counts
 * (`numPointLights`, `numSpotLights`, …) and re-links every lit material when
 * `lights.state.version` changes. Committing each exhibit separately would
 * therefore re-link the whole island once per exhibit — far more work than the
 * single original commit. The plan keeps the heavy, LIGHT-FREE construction
 * (platform textures, phenomena, hex shell, the entire UEH campus, foliage,
 * weather) in fine-grained stages, and groups the light-bearing exhibits into
 * three commits so the whole boot causes a handful of re-link waves instead of
 * a dozen. The definitive variants are then linked once by the conductor's
 * residency pass after the last stage is sealed.
 */

export const STAGE = {
  /** Canvas shell: sky, scene lights, player rig, post stack, paint gate. */
  CORE: 1,
  /** The island disc itself (two 2048² procedural canvases + one rim light). */
  PLATFORM: 2,
  /** Aurora / phenomena shells (no lights). */
  PHENOMENA: 3,
  /** Orb, grand piano, Rubik cube. */
  EXHIBITS_EAST: 4,
  /** Colossus arena, VNG gallery, cinema. */
  EXHIBITS_WEST: 5,
  /** SHOWTIME stage, products, energy beacon. */
  SHOWTIME: 6,
  /** Reality Rewrite shell: hex lattice, staff wall, ignition, piano sheets. */
  HEX_SHELL: 7,
  UEH_SKY: 8,
  UEH_COURTYARD: 9,
  UEH_CAMPUS_B: 10,
  UEH_CAMPUS_A: 11,
  UEH_LIBRARY: 12,
  UEH_STAGE: 13,
  UEH_CORNER: 14,
  UEH_GATE: 15,
  UEH_FOLIAGE: 16,
  UEH_WEATHER: 17,
  /** Whole-scene material rewrite + GPU residency + measured readiness. */
  SEAL: 18,
} as const

export interface StageDef {
  at: number
  label: string
  /** Relative cost, used only to report honest progress. */
  weight: number
}

export const STAGE_PLAN: StageDef[] = [
  { at: STAGE.CORE, label: 'core', weight: 3 },
  { at: STAGE.PLATFORM, label: 'platform', weight: 7 },
  { at: STAGE.PHENOMENA, label: 'phenomena', weight: 5 },
  { at: STAGE.EXHIBITS_EAST, label: 'exhibits-east', weight: 6 },
  { at: STAGE.EXHIBITS_WEST, label: 'exhibits-west', weight: 8 },
  { at: STAGE.SHOWTIME, label: 'showtime', weight: 9 },
  { at: STAGE.HEX_SHELL, label: 'hex-shell', weight: 6 },
  { at: STAGE.UEH_SKY, label: 'ueh-sky', weight: 3 },
  { at: STAGE.UEH_COURTYARD, label: 'ueh-courtyard', weight: 8 },
  { at: STAGE.UEH_CAMPUS_B, label: 'ueh-campus-b', weight: 6 },
  { at: STAGE.UEH_CAMPUS_A, label: 'ueh-campus-a', weight: 6 },
  { at: STAGE.UEH_LIBRARY, label: 'ueh-library', weight: 4 },
  { at: STAGE.UEH_STAGE, label: 'ueh-stage', weight: 4 },
  { at: STAGE.UEH_CORNER, label: 'ueh-corner', weight: 4 },
  { at: STAGE.UEH_GATE, label: 'ueh-gate', weight: 3 },
  { at: STAGE.UEH_FOLIAGE, label: 'ueh-foliage', weight: 9 },
  { at: STAGE.UEH_WEATHER, label: 'ueh-weather', weight: 5 },
  { at: STAGE.SEAL, label: 'seal', weight: 2 },
]

export const FINAL_STAGE = STAGE.SEAL

/** Weight of every stage; known up front so progress never has to guess. */
export const STAGE_WEIGHT_TOTAL = STAGE_PLAN.reduce((sum, s) => sum + s.weight, 0)
