#!/usr/bin/env node
// Photograph headless WebGL2 CLI: render, inspect, mask, match, validate, export & sidecars.
// Drives Photograph's real TypeScript WebGL2 engine via Vite + Playwright (WebKit first).
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SCRIPT_FILE = (() => {
  const raw = fileURLToPath(import.meta.url)
  try {
    return fs.realpathSync(raw)
  } catch {
    return raw
  }
})()
const SCRIPT_DIR = path.dirname(SCRIPT_FILE)
const SKILL_DIR = path.resolve(SCRIPT_DIR, '..')
const CACHE_DIR = path.join(os.tmpdir(), 'photograph-skill-cache')

const MAX_SIDECAR_BYTES = 24 * 1024 * 1024
const MAX_MASKS = 10
const MAX_SPOTS = 48
const MASK_RES = 768
const MASK_BYTES = MASK_RES * MASK_RES
const LABELS = ['', 'red', 'amber', 'green', 'blue', 'purple']
const OWNED_SIDECAR_APPS = new Set(['photograph', 'vignette', 'com.photograph.app', 'brightloom', 'safelight', 'lumens'])
const OWNED_REPLACE_APPS = new Set(['photograph', 'vignette', 'com.photograph.app'])
const PHOTO_EXTENSIONS = [
  'cr2', 'cr3', 'crw', 'nef', 'nrw', 'arw', 'srf', 'sr2', 'arq', 'dng', 'raf', 'orf', 'ori',
  'rw2', 'rwl', 'pef', 'srw', 'x3f', '3fr', 'fff', 'iiq', 'mos', 'erf', 'kdc', 'dcr', 'dcs',
  'mrw', 'mef', 'gpr', 'raw', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'bmp', 'heic', 'heif',
]
const MIME_BY_EXT = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
}

const VALUE_FLAGS = new Set([
  '--recipe', '--out-dir', '--long', '--photograph-dir', '--out', '--mask-overlay', '--crop-100',
  '--kind', '--point', '--edge-shift', '--edge-feather', '--op', '--group', '--name', '--out-recipe',
  '--overlay-out', '--fmt', '--q', '--sharp', '--target', '--layout',
])
const BOOL_FLAGS = new Set([
  '--clip', '--pair', '--split', '--refine', '--no-exif', '--no-frame', '--force', '--help', '-h',
])

class CliError extends Error {
  constructor(message, exitCode = 1) {
    super(message)
    this.exitCode = exitCode
  }
}

const HELP = `Photograph Headless WebGL2 CLI — render, analyze, mask, validate, export & sidecars

Usage:
  photograph_cli.mjs <command> [arguments] [options]
  photograph_cli.mjs --help
  photograph_cli.mjs <command> --help

Global options:
  --photograph-dir <dir>   Photograph repository root (default: PHOTOGRAPH_DIR env, <skill>/.photograph-dir,
                           or walk up from this script looking for src/engine/gl/engine.ts)
  -h, --help               Show this help (or help for one command)

Commands:
  1) inspect <photo> [--recipe <file>] [--out-dir <dir>] [--long 1280]
       Decode RAW or bitmap through Photograph's engine. Reports computeStats, sceneGuess, autoLevel,
       focusScore, autoParams, exact per-channel RGB/luma clipping %, and sky/subject/skin mask coverages.
       With --out-dir writes original.png (current render if --recipe given) and clipping.png
       (red >=252 highlights, blue <=3 shadows, darkened midtones).

  2) render <photo> --recipe <file> --out <preview.png> [--long 1280] [--clip]
       [--mask-overlay <idx:ruby|bw|outline>] [--pair] [--split] [--crop-100 <u,v[,size]>]
       Renders through EngineSession.renderGL (CPU fallback if WebGL2 unavailable). Writes PNG (or JPEG
       for .jpg/.jpeg). --clip overlays red highlights (any RGB >=253) and cyan shadows (any RGB <=2).
       --pair/--split compares against the neutral render keeping geo & spots. --crop-100 renders a
       true 1:1 native-pixel crop centered at normalized (u,v), default size 512.
       Prints JSON telemetry: width, height, glMode, rawActive, percentiles, meanLuma, clip, focusScore.

  3) auto-mask <photo> --recipe <file> --kind <sky|subject|skin|background|object>
       [--point <u,v>] [--refine] [--edge-shift <-50..50>] [--edge-feather <0..100>]
       [--op <add|sub|int>] [--group <headIdx>] [--name <label>]
       --out-recipe <file> [--overlay-out <mask.png>]
       Runs detectMask / selectObject(u,v) / refineMask / setMaskEdge. With --op and --group inserts the
       mask as a boolean layer component; otherwise appends a new layer head (max 10 masks).
       Writes a full Photograph v2 sidecar (base64 768x768 raster & base) and optional ruby overlay preview.

  4) match-vibe <ref-photo> <target-photo> [--recipe <file>] --out-recipe <file>
       Decodes both analysis grids, runs matchVibe(refGrid, targetGrid, currentRecipe) and writes a v2 sidecar.

  5) validate <recipe.json>
       Validates a sidecar (v1/v2) or bare recipe object in pure Node. Reports valid, format
       (sidecar-v1 | sidecar-v2 | bare-recipe), warnings (unknown keys, clamped values, truncated masks/spots,
       invalid mask rasters) and summary. Exits non-zero when unparseable or an invalid sidecar wrapper.

  6) export <photo> --recipe <file> --out <file> [--fmt jpg|png|webp] [--q 92] [--long <px>]
       [--sharp 0|1|2|3] [--target post|story] [--layout pair|split] [--no-exif] [--no-frame]
       Decodes full-resolution original and runs renderExport (tiled 1536px WebGL2, output sharpening,
       frames/text, social targets, privacy-safe EXIF). Prints JSON: out, fmt, width, height, bytes.

  7) save-sidecar <photo> --recipe <file> [--force]
       Mirrors Photograph's library.rs safety rules: verifies <photo> is a regular non-symlink supported
       photo, validates/serializes a Photograph v2 sidecar to <photo>.vignette.json, refuses to follow
       symlinks or replace non-Photograph-owned files. Requires --force to replace an existing valid
       Photograph sidecar (atomic temp file + rename). Never modifies <photo>.

Notes:
  * --recipe accepts either a full Photograph sidecar ({ app, v, recipe, ... }) or a bare recipe object.
  * All commands print pretty JSON to stdout; errors and diagnostics go to stderr.
`

function commandHelp(cmd) {
  const map = {
    inspect: `Usage: photograph_cli.mjs inspect <photo> [--recipe <file>] [--out-dir <dir>] [--long 1280] [--photograph-dir <dir>]`,
    render: `Usage: photograph_cli.mjs render <photo> --recipe <file> --out <preview.png> [--long 1280] [--clip] [--mask-overlay <idx:ruby|bw|outline>] [--pair] [--split] [--crop-100 <u,v[,size]>] [--photograph-dir <dir>]`,
    'auto-mask': `Usage: photograph_cli.mjs auto-mask <photo> --recipe <file> --kind <sky|subject|skin|background|object> [--point <u,v>] [--refine] [--edge-shift <-50..50>] [--edge-feather <0..100>] [--op <add|sub|int>] [--group <headIdx>] [--name <label>] --out-recipe <file> [--overlay-out <mask.png>] [--photograph-dir <dir>]`,
    'match-vibe': `Usage: photograph_cli.mjs match-vibe <ref-photo> <target-photo> [--recipe <file>] --out-recipe <file> [--photograph-dir <dir>]`,
    validate: `Usage: photograph_cli.mjs validate <recipe.json> [--photograph-dir <dir>]`,
    export: `Usage: photograph_cli.mjs export <photo> --recipe <file> --out <file> [--fmt jpg|png|webp] [--q 92] [--long <px>] [--sharp 0|1|2|3] [--target post|story] [--layout pair|split] [--no-exif] [--no-frame] [--photograph-dir <dir>]`,
    'save-sidecar': `Usage: photograph_cli.mjs save-sidecar <photo> --recipe <file> [--force] [--photograph-dir <dir>]`,
  }
  return map[cmd] || HELP
}

function parseArgs(argv) {
  const flags = {}
  const positional = []
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--') {
      positional.push(...argv.slice(i + 1))
      break
    }
    if (arg.startsWith('-') && arg !== '-') {
      let name = arg
      let value
      const eq = arg.indexOf('=')
      if (eq > 0 && arg.startsWith('--')) {
        name = arg.slice(0, eq)
        value = arg.slice(eq + 1)
      }
      if (BOOL_FLAGS.has(name)) {
        if (value !== undefined) throw new CliError(`Flag ${name} does not take a value.`, 2)
        flags[name] = true
      } else if (VALUE_FLAGS.has(name)) {
        if (value === undefined) {
          if (i + 1 >= argv.length) throw new CliError(`Flag ${name} requires a value.`, 2)
          value = argv[++i]
        }
        flags[name] = value
      } else {
        throw new CliError(`Unknown flag: ${name}`, 2)
      }
    } else {
      positional.push(arg)
    }
  }
  return { flags, positional }
}

function printJson(obj) {
  process.stdout.write(JSON.stringify(obj, null, 2) + '\n')
}

function isRecord(v) {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function isSupportedPhoto(p) {
  const ext = path.extname(p).slice(1).toLowerCase()
  return PHOTO_EXTENSIONS.includes(ext)
}

function resolvePhotographDir(flagValue) {
  const looksLikePhoto = (dir) => {
    try {
      return fs.statSync(path.join(dir, 'src/engine/gl/engine.ts')).isFile()
    } catch {
      return false
    }
  }
  if (flagValue) {
    const dir = path.resolve(flagValue)
    if (!looksLikePhoto(dir)) {
      throw new CliError(`--photograph-dir is not a Photograph repository (missing src/engine/gl/engine.ts): ${dir}`)
    }
    return dir
  }
  if (process.env.PHOTOGRAPH_DIR) {
    const dir = path.resolve(process.env.PHOTOGRAPH_DIR)
    if (!looksLikePhoto(dir)) {
      throw new CliError(`PHOTOGRAPH_DIR is not a Photograph repository (missing src/engine/gl/engine.ts): ${dir}`)
    }
    return dir
  }
  const pointerFile = path.join(SKILL_DIR, '.photograph-dir')
  if (fs.existsSync(pointerFile)) {
    let line = ''
    try {
      line = fs.readFileSync(pointerFile, 'utf8').split(/\r?\n/)[0].trim()
    } catch (error) {
      throw new CliError(`Could not read ${pointerFile}: ${error.message}`)
    }
    if (line) {
      const dir = path.resolve(SKILL_DIR, line)
      if (!looksLikePhoto(dir)) {
        throw new CliError(`${pointerFile} does not point to a Photograph repository (missing src/engine/gl/engine.ts): ${dir}`)
      }
      return dir
    }
  }
  let dir = SKILL_DIR
  while (true) {
    if (looksLikePhoto(dir)) return dir
    const parent = path.dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  throw new CliError(
    'Could not locate the Photograph repository. Pass --photograph-dir <dir>, set PHOTOGRAPH_DIR, or create .photograph-dir in the skill folder.',
  )
}

const viteCache = new Map()
async function getVite(photographDir) {
  if (viteCache.has(photographDir)) return viteCache.get(photographDir)
  const req = createRequire(path.join(photographDir, 'package.json'))
  let resolved
  try {
    resolved = req.resolve('vite')
  } catch (error) {
    throw new CliError(`Could not resolve "vite" from ${photographDir}/node_modules. Run pnpm install in the Photograph repo. (${error.message})`)
  }
  const mod = await import(pathToFileURL(resolved).href)
  const entry = { vite: mod, req }
  viteCache.set(photographDir, entry)
  return entry
}

function hashHarness(entryFile, photographDir) {
  const hash = crypto.createHash('sha256')
  hash.update('photograph-harness-v1\0')
  hash.update(fs.readFileSync(entryFile))
  const files = []
  const walk = (dir) => {
    let entries
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of entries) {
      const p = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(p)
      else if (entry.isFile()) files.push(p)
    }
  }
  walk(path.join(photographDir, 'src/engine'))
  const sidecar = path.join(photographDir, 'src/storage/sidecar.ts')
  if (fs.existsSync(sidecar)) files.push(sidecar)
  let latest = 0
  for (const file of files) {
    try {
      const st = fs.statSync(file)
      latest = Math.max(latest, st.mtimeMs)
      hash.update(path.relative(photographDir, file))
      hash.update(String(st.mtimeMs))
    } catch {
      // Ignore files removed during hashing.
    }
  }
  hash.update(String(latest))
  return hash.digest('hex').slice(0, 16)
}

async function ensureHarnessBundle(photographDir) {
  fs.mkdirSync(CACHE_DIR, { recursive: true })
  const entry = path.join(SCRIPT_DIR, 'harness-entry.ts')
  if (!fs.existsSync(entry)) throw new CliError(`Missing harness entry: ${entry}`)
  const hash = hashHarness(entry, photographDir)
  const outFile = path.join(CACHE_DIR, `harness-${hash}.js`)
  if (fs.existsSync(outFile) && fs.statSync(outFile).size > 0) {
    return { file: outFile, cached: true, hash }
  }
  const { vite } = await getVite(photographDir)
  const result = await vite.build({
    configFile: false,
    publicDir: false,
    logLevel: 'error',
    root: photographDir,
    resolve: { alias: { '@photograph': path.join(photographDir, 'src') } },
    build: {
      write: false,
      target: 'safari16.4',
      minify: false,
      lib: { entry, name: 'photographSkill', formats: ['iife'] },
    },
  })
  const bundle = Array.isArray(result) ? result[0] : result
  const chunk = bundle?.output?.find?.((o) => o.type === 'chunk') ?? bundle?.output?.[0]
  if (!chunk?.code) throw new CliError('Vite did not produce a harness bundle.')
  const tmp = `${outFile}.tmp-${process.pid}-${Date.now()}`
  fs.writeFileSync(tmp, chunk.code)
  fs.renameSync(tmp, outFile)
  return { file: outFile, cached: false, hash }
}

async function loadNodeSidecar(photographDir) {
  fs.mkdirSync(CACHE_DIR, { recursive: true })
  const files = [
    path.join(photographDir, 'src/storage/sidecar.ts'),
    path.join(photographDir, 'src/engine/model/recipe.ts'),
    path.join(photographDir, 'src/engine/model/looks.ts'),
    path.join(photographDir, 'src/engine/math/color.ts'),
  ]
  const hash = crypto.createHash('sha256')
  hash.update('photograph-sidecar-node-v1\0')
  for (const file of files) {
    hash.update(file)
    hash.update(fs.readFileSync(file))
  }
  const key = hash.digest('hex').slice(0, 16)
  const outFile = path.join(CACHE_DIR, `sidecar-node-${key}.mjs`)
  if (!fs.existsSync(outFile) || fs.statSync(outFile).size === 0) {
    const { vite } = await getVite(photographDir)
    const entryFile = path.join(CACHE_DIR, `sidecar-entry-${key}.ts`)
    const q = (rel) => JSON.stringify(path.join(photographDir, rel))
    fs.writeFileSync(
      entryFile,
      [
        `export { tryParseSidecar, sanitizeRecipe, serializeSidecar } from ${q('src/storage/sidecar.ts')};`,
        `export { newRecipe, rangeOf, MAX_MASKS, MAX_SPOTS, MASK_RES, FRAME_STYLES, FRAME_ASPECTS, TEXT_FONTS } from ${q('src/engine/model/recipe.ts')};`,
        `export { lookIds } from ${q('src/engine/model/looks.ts')};`,
      ].join('\n'),
    )
    const result = await vite.build({
      configFile: false,
      publicDir: false,
      logLevel: 'error',
      root: photographDir,
      build: {
        write: false,
        target: 'node20',
        minify: false,
        lib: { entry: entryFile, formats: ['es'], fileName: 'sidecar-node' },
      },
    })
    const bundle = Array.isArray(result) ? result[0] : result
    const chunk = bundle?.output?.find?.((o) => o.type === 'chunk') ?? bundle?.output?.[0]
    if (!chunk?.code) throw new CliError('Failed to bundle Photograph sidecar validation module.')
    const tmp = `${outFile}.tmp-${process.pid}-${Date.now()}`
    fs.writeFileSync(tmp, chunk.code)
    fs.renameSync(tmp, outFile)
  }
  return import(pathToFileURL(outFile).href)
}

function resolveFlashrawDir(photographDir) {
  const candidates = [
    path.join(photographDir, 'public/lib/flashraw'),
    path.join(photographDir, 'lib/flashraw'),
  ]
  for (const dir of candidates) {
    try {
      if (fs.statSync(path.join(dir, 'worker.browser.js')).isFile()) return dir
    } catch {
      // Try the next location.
    }
  }
  for (const dir of candidates) {
    try {
      if (fs.statSync(dir).isDirectory()) return dir
    } catch {
      // Try the next location.
    }
  }
  return candidates[0]
}

function mimeForPath(file) {
  return MIME_BY_EXT[path.extname(file).toLowerCase()] || 'application/octet-stream'
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > 512 * 1024 * 1024) {
        reject(new Error('Upload exceeds 512 MB limit.'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

function createHarnessServer(state) {
  const uploads = new Map()
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1')
      if (req.method === 'GET' && url.pathname === '/') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
        res.end(
          '<!doctype html><html><head><meta charset="utf-8"><title>Photograph CLI</title></head>' +
            '<body><script src="/harness.js"></script></body></html>',
        )
        return
      }
      if (req.method === 'GET' && url.pathname === '/harness.js') {
        res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'no-store' })
        res.end(state.bundleCode)
        return
      }
      if (req.method === 'GET' && url.pathname === '/favicon.ico') {
        res.writeHead(204)
        res.end()
        return
      }
      if (
        req.method === 'GET' &&
        (url.pathname === '/photo' || url.pathname === '/ref-photo' || url.pathname === '/recipe')
      ) {
        const file =
          url.pathname === '/photo'
            ? state.photoPath
            : url.pathname === '/ref-photo'
              ? state.refPhotoPath
              : state.recipePath
        if (!file) {
          res.writeHead(404)
          res.end('not found')
          return
        }
        let st
        try {
          st = fs.statSync(file)
        } catch {
          res.writeHead(404)
          res.end('not found')
          return
        }
        res.writeHead(200, {
          'content-type':
            url.pathname === '/recipe' ? 'application/json; charset=utf-8' : mimeForPath(file),
          'content-length': st.size,
          'cache-control': 'no-store',
        })
        fs.createReadStream(file).pipe(res)
        return
      }
      if (req.method === 'GET' && url.pathname.startsWith('/lib/flashraw/')) {
        const rel = decodeURIComponent(url.pathname.slice('/lib/flashraw/'.length))
        const root = path.resolve(state.flashrawDir)
        const file = path.resolve(root, rel)
        if (!file.startsWith(root + path.sep)) {
          res.writeHead(400)
          res.end('bad path')
          return
        }
        let st
        try {
          st = fs.statSync(file)
        } catch {
          res.writeHead(404)
          res.end('not found')
          return
        }
        if (!st.isFile()) {
          res.writeHead(404)
          res.end('not found')
          return
        }
        res.writeHead(200, {
          'content-type': mimeForPath(file),
          'content-length': st.size,
          'cache-control': 'no-store',
        })
        fs.createReadStream(file).pipe(res)
        return
      }
      if (req.method === 'POST' && url.pathname === '/__upload') {
        const key = url.searchParams.get('key')
        if (!key) {
          res.writeHead(400)
          res.end('missing key')
          return
        }
        const body = await readRequestBody(req)
        uploads.set(key, body)
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ ok: true, bytes: body.length }))
        return
      }
      res.writeHead(404)
      res.end('not found')
    } catch (error) {
      try {
        res.writeHead(500)
        res.end(String(error?.message || error))
      } catch {
        // Response already started.
      }
    }
  })
  return { server, uploads }
}

function requirePhotoFile(photo, label = 'photo') {
  if (!photo) throw new CliError(`Missing ${label} path.`, 2)
  const abs = path.resolve(photo)
  let st
  try {
    st = fs.statSync(abs)
  } catch {
    throw new CliError(`${label} not found: ${abs}`)
  }
  if (!st.isFile()) throw new CliError(`${label} is not a regular file: ${abs}`)
  return abs
}

function requireFile(file, label) {
  if (!file) throw new CliError(`Missing ${label} path.`, 2)
  const abs = path.resolve(file)
  let st
  try {
    st = fs.statSync(abs)
  } catch {
    throw new CliError(`${label} not found: ${abs}`)
  }
  if (!st.isFile()) throw new CliError(`${label} is not a regular file: ${abs}`)
  return abs
}

function writeUpload(uploads, key, destPath) {
  const buf = uploads.get(key)
  if (!buf) throw new CliError(`Internal error: missing output "${key}".`)
  const abs = path.resolve(destPath)
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  fs.writeFileSync(abs, buf)
  return abs
}

function parseNumber(value, name, fallback) {
  if (value === undefined) return fallback
  const n = Number(value)
  if (!Number.isFinite(n)) throw new CliError(`${name} must be a number (got "${value}").`, 2)
  return n
}

function parseInteger(value, name, fallback) {
  if (value === undefined) return fallback
  const n = Number(value)
  if (!Number.isFinite(n) || !Number.isInteger(n)) throw new CliError(`${name} must be an integer (got "${value}").`, 2)
  return n
}

async function runInBrowser(photographDir, statePaths, fnName, args) {
  const req = createRequire(path.join(photographDir, 'package.json'))
  let pw = null
  let lastPlaywrightError = null
  for (const spec of ['@playwright/test', 'playwright', 'playwright-core']) {
    try {
      pw = req(spec)
      break
    } catch (error) {
      lastPlaywrightError = error
    }
  }
  if (!pw) {
    throw new CliError(
      `Could not resolve Playwright from ${photographDir}/node_modules. Run pnpm install in the Photograph repo. (${lastPlaywrightError?.message || 'not found'})`,
    )
  }
  const bundleInfo = await ensureHarnessBundle(photographDir)
  const state = {
    bundleCode: fs.readFileSync(bundleInfo.file, 'utf8'),
    photoPath: statePaths.photoPath ?? null,
    refPhotoPath: statePaths.refPhotoPath ?? null,
    recipePath: statePaths.recipePath ?? null,
    flashrawDir: resolveFlashrawDir(photographDir),
  }
  const { server, uploads } = createHarnessServer(state)
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const port = server.address().port
  let browser = null
  try {
    const launchErrors = []
    for (const name of ['webkit', 'chromium', 'firefox']) {
      if (!pw[name]) continue
      try {
        browser = await pw[name].launch({ headless: true })
        break
      } catch (error) {
        launchErrors.push(`${name}: ${String(error?.message || error).split('\n')[0]}`)
      }
    }
    if (!browser) {
      throw new CliError(`Could not launch a Playwright browser (tried webkit, chromium, firefox): ${launchErrors.join('; ')}`)
    }
    const context = await browser.newContext()
    const page = await context.newPage()
    page.setDefaultTimeout(180000)
    const pageErrors = []
    page.on('pageerror', (error) => pageErrors.push(String(error?.message || error)))
    page.on('console', (msg) => {
      if (msg.type() === 'error') pageErrors.push(msg.text())
    })
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 60000 })
    try {
      await page.waitForFunction(() => !!window.photographSkill, null, { timeout: 30000 })
    } catch {
      throw new CliError(
        'The Photograph harness bundle failed to initialize.' +
          (pageErrors.length ? `\nPage errors:\n${pageErrors.join('\n')}` : ''),
      )
    }
    let result
    try {
      result = await page.evaluate(
        async ({ fnName: fn, args: a }) => {
          const target = window.photographSkill?.[fn]
          if (typeof target !== 'function') throw new Error('Harness function not found: ' + fn)
          return await target(a)
        },
        { fnName, args },
      )
    } catch (error) {
      let message = String(error?.message || error)
      message = message.replace(/^page\.evaluate:\s*/, '')
      if (pageErrors.length) message += `\nPage errors:\n${pageErrors.join('\n')}`
      throw new CliError(message)
    }
    return { result, uploads, bundleInfo }
  } finally {
    if (browser) await browser.close().catch(() => {})
    await new Promise((resolve) => server.close(() => resolve()))
  }
}

// ---------------------------------------------------------------------------
// validate (pure Node)
// ---------------------------------------------------------------------------

function decodeRasterValid(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length % 4 !== 0) return false
  if (value.length > Math.ceil(MASK_BYTES / 3) * 4) return false
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(value)) return false
  try {
    return Buffer.from(value, 'base64').length === MASK_BYTES
  } catch {
    return false
  }
}

function validateRecipeText(text, mod) {
  const warnings = []
  const errors = []
  if (typeof text !== 'string') {
    return { valid: false, format: null, errors: ['File could not be read as text.'], warnings, summary: null }
  }
  if (Buffer.byteLength(text, 'utf8') > MAX_SIDECAR_BYTES) {
    return { valid: false, format: null, errors: ['Sidecar data exceeds the 24 MB limit.'], warnings, summary: null }
  }
  let raw
  try {
    raw = JSON.parse(text)
  } catch (error) {
    return { valid: false, format: null, errors: [`Invalid JSON: ${error.message}`], warnings, summary: null }
  }
  if (!isRecord(raw)) {
    return { valid: false, format: null, errors: ['Top-level JSON value must be an object.'], warnings, summary: null }
  }

  let format
  let rawRecipe = null
  let parsed = null
  if ('recipe' in raw) {
    format = raw.v === 1 ? 'sidecar-v1' : 'sidecar-v2'
    const sidecarKeys = ['app', 'v', 'recipe', 'rating', 'flag', 'label', 'saved']
    for (const key of Object.keys(raw)) {
      if (!sidecarKeys.includes(key)) warnings.push(`unknown sidecar key "${key}" dropped`)
    }
    if (!('app' in raw)) warnings.push('sidecar is missing its "app" ownership marker')
    else if (typeof raw.app !== 'string' || !OWNED_SIDECAR_APPS.has(raw.app.toLowerCase())) {
      errors.push(`sidecar app ${JSON.stringify(raw.app)} is not owned by Photograph`)
    }
    if (!('v' in raw)) warnings.push('sidecar is missing its "v" version (expected 2)')
    else if (raw.v !== 1 && raw.v !== 2) errors.push(`sidecar v must be 1 or 2 (got ${JSON.stringify(raw.v)})`)
    if (!isRecord(raw.recipe)) errors.push('sidecar "recipe" must be an object')
    else rawRecipe = raw.recipe
    if (errors.length === 0) {
      parsed = mod.tryParseSidecar(text)
      if (!parsed) errors.push('Sidecar could not be parsed by Photograph (invalid wrapper or recipe).')
    }
  } else {
    format = 'bare-recipe'
    rawRecipe = raw
    parsed = { recipe: mod.sanitizeRecipe(raw), rating: 0, flag: 0, label: '' }
  }

  if (rawRecipe && isRecord(rawRecipe)) {
    const sample = mod.newRecipe()
    const recipeKeys = new Set(Object.keys(sample))
    const sliderKeys = Object.keys(sample).filter((k) => typeof sample[k] === 'number')
    for (const key of Object.keys(rawRecipe)) {
      if (!recipeKeys.has(key)) warnings.push(`unknown recipe key "${key}" dropped`)
    }
    for (const key of sliderKeys) {
      if (!(key in rawRecipe)) continue
      const value = rawRecipe[key]
      const [lo, hi] = mod.rangeOf(key)
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        warnings.push(`slider "${key}" has invalid value ${JSON.stringify(value)} — reset to ${sample[key]}`)
      } else if (value < lo || value > hi) {
        warnings.push(`slider "${key}" clamped from ${value} to ${Math.min(hi, Math.max(lo, value))} (range ${lo}..${hi})`)
      }
    }
    if ('look' in rawRecipe) {
      const look = rawRecipe.look
      const customLook = /^(my|cl)-[\w-]{1,60}$/
      if (typeof look !== 'string' || !(mod.lookIds.includes(look) || customLook.test(look))) {
        warnings.push(`unknown look ${JSON.stringify(look)} — reset to "none"`)
      }
    }
    if ('curve' in rawRecipe) {
      if (!isRecord(rawRecipe.curve)) warnings.push('curve must be an object — reset to identity')
      else {
        for (const ch of ['rgb', 'r', 'g', 'b']) {
          if (!(ch in rawRecipe.curve)) continue
          const curve = rawRecipe.curve[ch]
          if (!Array.isArray(curve) || curve.length < 2 || curve.length > 12) {
            warnings.push(`curve.${ch} must have 2..12 points — reset to identity`)
            continue
          }
          let bad = false
          let clamped = false
          for (const pt of curve) {
            if (!Array.isArray(pt) || pt.length < 2) {
              bad = true
              break
            }
            for (let j = 0; j < 2; j++) {
              if (typeof pt[j] !== 'number' || !Number.isFinite(pt[j])) {
                bad = true
                break
              }
              if (pt[j] < 0 || pt[j] > 1) clamped = true
            }
            if (bad) break
          }
          if (bad) warnings.push(`curve.${ch} has invalid points — reset to identity`)
          else if (clamped) warnings.push(`curve.${ch} points were clamped to 0..1`)
        }
      }
    }
    if ('hsl' in rawRecipe) {
      const hsl = rawRecipe.hsl
      if (!Array.isArray(hsl)) warnings.push('hsl must be an array of 8 bands — reset to neutral')
      else {
        if (hsl.length > 8) warnings.push(`hsl has ${hsl.length} bands — extra bands dropped (max 8)`)
        for (let i = 0; i < Math.min(8, hsl.length); i++) {
          const band = hsl[i]
          if (!Array.isArray(band) || band.length < 3) {
            warnings.push(`hsl[${i}] is invalid — reset to [0,0,0]`)
            continue
          }
          for (let j = 0; j < 3; j++) {
            const n = band[j]
            if (typeof n !== 'number' || !Number.isFinite(n) || n < -100 || n > 100) {
              warnings.push(`hsl[${i}] values clamped to -100..100`)
              break
            }
          }
        }
      }
    }
    if ('grade' in rawRecipe) {
      const grade = rawRecipe.grade
      if (!isRecord(grade)) warnings.push('grade must be an object — reset to neutral')
      else {
        for (const zone of ['sh', 'mid', 'hi']) {
          if (!(zone in grade)) continue
          const arr = grade[zone]
          if (!Array.isArray(arr) || arr.length < 3 || arr.slice(0, 3).some((v) => typeof v !== 'number' || !Number.isFinite(v))) {
            warnings.push(`grade.${zone} is invalid — reset/clamped`)
            continue
          }
          if (arr[1] < 0 || arr[1] > 100 || arr[2] < -100 || arr[2] > 100) {
            warnings.push(`grade.${zone} saturation/luminance clamped to range`)
          }
        }
        if ('blend' in grade && (typeof grade.blend !== 'number' || !Number.isFinite(grade.blend) || grade.blend < 0 || grade.blend > 100)) {
          warnings.push('grade.blend clamped to 0..100')
        }
        if ('balance' in grade && (typeof grade.balance !== 'number' || !Number.isFinite(grade.balance) || grade.balance < -100 || grade.balance > 100)) {
          warnings.push('grade.balance clamped to -100..100')
        }
      }
    }
    if ('geo' in rawRecipe) {
      const geo = rawRecipe.geo
      if (!isRecord(geo)) warnings.push('geo must be an object — reset to defaults')
      else {
        if ('crop' in geo) {
          const crop = geo.crop
          if (!Array.isArray(crop) || crop.length !== 4 || crop.some((v) => typeof v !== 'number' || !Number.isFinite(v))) {
            warnings.push('geo.crop must be [x,y,w,h] — reset/clamped')
          } else {
            const [x, y, w, h] = crop
            if (x < 0 || x > 0.98 || y < 0 || y > 0.98 || w < 0.02 || h < 0.02 || x + w > 1.000001 || y + h > 1.000001) {
              warnings.push('geo.crop was clamped to a valid crop rectangle')
            }
          }
        }
        if ('angle' in geo && (typeof geo.angle !== 'number' || !Number.isFinite(geo.angle) || geo.angle < -45 || geo.angle > 45)) {
          warnings.push('geo.angle clamped to -45..45')
        }
        if ('rot' in geo && (typeof geo.rot !== 'number' || !Number.isFinite(geo.rot) || geo.rot < -8 || geo.rot > 8 || !Number.isInteger(geo.rot))) {
          warnings.push('geo.rot normalized to 0..3 quarter turns')
        }
        if ('perspV' in geo && (typeof geo.perspV !== 'number' || !Number.isFinite(geo.perspV) || geo.perspV < -100 || geo.perspV > 100)) {
          warnings.push('geo.perspV clamped to -100..100')
        }
        if ('perspH' in geo && (typeof geo.perspH !== 'number' || !Number.isFinite(geo.perspH) || geo.perspH < -100 || geo.perspH > 100)) {
          warnings.push('geo.perspH clamped to -100..100')
        }
        if ('aspect' in geo && !['orig', 'free', '1:1', '4:5', '5:4', '3:2', '2:3', '16:9', '9:16'].includes(geo.aspect)) {
          warnings.push(`unknown geo.aspect ${JSON.stringify(geo.aspect)} — reset to "orig"`)
        }
      }
    }
    if ('masks' in rawRecipe) {
      const masks = rawRecipe.masks
      if (!Array.isArray(masks)) warnings.push('masks must be an array — reset to no masks')
      else {
        if (masks.length > MAX_MASKS) warnings.push(`masks has ${masks.length} entries — truncated to ${MAX_MASKS} (MAX_MASKS)`)
        const maskTypes = ['brush', 'linear', 'radial', 'sky', 'subject', 'lum', 'color', 'layer']
        const maskOps = ['add', 'sub', 'int']
        const maskAdjKeys = ['exposure', 'contrast', 'highlights', 'shadows', 'whites', 'blacks', 'temp', 'tint', 'hue', 'saturation', 'texture', 'clarity', 'dehaze', 'sharpen', 'noise', 'blur']
        for (let i = 0; i < Math.min(masks.length, MAX_MASKS); i++) {
          const m = masks[i]
          if (!isRecord(m) || typeof m.type !== 'string' || !maskTypes.includes(m.type)) {
            warnings.push(`mask[${i}] is invalid and was dropped`)
            continue
          }
          if ('raster' in m && !decodeRasterValid(m.raster)) {
            warnings.push(`mask[${i}].raster is invalid (expected base64 of ${MASK_RES}x${MASK_RES} = ${MASK_BYTES} bytes) — raster dropped`)
          }
          if ('base' in m && !decodeRasterValid(m.base)) {
            warnings.push(`mask[${i}].base is invalid (expected base64 of ${MASK_RES}x${MASK_RES} = ${MASK_BYTES} bytes) — base dropped`)
          }
          if ('op' in m && !maskOps.includes(m.op)) warnings.push(`mask[${i}].op ${JSON.stringify(m.op)} is invalid — ignored`)
          if ('opacity' in m && (typeof m.opacity !== 'number' || !Number.isFinite(m.opacity) || m.opacity < 0 || m.opacity > 100)) {
            warnings.push(`mask[${i}].opacity clamped to 0..100`)
          }
          if ('edgeShift' in m && (typeof m.edgeShift !== 'number' || !Number.isFinite(m.edgeShift) || m.edgeShift < -50 || m.edgeShift > 50)) {
            warnings.push(`mask[${i}].edgeShift clamped to -50..50`)
          }
          if ('edgeFeather' in m && (typeof m.edgeFeather !== 'number' || !Number.isFinite(m.edgeFeather) || m.edgeFeather < 0 || m.edgeFeather > 100)) {
            warnings.push(`mask[${i}].edgeFeather clamped to 0..100`)
          }
          if (isRecord(m.adj)) {
            for (const key of maskAdjKeys) {
              if (!(key in m.adj)) continue
              const v = m.adj[key]
              const lo = key === 'exposure' ? -4 : key === 'noise' || key === 'blur' ? 0 : -100
              const hi = key === 'exposure' ? 4 : 100
              if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) {
                warnings.push(`mask[${i}].adj.${key} clamped to ${lo}..${hi}`)
              }
            }
          }
        }
      }
    }
    if ('spots' in rawRecipe) {
      const spots = rawRecipe.spots
      if (!Array.isArray(spots)) warnings.push('spots must be an array — reset to none')
      else {
        if (spots.length > MAX_SPOTS) warnings.push(`spots has ${spots.length} entries — truncated to ${MAX_SPOTS} (MAX_SPOTS)`)
        for (let i = 0; i < Math.min(spots.length, MAX_SPOTS); i++) {
          const s = spots[i]
          if (!isRecord(s)) warnings.push(`spots[${i}] is invalid and was dropped`)
          else if (['x', 'y', 'r', 'dx', 'dy', 'g'].some((k) => k in s && (typeof s[k] !== 'number' || !Number.isFinite(s[k])))) {
            warnings.push(`spots[${i}] has invalid numeric values — reset/clamped`)
          }
        }
      }
    }
    if ('frame' in rawRecipe) {
      const frame = rawRecipe.frame
      if (!isRecord(frame)) warnings.push('frame must be an object — reset to defaults')
      else {
        if ('style' in frame && !mod.FRAME_STYLES.some((x) => x[0] === frame.style)) {
          warnings.push(`unknown frame.style ${JSON.stringify(frame.style)} — reset to "none"`)
        }
        if ('size' in frame && (typeof frame.size !== 'number' || !Number.isFinite(frame.size) || frame.size < 0 || frame.size > 30)) {
          warnings.push('frame.size clamped to 0..30')
        }
        if ('color' in frame && (typeof frame.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(frame.color))) {
          warnings.push(`invalid frame.color ${JSON.stringify(frame.color)} — reset to "#f3efe6"`)
        }
        if ('aspect' in frame && !mod.FRAME_ASPECTS.includes(frame.aspect)) {
          warnings.push(`unknown frame.aspect ${JSON.stringify(frame.aspect)} — reset to "fit"`)
        }
      }
    }
    if ('text' in rawRecipe) {
      const textLayers = rawRecipe.text
      if (!Array.isArray(textLayers)) warnings.push('text must be an array — reset to none')
      else {
        if (textLayers.length > 4) warnings.push(`text has ${textLayers.length} layers — truncated to 4`)
        for (let i = 0; i < Math.min(textLayers.length, 4); i++) {
          const layer = textLayers[i]
          if (!isRecord(layer) || typeof layer.t !== 'string') {
            warnings.push(`text[${i}] is invalid and was dropped`)
            continue
          }
          if ('font' in layer && !mod.TEXT_FONTS.some((f) => f[0] === layer.font)) warnings.push(`text[${i}].font unknown — reset to "sans"`)
          if ('color' in layer && (typeof layer.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(layer.color))) warnings.push(`text[${i}].color invalid — reset to "#ffffff"`)
          if ('align' in layer && !['left', 'center', 'right'].includes(layer.align)) warnings.push(`text[${i}].align unknown — reset to "center"`)
        }
      }
    }
  }

  if (format !== 'bare-recipe') {
    if ('rating' in raw && (typeof raw.rating !== 'number' || !Number.isFinite(raw.rating) || raw.rating < 0 || raw.rating > 5)) {
      warnings.push('rating clamped/reset to 0..5')
    }
    if ('flag' in raw && raw.flag !== 1 && raw.flag !== -1 && raw.flag !== 0) warnings.push('flag must be 1, -1, or 0 — reset to 0')
    if ('label' in raw && !LABELS.includes(raw.label)) warnings.push('label invalid — reset to ""')
  }

  let summary = null
  if (parsed) {
    const recipe = parsed.recipe
    const sample = mod.newRecipe()
    const activeSliders = {}
    for (const key of Object.keys(sample)) {
      if (typeof sample[key] !== 'number') continue
      if (recipe[key] !== sample[key]) activeSliders[key] = recipe[key]
    }
    summary = {
      activeSliders,
      look: recipe.look,
      lookAmt: recipe.lookAmt,
      masks: recipe.masks.length,
      spots: recipe.spots.length,
      crop: recipe.geo.crop,
      geo: {
        angle: recipe.geo.angle,
        rot: recipe.geo.rot,
        flipH: recipe.geo.flipH,
        flipV: recipe.geo.flipV,
        aspect: recipe.geo.aspect,
      },
      frame: recipe.frame.style,
      text: recipe.text.length,
      maskDetails: recipe.masks.map((m, i) => ({
        index: i,
        type: m.type,
        name: m.name ?? null,
        hasRaster: !!m.raster,
        hasBase: !!m.base,
        refined: !!m.refined,
        ...(m.op ? { op: m.op } : {}),
      })),
      ...(format !== 'bare-recipe' ? { rating: parsed.rating, flag: parsed.flag, label: parsed.label } : {}),
    }
  }

  return { valid: errors.length === 0, format, errors, warnings, summary }
}

// ---------------------------------------------------------------------------
// save-sidecar (pure Node, mirrors src-tauri/src/library.rs)
// ---------------------------------------------------------------------------

function normalizeRecipeForSave(raw, mod) {
  if (!isRecord(raw)) throw new CliError('Recipe file must contain a JSON object.')
  if ('recipe' in raw) {
    const parsed = mod.tryParseSidecar(JSON.stringify(raw))
    if (!parsed) {
      throw new CliError('Recipe file is not a valid Photograph sidecar (expected owned app, v 1 or 2, and a recipe object).')
    }
    return parsed
  }
  return {
    recipe: mod.sanitizeRecipe(raw),
    rating: typeof raw.rating === 'number' && Number.isFinite(raw.rating) ? Math.min(5, Math.max(0, Math.round(raw.rating))) : 0,
    flag: raw.flag === 1 ? 1 : raw.flag === -1 ? -1 : 0,
    label: typeof raw.label === 'string' && LABELS.includes(raw.label) ? raw.label : '',
  }
}

function existingOwnedSidecarText(target) {
  let st
  try {
    st = fs.lstatSync(target)
  } catch {
    throw new CliError('Could not inspect the existing sidecar.')
  }
  if (st.isSymbolicLink() || !st.isFile()) {
    throw new CliError('Refusing to replace an existing sidecar that is not a regular file.')
  }
  if (st.size > MAX_SIDECAR_BYTES) {
    throw new CliError('Refusing to replace an existing sidecar that exceeds the 24 MB limit.')
  }
  let text
  try {
    const fd = fs.openSync(target, 'r')
    try {
      const fst = fs.fstatSync(fd)
      if (!fst.isFile()) throw new CliError('Refusing to replace an existing sidecar that is not a regular file.')
      if (fst.size > MAX_SIDECAR_BYTES) throw new CliError('Refusing to replace an existing sidecar that exceeds the 24 MB limit.')
      const buf = Buffer.allocUnsafe(fst.size)
      let offset = 0
      while (offset < fst.size) {
        const n = fs.readSync(fd, buf, offset, fst.size - offset, offset)
        if (n <= 0) break
        offset += n
      }
      text = buf.subarray(0, offset).toString('utf8')
    } finally {
      fs.closeSync(fd)
    }
  } catch (error) {
    if (error instanceof CliError) throw error
    throw new CliError(`Refusing to replace the existing sidecar: ${error.message}`)
  }
  let value
  try {
    value = JSON.parse(text)
  } catch {
    throw new CliError('Refusing to replace an unrecognized sidecar: Sidecar data is not valid JSON.')
  }
  if (!isRecord(value)) throw new CliError('Refusing to replace an unrecognized sidecar: Sidecar data must be a JSON object.')
  if (typeof value.app !== 'string') throw new CliError('Refusing to replace an unrecognized sidecar: Sidecar data is missing its app identifier.')
  if (!OWNED_REPLACE_APPS.has(value.app.toLowerCase())) {
    throw new CliError('Refusing to replace an unrecognized sidecar: Sidecar data is not owned by Photograph.')
  }
  if (!(value.v === 1 || value.v === 2) || !isRecord(value.recipe)) {
    throw new CliError('Refusing to replace an unrecognized sidecar: Unknown or incomplete sidecar. Existing data was not changed.')
  }
  return text
}

function saveSidecar(photoArg, recipeFile, force, mod) {
  if (!photoArg) throw new CliError('save-sidecar requires a <photo> path.', 2)
  if (!recipeFile) throw new CliError('save-sidecar requires --recipe <file>.', 2)
  const rawPhoto = path.resolve(photoArg)
  if (!isSupportedPhoto(rawPhoto)) throw new CliError('Sidecars are only available for supported photo files.')
  let st
  try {
    st = fs.lstatSync(rawPhoto)
  } catch {
    throw new CliError(`Sidecars require an accessible regular photo, not a link or folder: ${rawPhoto}`)
  }
  if (st.isSymbolicLink() || !st.isFile()) {
    throw new CliError('Sidecars require an accessible regular photo, not a link or folder.')
  }
  let canonical
  try {
    canonical = fs.realpathSync(rawPhoto)
  } catch (error) {
    throw new CliError(`Could not resolve photo path: ${error.message}`)
  }
  if (!isSupportedPhoto(canonical)) throw new CliError('Sidecars are only available for supported photo files.')
  const cst = fs.lstatSync(canonical)
  if (cst.isSymbolicLink() || !cst.isFile()) {
    throw new CliError('Sidecars require an accessible regular photo, not a link or folder.')
  }
  const target = canonical + '.vignette.json'

  let text
  try {
    text = fs.readFileSync(recipeFile, 'utf8')
  } catch (error) {
    throw new CliError(`Could not read recipe file: ${error.message}`)
  }
  let raw
  try {
    raw = JSON.parse(text)
  } catch (error) {
    throw new CliError(`Recipe file is not valid JSON: ${error.message}`)
  }
  const edits = normalizeRecipeForSave(raw, mod)
  const sidecarText = mod.serializeSidecar(edits)
  const bytes = Buffer.byteLength(sidecarText, 'utf8')
  if (bytes > MAX_SIDECAR_BYTES) throw new CliError('Sidecar data exceeds the 24 MB limit.')

  let exists = true
  try {
    fs.lstatSync(target)
  } catch (error) {
    if (error.code === 'ENOENT') exists = false
    else throw new CliError(`Could not inspect sidecar: ${error.message}`)
  }
  let replaced = false
  if (!exists) {
    try {
      const fd = fs.openSync(target, 'wx', 0o644)
      try {
        fs.writeFileSync(fd, sidecarText, 'utf8')
        fs.fsyncSync(fd)
      } finally {
        fs.closeSync(fd)
      }
    } catch (error) {
      if (error.code !== 'EEXIST') throw new CliError(`Could not create sidecar: ${error.message}`)
      exists = true
    }
  }
  if (exists) {
    const previous = existingOwnedSidecarText(target)
    if (!force) {
      throw new CliError(`Sidecar already exists at ${target}. Re-run with --force to replace it.`)
    }
    const dir = path.dirname(target)
    const base = path.basename(target)
    let tmpPath = null
    let fd = null
    for (let i = 0; i < 64; i++) {
      const candidate = path.join(dir, `.${base}.tmp-${process.pid}-${i}-${Date.now()}`)
      try {
        fd = fs.openSync(candidate, 'wx', 0o644)
        tmpPath = candidate
        break
      } catch (error) {
        if (error.code !== 'EEXIST') throw new CliError(`Could not create a temporary sidecar: ${error.message}`)
      }
    }
    if (!tmpPath || fd == null) throw new CliError('Could not create a unique temporary sidecar.')
    try {
      try {
        fs.writeFileSync(fd, sidecarText, 'utf8')
        fs.fsyncSync(fd)
      } finally {
        fs.closeSync(fd)
      }
      const current = existingOwnedSidecarText(target)
      if (current !== previous) {
        throw new CliError('The sidecar changed while saving. Review the file before retrying.')
      }
      fs.renameSync(tmpPath, target)
      tmpPath = null
      replaced = true
    } finally {
      if (tmpPath) {
        try {
          fs.unlinkSync(tmpPath)
        } catch {
          // Best-effort cleanup.
        }
      }
    }
  }
  return { photo: canonical, sidecar: target, bytes, replaced }
}

// ---------------------------------------------------------------------------
// command handlers
// ---------------------------------------------------------------------------

async function cmdInspect(flags, positional, photographDir) {
  const photo = requirePhotoFile(positional[0], 'photo')
  const recipe = flags['--recipe'] ? requireFile(flags['--recipe'], 'recipe') : null
  const outDir = flags['--out-dir'] ? path.resolve(flags['--out-dir']) : null
  if (outDir) fs.mkdirSync(outDir, { recursive: true })
  const long = parseNumber(flags['--long'], '--long', 1280)
  const args = {
    photoExt: path.extname(photo).slice(1),
    hasRecipe: !!recipe,
    long,
    originalKey: outDir ? 'original' : null,
    clippingKey: outDir ? 'clipping' : null,
  }
  const { result, uploads } = await runInBrowser(
    photographDir,
    { photoPath: photo, recipePath: recipe },
    'inspectPhoto',
    args,
  )
  const outputs = {}
  if (outDir) {
    outputs.original = writeUpload(uploads, 'original', path.join(outDir, 'original.png'))
    outputs.clipping = writeUpload(uploads, 'clipping', path.join(outDir, 'clipping.png'))
  }
  return {
    output: {
      photo,
      ...result,
      ...(outDir ? { outDir, outputs } : {}),
    },
  }
}

async function cmdRender(flags, positional, photographDir) {
  const photo = requirePhotoFile(positional[0], 'photo')
  const recipe = requireFile(flags['--recipe'], 'recipe')
  if (!flags['--out']) throw new CliError('render requires --out <preview.png>.', 2)
  if (flags['--pair'] && flags['--split']) throw new CliError('Choose either --pair or --split, not both.', 2)
  const outPath = path.resolve(flags['--out'])
  const ext = path.extname(outPath).toLowerCase()
  const outFormat = ext === '.jpg' || ext === '.jpeg' ? 'jpg' : ext === '.webp' ? 'webp' : 'png'
  let maskOverlay = null
  if (flags['--mask-overlay'] !== undefined) {
    const parts = String(flags['--mask-overlay']).split(':')
    if (parts.length !== 2) throw new CliError('--mask-overlay must be <idx:ruby|bw|outline>.', 2)
    const index = Number(parts[0])
    const mode = parts[1]
    if (!Number.isInteger(index) || index < 0) throw new CliError(`--mask-overlay index must be a non-negative integer (got "${parts[0]}").`, 2)
    if (!['ruby', 'bw', 'outline'].includes(mode)) throw new CliError(`--mask-overlay mode must be ruby, bw, or outline (got "${mode}").`, 2)
    maskOverlay = { index, mode }
  }
  let crop100 = null
  if (flags['--crop-100'] !== undefined) {
    const parts = String(flags['--crop-100']).split(',')
    if (parts.length < 2 || parts.length > 3) throw new CliError('--crop-100 must be <u,v[,size]>.', 2)
    const u = Number(parts[0])
    const v = Number(parts[1])
    const size = parts.length === 3 ? Number(parts[2]) : 512
    if (![u, v, size].every(Number.isFinite)) throw new CliError('--crop-100 values must be numbers.', 2)
    if (size <= 0) throw new CliError('--crop-100 size must be positive.', 2)
    crop100 = { u, v, size }
  }
  const pair = flags['--pair'] ? 'pair' : flags['--split'] ? 'split' : null
  const args = {
    photoExt: path.extname(photo).slice(1),
    hasRecipe: true,
    long: parseNumber(flags['--long'], '--long', 1280),
    clip: !!flags['--clip'],
    maskOverlay,
    pair,
    crop100,
    uploadKey: 'render',
    outFormat,
  }
  const { result, uploads } = await runInBrowser(
    photographDir,
    { photoPath: photo, recipePath: recipe },
    'renderPhoto',
    args,
  )
  const out = writeUpload(uploads, 'render', outPath)
  return { output: { out, ...result } }
}

async function cmdAutoMask(flags, positional, photographDir) {
  const photo = requirePhotoFile(positional[0], 'photo')
  const recipe = requireFile(flags['--recipe'], 'recipe')
  if (!flags['--kind']) throw new CliError('auto-mask requires --kind <sky|subject|skin|background|object>.', 2)
  const kind = flags['--kind']
  if (!['sky', 'subject', 'skin', 'background', 'object'].includes(kind)) {
    throw new CliError('--kind must be one of sky, subject, skin, background, object.', 2)
  }
  if (!flags['--out-recipe']) throw new CliError('auto-mask requires --out-recipe <file>.', 2)
  const outRecipe = path.resolve(flags['--out-recipe'])
  const overlayOut = flags['--overlay-out'] ? path.resolve(flags['--overlay-out']) : null
  let point = null
  if (flags['--point'] !== undefined) {
    const parts = String(flags['--point']).split(',')
    if (parts.length !== 2) throw new CliError('--point must be <u,v>.', 2)
    const u = Number(parts[0])
    const v = Number(parts[1])
    if (!Number.isFinite(u) || !Number.isFinite(v)) throw new CliError('--point values must be numbers.', 2)
    point = [u, v]
  }
  const edgeShift = flags['--edge-shift'] !== undefined ? parseNumber(flags['--edge-shift'], '--edge-shift', 0) : null
  const edgeFeather = flags['--edge-feather'] !== undefined ? parseNumber(flags['--edge-feather'], '--edge-feather', 0) : null
  if (edgeShift != null && (edgeShift < -50 || edgeShift > 50)) throw new CliError('--edge-shift must be within -50..50.', 2)
  if (edgeFeather != null && (edgeFeather < 0 || edgeFeather > 100)) throw new CliError('--edge-feather must be within 0..100.', 2)
  let op = null
  let group = null
  if (flags['--op'] !== undefined || flags['--group'] !== undefined) {
    if (flags['--op'] === undefined || flags['--group'] === undefined) {
      throw new CliError('--op and --group must be provided together.', 2)
    }
    op = flags['--op']
    if (!['add', 'sub', 'int'].includes(op)) throw new CliError('--op must be add, sub, or int.', 2)
    group = parseInteger(flags['--group'], '--group', 0)
    if (group < 0) throw new CliError('--group must be a non-negative mask index.', 2)
  }
  if (kind === 'object' && !point) throw new CliError('--point <u,v> is required for --kind object.', 2)
  const args = {
    photoExt: path.extname(photo).slice(1),
    hasRecipe: true,
    kind,
    point,
    refine: !!flags['--refine'],
    edgeShift,
    edgeFeather,
    op,
    group,
    name: flags['--name'] ?? null,
    recipeUploadKey: 'recipe',
    overlayKey: overlayOut ? 'overlay' : null,
  }
  const { result, uploads } = await runInBrowser(
    photographDir,
    { photoPath: photo, recipePath: recipe },
    'autoMask',
    args,
  )
  const outRecipePath = writeUpload(uploads, 'recipe', outRecipe)
  let overlayPath = null
  if (overlayOut) overlayPath = writeUpload(uploads, 'overlay', overlayOut)
  return {
    output: {
      photo,
      maskIndex: result.maskIndex,
      kind: result.kind,
      cover: result.cover,
      totalMasks: result.totalMasks,
      mask: result.mask,
      outRecipe: outRecipePath,
      overlayOut: overlayPath,
    },
  }
}

async function cmdMatchVibe(flags, positional, photographDir) {
  if (positional.length < 2) throw new CliError('match-vibe requires <ref-photo> <target-photo>.', 2)
  const refPhoto = requirePhotoFile(positional[0], 'reference photo')
  const targetPhoto = requirePhotoFile(positional[1], 'target photo')
  const recipe = flags['--recipe'] ? requireFile(flags['--recipe'], 'recipe') : null
  if (!flags['--out-recipe']) throw new CliError('match-vibe requires --out-recipe <file>.', 2)
  const outRecipe = path.resolve(flags['--out-recipe'])
  const args = {
    refExt: path.extname(refPhoto).slice(1),
    targetExt: path.extname(targetPhoto).slice(1),
    hasRecipe: !!recipe,
    recipeUploadKey: 'recipe',
  }
  const { result, uploads } = await runInBrowser(
    photographDir,
    { photoPath: targetPhoto, refPhotoPath: refPhoto, recipePath: recipe },
    'matchVibePhoto',
    args,
  )
  const outRecipePath = writeUpload(uploads, 'recipe', outRecipe)
  return {
    output: {
      refPhoto,
      targetPhoto,
      outRecipe: outRecipePath,
      ...result,
    },
  }
}

async function cmdValidate(flags, positional, photographDir) {
  if (!positional[0]) throw new CliError('validate requires <recipe.json>.', 2)
  const file = path.resolve(positional[0])
  const mod = await loadNodeSidecar(photographDir)
  let text
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch (error) {
    const report = {
      file,
      valid: false,
      format: null,
      errors: [`Could not read file: ${error.message}`],
      warnings: [],
      summary: null,
    }
    return { output: report, exitCode: 1 }
  }
  const report = validateRecipeText(text, mod)
  return { output: { file, ...report }, exitCode: report.valid ? 0 : 1 }
}

async function cmdExport(flags, positional, photographDir) {
  const photo = requirePhotoFile(positional[0], 'photo')
  const recipe = requireFile(flags['--recipe'], 'recipe')
  if (!flags['--out']) throw new CliError('export requires --out <file>.', 2)
  const outPath = path.resolve(flags['--out'])
  const ext = path.extname(outPath).toLowerCase()
  let fmt = flags['--fmt'] ? String(flags['--fmt']).toLowerCase() : ext === '.png' ? 'png' : ext === '.webp' ? 'webp' : 'jpg'
  if (fmt === 'jpeg') fmt = 'jpg'
  if (!['jpg', 'png', 'webp'].includes(fmt)) throw new CliError('--fmt must be jpg, png, or webp.', 2)
  const q = parseNumber(flags['--q'], '--q', 92)
  const sharp = parseInteger(flags['--sharp'], '--sharp', 0)
  if (sharp < 0 || sharp > 3) throw new CliError('--sharp must be 0, 1, 2, or 3.', 2)
  let long = null
  if (flags['--long'] !== undefined) {
    long = parseInteger(flags['--long'], '--long', 0)
    if (long <= 0 || long > 16384) throw new CliError('--long must be within 1..16384.', 2)
  }
  let target = null
  if (flags['--target'] !== undefined) {
    target = flags['--target']
    if (!['post', 'story'].includes(target)) throw new CliError('--target must be post or story.', 2)
  }
  let layout = null
  if (flags['--layout'] !== undefined) {
    layout = flags['--layout']
    if (!['pair', 'split'].includes(layout)) throw new CliError('--layout must be pair or split.', 2)
  }
  if (layout && target) throw new CliError('Choose a comparison layout or a social target, not both.', 2)
  const args = {
    photoExt: path.extname(photo).slice(1),
    hasRecipe: true,
    fmt,
    q,
    long,
    sharp,
    target,
    layout,
    exif: !flags['--no-exif'],
    frame: !flags['--no-frame'],
    uploadKey: 'export',
  }
  const { result, uploads } = await runInBrowser(
    photographDir,
    { photoPath: photo, recipePath: recipe },
    'exportPhoto',
    args,
  )
  const out = writeUpload(uploads, 'export', outPath)
  return {
    output: {
      out,
      fmt: result.fmt,
      width: result.width,
      height: result.height,
      bytes: result.bytes,
      rawActive: result.rawActive,
      cpu: result.cpu,
      source: result.source,
    },
  }
}

async function cmdSaveSidecar(flags, positional, photographDir) {
  const photo = positional[0]
  if (!photo) throw new CliError('save-sidecar requires a <photo> path.', 2)
  const recipe = requireFile(flags['--recipe'], 'recipe')
  const mod = await loadNodeSidecar(photographDir)
  const result = saveSidecar(photo, recipe, !!flags['--force'], mod)
  return { output: result }
}

const COMMANDS = {
  inspect: cmdInspect,
  render: cmdRender,
  'auto-mask': cmdAutoMask,
  'match-vibe': cmdMatchVibe,
  validate: cmdValidate,
  export: cmdExport,
  'save-sidecar': cmdSaveSidecar,
}

async function main() {
  const start = Date.now()
  let parsed
  try {
    parsed = parseArgs(process.argv.slice(2))
  } catch (error) {
    if (error instanceof CliError) {
      process.stderr.write(`Error: ${error.message}\n`)
      process.exitCode = error.exitCode
      return
    }
    throw error
  }
  const { flags, positional } = parsed
  const wantsHelp = !!flags['--help'] || !!flags['-h']
  const cmd = positional[0]
  if (wantsHelp) {
    process.stdout.write((cmd && COMMANDS[cmd] ? commandHelp(cmd) : HELP) + '\n')
    process.exitCode = 0
    return
  }
  if (!cmd) {
    process.stdout.write(HELP + '\n')
    process.exitCode = 1
    return
  }
  const handler = COMMANDS[cmd]
  if (!handler) {
    process.stderr.write(`Error: unknown command "${cmd}". Run with --help for usage.\n`)
    process.exitCode = 2
    return
  }
  try {
    const photographDir = resolvePhotographDir(flags['--photograph-dir'])
    const { output, exitCode } = await handler(flags, positional.slice(1), photographDir)
    const finalOutput = { ...output, elapsedMs: Date.now() - start }
    printJson(finalOutput)
    process.exitCode = exitCode ?? 0
  } catch (error) {
    if (error instanceof CliError) {
      process.stderr.write(`Error: ${error.message}\n`)
      process.exitCode = error.exitCode
    } else {
      process.stderr.write(`Error: ${error?.stack || error}\n`)
      process.exitCode = 1
    }
  }
}

main().catch((error) => {
  process.stderr.write(`Error: ${error?.stack || error}\n`)
  process.exitCode = 1
})
