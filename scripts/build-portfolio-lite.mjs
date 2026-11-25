#!/usr/bin/env node
// Rebuild the user-provided 2D source and publish the single-file app locally.
// npm ci --prefix portfolio-lite (once), then node scripts/build-portfolio-lite.mjs
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { liteSourceHash } from './lite-source-hash.mjs'
const result = spawnSync('npm', ['run', 'build', '--prefix', 'portfolio-lite'], {stdio:'inherit'})
if (result.status !== 0) process.exit(result.status || 1)
const target = 'assets/immersive/lite'
rmSync(target, {recursive:true, force:true})
mkdirSync(target, {recursive:true})
cpSync('portfolio-lite/dist', target, {recursive:true})
writeFileSync(target + '/source-hash.json', JSON.stringify({sha256:liteSourceHash()})+'\n')
console.log('HX9_LITE_BUILD_PASS')
