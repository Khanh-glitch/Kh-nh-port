/** Shared Chromium launch for the ORBITA measurement harness. */
import sparticuz from '@sparticuz/chromium'
import puppeteer from 'puppeteer-core'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

/**
 * SwiftShader is the only GPU available in this sandbox. Everything measured
 * here is CPU-rasterised: shader compile *cost* and draw *cost* are not
 * production numbers. What IS faithful: which work happens on the main thread,
 * in which order, on which frame, how long the JS/GL state machine blocks, how
 * many programs are created, how many bytes are decoded, and whether the
 * readiness protocol deadlocks. Those are the questions this harness answers.
 */
export const GPU_ARGS = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  '--enable-webgl',
  '--disable-dev-shm-usage',
  '--no-sandbox',
  '--disable-setuid-sandbox',
  '--mute-audio',
  '--autoplay-policy=no-user-gesture-required',
  // This sandbox has 2 cores and 3 GB. Two SwiftShader scenes, their shader
  // caches and a software rasteriser must not be allowed to page-swap the
  // machine: under memory pressure the whole box stalls and every timing
  // becomes noise. These caps keep Chromium inside the budget.
  '--js-flags=--max-old-space-size=384 --max-semi-space-size=8',
  '--renderer-process-limit=2',
  '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
]

/**
 * The bundled NSS/NSPR set lives inside @sparticuz/chromium as a brotli tar
 * (al2023.tar.br) because the package expects Amazon Linux. Debian bookworm
 * here has no libnss3 at all, so unpack it once to a scratch dir and point
 * LD_LIBRARY_PATH at it. Kept outside the repository: it is a machine
 * dependency, not project source.
 */
async function nssLibDir() {
  const {mkdirSync, existsSync, readFileSync, writeFileSync} = await import('node:fs')
  const {brotliDecompressSync} = await import('node:zlib')
  const {execFileSync} = await import('node:child_process')
  const {tmpdir} = await import('node:os')
  const dir = join(tmpdir(), 'orbita-chromium-libs')
  if (existsSync(join(dir, 'libnss3.so'))) return dir
  mkdirSync(dir, {recursive:true})
  const br = join(import.meta.dirname, 'node_modules/@sparticuz/chromium/bin/al2023.tar.br')
  const tar = join(tmpdir(), 'orbita-al2023.tar')
  writeFileSync(tar, brotliDecompressSync(readFileSync(br)))
  execFileSync('tar', ['xf', tar, '-C', dir])
  return join(dir, 'lib')
}

export async function launch({width = 1280, height = 720, extraArgs = []} = {}) {
  const executablePath = await sparticuz.executablePath()
  const libs = await nssLibDir()
  process.env.LD_LIBRARY_PATH = [libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args: [...GPU_ARGS, `--window-size=${width},${height}`, ...extraArgs],
    defaultViewport: {width, height, deviceScaleFactor: 1},
    // SwiftShader frames can be seconds long; never let a CDP call time out
    // before the page's own main thread is free again.
    protocolTimeout: 30 * 60 * 1000,
  })
  return browser
}

export const freshProfile = () => mkdtempSync(join(tmpdir(), 'orbita-profile-'))
export {puppeteer}
