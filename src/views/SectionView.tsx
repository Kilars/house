// Section (snitt) through the stairs, looking towards the bath gable: entrance on the left, garden on the right.
import { useMemo } from 'react'
import { compassShort, facing } from '../geometry/orientation'
import { m } from '../format'
import { section, type Band } from '../geometry/section'
import type { House, Pt } from '../house/types'

/** Section (y, z) to SVG: y to the right, z up. */
const P = ([y, z]: Pt) => `${y.toFixed(0)} ${(-z).toFixed(0)}`
const poly = (pts: Pt[]) => `M${pts.map(P).join('L')}Z`
const line = (pts: Pt[]) => `M${pts.map(P).join('L')}`
const box = (b: Band) => poly([[b.y0, b.z0], [b.y1, b.z0], [b.y1, b.z1], [b.y0, b.z1]])
/** Height relative to the ground floor, as on a drawing: +2,62 / −0,80. */
const lvl = (z: number) => `${z < 0 ? '−' : z > 0 ? '+' : '±'}${Math.abs(z / 1000).toFixed(2).replace('.', ',')}`

function Level({ y, z, label, side = 1 }: { y: number; z: number; label: string; side?: 1 | -1 }) {
  return (
    <g className="level" transform={`translate(${y} ${-z})`}>
      <path d="M-90 -150L90 -150L0 0Z" />
      <path d={`M0 0H${side * 700}`} className="tick" />
      <text x={side * 160} y={-190} fontSize={220} style={{ textAnchor: side === 1 ? 'start' : 'end' }}>
        {lvl(z)} <tspan className="soft">{label}</tspan>
      </text>
    </g>
  )
}

export function SectionView({ house: h }: { house: House }) {
  const s = useMemo(() => section(h), [h])
  const { inner, outerWall: t, exterior: e } = h
  const front = inner.y + t
  const { terrace, out } = s
  const deep = s.basement.z0 - 600
  const groundPoly: Pt[] = [
    ...s.ground.east.slice().reverse(), [out.y0, e.ground], [out.y0, deep],
    [s.ground.east[s.ground.east.length - 1][0], deep],
  ]
  const groundWest: Pt[] = [[out.y1, e.ground], ...s.ground.west, [s.ground.west[s.ground.west.length - 1][0], deep], [out.y1, deep]]
  const stair: Pt[] = s.steps.length
    ? [[s.steps[0].y0, 0], ...s.steps.flatMap((b): Pt[] => [[b.y0, b.z1], [b.y1, b.z1]]), [s.steps[s.steps.length - 1].y1, 0]]
    : []
  const lx = front + 5300
  const view = [-t - 7000, -(s.levels.ridge + 700), t + 7000 + front + 5300 + 3300, s.levels.ridge + 700 - deep + 200]
  return (
    <svg className="plan section" viewBox={view.join(' ')} role="img" aria-label="Snitt gjennom trappen, sett mot badegavlen">
      <defs>
        <pattern id="earth" patternUnits="userSpaceOnUse" width={240} height={240} patternTransform="rotate(45)">
          <rect width={240} height={240} fill="#e4ddcd" />
          <path d="M0 0V240" stroke="#d2c8b3" strokeWidth={30} />
        </pattern>
        <pattern id="assumed" patternUnits="userSpaceOnUse" width={120} height={120} patternTransform="rotate(-45)">
          <rect width={120} height={120} fill="#b9b5ab" />
          <path d="M0 0V120" stroke="#a29d92" strokeWidth={24} />
        </pattern>
      </defs>

      <path d={poly(groundPoly)} fill="url(#earth)" />
      <path d={poly(groundWest)} fill="url(#earth)" />
      <path d={poly([[out.y0, e.ground], [out.y0, deep], [out.y1, deep], [out.y1, e.ground]])} fill="url(#earth)" />
      <path d={line([...s.ground.east.slice().reverse(), [out.y0, e.ground]])} className="ground-line" />
      <path d={line([[out.y1, e.ground], ...s.ground.west])} className="ground-line" />

      {/* Basement: only its height is known. */}
      <path d={box(s.basement)} className="basement" />
      <text x={(s.basement.y0 + s.basement.y1) / 2} y={-(s.basement.z0 + s.basement.z1) / 2 + 60} fontSize={240} className="soft">
        {h.basement.change ? `Kjeller · ${m(h.basement.height)} · ${h.basement.change}` : `Kjeller · bare høyden er målt · ${m(h.basement.height)}`}
      </text>
      {/* Foundation walls down to the basement floor. */}
      {[[-t, 0], [inner.y, front]].map(([a, b]) => (
        <path key={a} d={box({ y0: a, y1: b, z0: s.basement.z0 - 150, z1: e.claddingBottom })} className="concrete" />
      ))}
      <path d={box({ y0: 0, y1: inner.y, z0: -240, z1: 0 })} className="slab" />
      {/* Wings: plinth and floor, and the roof when it is lower than the house. */}
      {s.wings.map((w) => (
        <g key={w.id}>
          <path d={box({ y0: w.y0, y1: w.y1, z0: e.ground - 500, z1: e.claddingBottom })} className="concrete" />
          <path d={box({ y0: w.y0, y1: w.y1, z0: -240, z1: 0 })} className="slab" />
          {w.roof.length > 0 && <path d={poly(w.roof)} className="roof" />}
        </g>
      ))}

      {s.porch && (
        <g className="porch">
          <path d={box({ y0: s.porch.y0, y1: s.porch.y1, z0: e.ground, z1: s.porch.floor })} className="concrete" />
          <path d={box({ y0: s.porch.y0, y1: s.porch.y0 + 100, z0: s.porch.floor, z1: s.porch.roof - 150 })} className="wall" />
          {s.porch.window && <path d={box({ y0: s.porch.y0, y1: s.porch.y0 + 100, z0: s.porch.window[0], z1: s.porch.window[1] })} className="glass" />}
          <path d={poly([[s.porch.y0 - 280, s.porch.roof - 280], [s.porch.y1, s.porch.roof - 130], [s.porch.y1, s.porch.roof], [s.porch.y0 - 280, s.porch.roof - 150]])} className="roof" />
          <text x={(s.porch.y0 + s.porch.y1) / 2} y={-(s.porch.floor + 900)} fontSize={230} className="soft">Bislag</text>
        </g>
      )}
      {terrace && (
        <g className="terrace">
          <path d={box({ y0: terrace.y0, y1: terrace.y1, z0: terrace.deck - 200, z1: terrace.deck })} className="deck" />
          {[terrace.y0 + 600, (terrace.y0 + terrace.y1) / 2, terrace.y1 - 150].map((y) => (
            <path key={y} d={box({ y0: y - 50, y1: y + 50, z0: e.ground, z1: terrace.deck - 200 })} className="deck" />
          ))}
          <path d={line([[terrace.y1 - 50, terrace.deck], [terrace.y1 - 50, terrace.deck + 1000]])} className="rail" />
          <text x={(terrace.y0 + terrace.y1) / 2} y={-(terrace.deck + 450)} fontSize={230} className="soft">Terrasse</text>
        </g>
      )}

      {s.rooms.map((r) => (
        <path key={`${r.id}${r.y0}`} d={poly([[r.y0, r.floor], [r.y1, r.floor], ...r.ceiling.slice().reverse()])} className="room" />
      ))}
      <path d={poly(s.attic)} className="attic" />
      <text x={(s.attic[0][0] + s.attic[2][0]) / 2} y={-(s.attic[0][1] + 450)} fontSize={230} className="soft">Loft · ikke oppmålt</text>
      <path d={poly([...s.roof.top, ...s.roof.under.slice().reverse()])} className="roof" />
      {s.slabs.map((p) => <path key={p[0][0]} d={poly(p)} className="slab" />)}
      {stair.length > 0 && <path d={poly(stair)} className="stair" />}
      {s.walls.map((w) => (
        <g key={`${w.y0}${w.z0}`}>
          <path d={box(w)} className="wall" />
          {w.holes.map((o) => <path key={o.z0} d={box(o)} className="glass" />)}
        </g>
      ))}

      {/* Headroom at the edge of the stair opening. */}
      <g className={s.headroom.measured ? 'headroom measured' : 'headroom'}>
        <path d={line([[s.headroom.y, s.headroom.z], [s.headroom.y, s.headroom.z + s.headroom.clear]])} />
        <text x={s.headroom.y - 120} y={-(s.headroom.z + s.headroom.clear - 300)} fontSize={190} style={{ textAnchor: 'end' }}>
          <tspan x={s.headroom.y - 120}>Fri høyde</tspan>
          <tspan x={s.headroom.y - 120} dy={230}>{s.headroom.measured ? '' : 'ca. '}{m(s.headroom.clear)}</tspan>
        </text>
      </g>

      {s.rooms.map((r) => {
        const mid = (r.y0 + r.y1) / 2
        const narrow = r.y1 - r.y0 < 2200
        // Keep the label clear of the headroom line.
        const cx = r.storey === '1' && r.y0 < s.headroom.y && r.y1 > s.headroom.y ? r.y0 + (s.headroom.y - r.y0) * 0.3 : mid
        return (
          <g key={`l${r.id}${r.y0}`} className="room-label" transform={`translate(${cx} ${-(r.floor + (cx !== mid ? 900 : 1350))})`}>
            <text fontSize={narrow ? 210 : 270} className="name">{r.name}</text>
            <text fontSize={narrow ? 170 : 210} y={narrow ? 230 : 290}>{m(r.height)}</text>
          </g>
        )
      })}

      <Level y={lx} z={s.levels.ridge} label="møne" />
      <Level y={lx} z={s.levels.eave} label="takfot" />
      <Level y={lx} z={s.levels.upper} label="2. etasje" />
      <Level y={lx} z={0} label="1. etasje" />
      <Level y={lx} z={e.ground} label="terreng" />
      <Level y={lx} z={s.basement.z0} label="kjellergulv, anslått" />
      <text x={-t - 6500} y={-(s.levels.ridge - 200)} fontSize={260} className="side" style={{ textAnchor: 'start' }}>Inngang · {compassShort(facing(h).entrance)}</text>
      <text x={front + 2400} y={-(s.levels.ridge - 200)} fontSize={260} className="side" style={{ textAnchor: 'middle' }}>Hage · {compassShort(facing(h).garden)}</text>
    </svg>
  )
}
