// Opens the built site in Chrome and saves screenshots: node scripts/shots.mjs [out dir] [url]
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const out = process.argv[2] ?? 'shots'
const external = process.argv[3]
mkdirSync(out, { recursive: true })
const port = 4199
const server = external ? null : spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort'], { stdio: 'ignore', detached: true })
const base = external ?? `http://localhost:${port}/`

const views = [
  ['3d-all', '#/3d/all'], ['3d-2', '#/3d/2'], ['3d-1-interior', '#/3d/1?interior'],
  ['plan-1', '#/plan/1'], ['plan-2', '#/plan/2'], ['plan-1-interior', '#/plan/1?interior'], ['plan-2-interior', '#/plan/2?interior'],
  ['room-gang-1', '#/plan/1/gang-1'], ['room-loftstue', '#/plan/2/loftstue'], ['room-toalett', '#/plan/2/toalett'],
  ['phone-3d', '#/3d/all', { width: 390, height: 844 }], ['phone-plan', '#/plan/1/bad?interior', { width: 390, height: 844 }],
]

let failed = false
try {
  for (let i = 0; !external && i < 50; i++) {
    if (await fetch(base).then((r) => r.ok, () => false)) break
    await new Promise((r) => setTimeout(r, 100))
  }
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const shoot = async ([name, hash, viewport = { width: 1280, height: 800 }]) => {
    const page = await browser.newPage({ viewport })
    page.on('pageerror', (e) => { failed = true; console.error(name, e.message) })
    page.on('console', (m) => { if (m.type() === 'error') { failed = true; console.error(name, m.text()) } })
    await page.goto(base + hash)
    await page.waitForSelector(hash.includes('3d') ? 'canvas' : '.plan', { timeout: 20000 })
    await page.waitForTimeout(hash.includes('3d') ? 2500 : 200)
    await page.screenshot({ path: `${out}/${name}.png` })
    await page.close()
  }
  for (let i = 0; i < views.length; i += 3) await Promise.all(views.slice(i, i + 3).map(shoot))
  await browser.close()
} finally {
  if (server) process.kill(-server.pid)
}
process.exit(failed ? 1 : 0)
