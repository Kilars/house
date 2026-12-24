// The input for the plan review: each storey as 2D facts, nothing else.
// node scripts/plan-facts.mjs [proposal id ...]   (none: the house as it stands)
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const { planFacts } = await vite.ssrLoadModule('/src/geometry/planfacts.ts')
  const { house } = await vite.ssrLoadModule('/src/house/index.ts')
  const { variantById, VARIANTS } = await vite.ssrLoadModule('/src/house/variants/index.ts')
  const ids = process.argv.slice(2)
  const list = ids.includes('all') ? VARIANTS : ids.map((id) => variantById(id))
  const n = (v) => v.toFixed(1)
  for (const v of list.length ? list : [undefined]) {
    console.log(`\n== ${v ? `${v.id}: ${v.name}, ${v.title}` : 'Huset i dag'}`)
    const facts = planFacts(v?.house ?? house)
    for (const s of ['1', '2']) {
      console.log(` ${s}. etasje`)
      for (const r of facts[s]) {
        const tall = r.tall < r.area - 0.1 ? ` (${n(r.tall)} over 1,9)` : ''
        const win = r.windows.length ? `${r.windows.map((w) => w.side).join('+')} ${Math.round(r.daylight * 100)} %` : 'ingen vindu'
        console.log(`  ${r.name.padEnd(28)} ${n(r.area).padStart(5)} m²${tall} ${n(r.size[0] / 1000)}×${n(r.size[1] / 1000)} | ${win} | ${r.steps} dører inn | ${r.next.map((x) => `${x.to}${x.how === 'open' ? ' (åpen)' : ''}`).join(', ')}`)
      }
    }
  }
} finally {
  await vite.close()
}
