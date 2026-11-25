import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const hero=readFileSync('portfolio-lite/src/components/Hero.tsx','utf8')
const loader=readFileSync('portfolio-lite/src/components/Loader.tsx','utf8')
const ship=readFileSync('assets/immersive/src/SpaceScene.js','utf8')
const embedded=JSON.parse(readFileSync('assets/immersive/index.html','utf8').match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports['ship/components/SpaceScene']
assert(hero.includes('if (!ready) return;') && hero.includes('}, [ready]);'))
assert(loader.includes('now - lastNoise < 100'))
assert(hero.includes('|| reduced ? 125 : 16'), 'visible 2D hero should not be limited to 20fps on a 60Hz display')
assert(ship.includes('Math.min(1024, renderer.capabilities.maxCubemapSize)'))
assert(!ship.includes('startupQuality'))
assert.equal(Buffer.from(embedded.split(',')[1],'base64').toString('utf8'),ship,'run the HX-9 runtime sync before building')
console.log('STARTUP_2D_HERO_CADENCE_AND_3D_QUALITY_RESTORATION_PASS')
