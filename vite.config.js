import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, relative, sep } from 'node:path'

// Every package the source imports, bundled once when the dev server starts. Found later (on opening a
// screen for the first time) they would be bundled again under new names, and a page already open would
// end up with two copies of Vue Router or PrimeVue and blank screens
function sourceDeps(dir = 'src', found = new Set()) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const path = `${dir}/${e.name}`
    if (e.isDirectory()) sourceDeps(path, found)
    else if (/\.(js|vue)$/.test(e.name)) for (const [, dep] of readFileSync(path, 'utf8').matchAll(/from '((?:@[\w-]+\/)?[a-z][\w-]*(?:\/[\w-]+)*)'/g)) found.add(dep)
  }
  return [...found]
}

// Lists every file of the build in the service worker, so the whole game is stored on the first visit
// and plays offline even on screens never opened. The cache is named after the files, so each release
// gets a fresh one and the old one is dropped. The songs are not stored: they are fetched as they play
function precacheAll() {
  let outDir = 'dist'
  return {
    name: 'precache-all',
    apply: 'build',
    configResolved(c) { outDir = c.build.outDir },
    closeBundle() {
      const sw = join(outDir, 'sw.js')
      if (!existsSync(sw)) return
      const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))
      const files = walk(outDir).map(f => relative(outDir, f).split(sep).join('/')).filter(f => f !== 'sw.js' && f !== 'index.html' && !f.startsWith('music/')).sort()
      const version = createHash('sha1').update(files.join('|')).digest('hex').slice(0, 10)
      const src = readFileSync(sw, 'utf8')
        .replace("const CACHE = 'aetheria'", `const CACHE = 'aetheria-${version}'`)
        .replace('const FILES = []', `const FILES = ${JSON.stringify(files.map(f => './' + f))}`)
      writeFileSync(sw, src)
    },
  }
}

// The Content-Security-Policy of the published page: only the game's own code runs, so text that slipped
// in as HTML could not do anything. The scripts written in the page are allowed by their hash, worked
// out here once the page is finished (in the single-file build, the whole game is one of them). The
// development server goes without it, as it needs scripts of its own
const POLICY = {
  'default-src': "'self'",
  // itch.io adds a script of its own to the games it hosts
  'script-src': "'self' https://static.itch.io",
  // Vue and PrimeVue write styles as they go; the last address has the Korean, Japanese and Chinese letters
  'style-src': "'self' 'unsafe-inline' https://fonts.googleapis.com",
  'font-src': "'self' data: https://fonts.gstatic.com",
  // The photos of the credits
  'img-src': "'self' data: blob: https://github.com https://avatars.githubusercontent.com",
  // The single-file build plays the songs of the published game
  'media-src': "'self' https://3vynia.github.io",
  'object-src': "'none'",
  'base-uri': "'none'",
  'form-action': "'none'",
}
const contentPolicy = () => ({
  name: 'content-policy',
  apply: 'build',
  enforce: 'post',
  generateBundle: {
    order: 'post',
    handler(_, bundle) {
      const page = bundle['index.html']
      if (!page) return
      const html = String(page.source)
      const hashes = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`)
      const policy = Object.entries(POLICY).map(([k, v]) => `${k} ${v}${k === 'script-src' ? ' ' + hashes.join(' ') : ''}`).join('; ')
      page.source = html.replace('<meta charset="utf-8" />', m => `${m}\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`)
    },
  },
})

// Keeps the fonts small: woff2 only, which every browser the game runs on reads, and only the alphabets
// of its languages
const trimFonts = () => ({
  name: 'trim-fonts',
  enforce: 'pre',
  transform(code, id) {
    if (!/@fontsource.*\.css/.test(id)) return
    return code.replace(/@font-face\s*\{[^}]*\}/g, face => (/-(greek|vietnamese)/.test(face) ? '' : face.replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]woff['"]\)/, '')))
  },
})

// `npm run build`        -> dist/ (regular deploy with chunks)
// `npm run build:single` -> dist-single/index.html (one self-contained file)
// Published builds must seal saves with the real key (a repository secret); without it they would use
// the development key, which is public, so the build stops instead
if (process.env.REQUIRE_SAVE_KEY && !process.env.VITE_SAVE_KEY) throw new Error('VITE_SAVE_KEY is missing: set the SAVE_KEY repository secret')

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [trimFonts(), vue(), ...(mode === 'single' ? [viteSingleFile()] : [precacheAll()]), contentPolicy()],
  optimizeDeps: { include: sourceDeps() },
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    chunkSizeWarningLimit: 2000,
    // Keep the game code in its own long-lived chunk
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // The icons rarely change: their own chunk stays cached across game updates
            { name: 'icons', test: /src[\\/]game[\\/]icons\.json/, priority: 1 },
            { name: 'game', test: /src[\\/](game|i18n[\\/](index|bind|mods|names))/ },
          ],
        },
      },
    },
  },
}))
