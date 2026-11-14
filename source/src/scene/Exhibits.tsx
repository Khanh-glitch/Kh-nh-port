import { Piano } from './Piano'
import { Rubik } from './Rubik'
import { Orb } from './Orb'
import { Robot } from './Robot'
import { Cinema } from './Cinema'
import { Stage } from './Stage'
import { Products } from './Products'
import { Beacon } from './Beacon'
import { VngGallery } from './VngGallery'
import { StageGate } from '../boot/stageGate'
import { STAGE } from '../boot/stages'

/**
 * The nine exhibits are committed in three groups instead of one block or nine.
 *
 * Every exhibit carries its own point/spot lights, and three.js re-links each
 * lit material whenever the scene's light counts change. Nine separate commits
 * would therefore re-link the whole island nine times — more total work than
 * the single original commit these stages replace. Three commits keep the
 * cockpit smooth while costing only two extra re-link waves, all of them
 * invisible: the island is still covered by the spacecraft, and the conductor's
 * residency pass links the definitive variants afterwards.
 */
export function Exhibits() {
  return (
    <group>
      <StageGate at={STAGE.EXHIBITS_EAST}>
        <Orb />
        <Piano />
        <Rubik />
      </StageGate>
      <StageGate at={STAGE.EXHIBITS_WEST}>
        <Robot />
        <VngGallery />
        <Cinema />
      </StageGate>
      <StageGate at={STAGE.SHOWTIME}>
        <Stage />
        <Products />
        <Beacon />
      </StageGate>
    </group>
  )
}
