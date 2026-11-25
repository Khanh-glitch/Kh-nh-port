#!/usr/bin/env node
// Build the supplied game engine as a lazy browser module for both 2D and glass.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {mkdirSync} from 'node:fs'
const require=createRequire(resolve('portfolio-lite/package.json'))
const esbuild=require('esbuild')
const source=resolve('third_party/heroes-assemble')
mkdirSync('assets/immersive/games',{recursive:true})
await esbuild.build({entryPoints:[resolve(source,'portfolio-duel.ts')],outfile:'assets/immersive/games/heroes-duel.js',bundle:true,minify:true,format:'esm',platform:'browser',target:'es2022',nodePaths:[resolve('portfolio-lite/node_modules')],alias:{'@':resolve(source,'src')},legalComments:'inline'})
console.log('HEROES_DUEL_ENGINE_BUILD_PASS')
