// Screenshots of the built site for visual checks: node scripts/views.mjs <out dir> [hash ...]
// A hash ending in "@orbit" also saves three more shots, each after a quarter-turn drag.
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const [out, ...hashes] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const port = 4180 + Math.floor(Math.random() * 9)
const server = spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort'], { stdio: 'ignore', detached: true })
const base = `http://localhost:${port}/`
try {
  for (let i = 0; i < 80; i++) { if (await fetch(base).then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 100)) }
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  for (const [i, raw] of (hashes.length ? hashes : ['#/plan/1']).entries()) {
    const [hash, orbit] = raw.split('@')
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    page.on('pageerror', (e) => console.error(hash, e.message))
    await page.goto(base + hash)
    const is3d = !hash.includes('plan') && !hash.includes('snitt')
    await page.waitForSelector(is3d ? 'canvas' : '.plan', { timeout: 20000 })
    await page.waitForTimeout(is3d ? 2500 : 300)
    await page.screenshot({ path: `${out}/v${i}.png` })
    for (let k = 1; orbit && k <= 3; k++) {
      await page.mouse.move(640, 600); await page.mouse.down(); await page.mouse.move(1090, 600, { steps: 10 }); await page.mouse.up()
      await page.waitForTimeout(1200)
      await page.screenshot({ path: `${out}/v${i}-${k}.png` })
    }
    await page.close()
  }
  await browser.close()
} finally {
  process.kill(-server.pid)
}
