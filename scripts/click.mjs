// Checks that clicks in the 3D view lead to the right place: node scripts/click.mjs <url>
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const check = async (from, room, pick) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } })
  await page.goto(process.argv[2] + from)
  await page.waitForSelector('canvas')
  await page.waitForTimeout(2000)
  const [x, y] = await pick(page)
  await page.mouse.click(x, y)
  await page.waitForFunction((r) => location.hash.includes(r), room, { timeout: 15000 }).catch(() => {})
  const hash = await page.evaluate(() => location.hash)
  console.log(hash.includes(room) ? 'ok  ' : 'FAIL', from, '->', hash)
  await page.close()
  return hash.includes(room)
}
const tag = (name) => async (page) => {
  const b = await page.locator('.tag', { hasText: name }).first().boundingBox()
  return [b.x + b.width / 2, b.y + b.height / 2]
}
// A point as a fraction of the 3D canvas, so a taller or shorter header does not move it.
const at = (fx, fy) => async (page) => {
  const b = await page.locator('canvas').boundingBox()
  return [b.x + b.width * fx, b.y + b.height * fy]
}
const results = await Promise.all([
  check('#/3d/1', 'plan/1/kjokken', tag('Kjøkken')),
  check('#/3d/2', 'plan/2/loftstue', tag('Loftstue')),
  // From the start view: the ground-floor wall of the TV-stue in the bath gable, and the roof.
  check('#/3d/all', 'plan/1/tv-stue', at(0.2, 0.57)),
  check('#/3d/all', '3d/2', at(0.5, 0.35)),
])
await browser.close()
process.exit(results.every(Boolean) ? 0 : 1)
