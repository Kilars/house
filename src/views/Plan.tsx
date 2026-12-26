import type { ReactNode } from 'react'
import { mustMove, serviceCentre } from '../geometry/services'
import { pipeBox, waterPoints } from '../geometry/water'
import { cm, m2 } from '../format'
import { contains, headroomRun, solidArea, type RoomShape } from '../geometry/rooms'
import { treads } from '../geometry/stairs'
import { northRotation, planDir } from '../geometry/orientation'
import { extent } from '../geometry/wings'
import { wingHas } from '../geometry/wingroof'
import { storeyLength, wallPoint, wallQuad } from '../geometry/walls'
import type { House, Item, Opening, Pt, StoreyId, Wall } from '../house/types'

export const d = (pts: Pt[]) => `M${pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}Z`

function DoorSymbol({ w, o }: { w: Wall; o: Opening }) {
  const swing = o.swing ?? 1
  const face = (swing * w.thickness) / 2
  const hingeAt = o.hinge === 'end' ? o.at + o.width : o.at
  const latchAt = o.hinge === 'end' ? o.at : o.at + o.width
  const hinge = wallPoint(w, hingeAt, face)
  const open = wallPoint(w, hingeAt, face + swing * o.width)
  const latch = wallPoint(w, latchAt, face)
  const cross = (open[0] - hinge[0]) * (latch[1] - hinge[1]) - (open[1] - hinge[1]) * (latch[0] - hinge[0])
  return (
    <g className="door">
      <path d={d(wallQuad(w, o.at, o.at + o.width))} className="opening" />
      {o.leaf !== false && (
        <>
          <path d={`M${hinge}L${open}`} className="leaf" />
          <path d={`M${open}A${o.width} ${o.width} 0 0 ${cross > 0 ? 1 : 0} ${latch}`} className="swing" />
        </>
      )}
    </g>
  )
}

function WindowSymbol({ w, o }: { w: Wall; o: Opening }) {
  const end = o.at + o.width
  const panes = o.width > 1200 ? 3 : 1
  return (
    <g className="window">
      <path d={d(wallQuad(w, o.at, end))} className="opening" />
      <path d={d(wallQuad(w, o.at, end))} className="frame" />
      <path d={`M${wallPoint(w, o.at)}L${wallPoint(w, end)}`} className="frame" />
      {Array.from({ length: panes - 1 }, (_, i) => o.at + (o.width * (i + 1)) / panes).map((s) => (
        <path key={s} d={`M${wallPoint(w, s, -w.thickness / 2)}L${wallPoint(w, s, w.thickness / 2)}`} className="frame" />
      ))}
    </g>
  )
}

/** An asterisk on an opening whose placement is estimated: '*' means estimated in the plans. */
export function GuessMark({ w, o }: { w: Wall; o: Opening }) {
  if (o.placeSource !== 'estimated') return null
  const [x, y] = wallPoint(w, o.at + o.width / 2)
  return <text className="guess-mark" x={x} y={y} fontSize={440} dy={160}>*</text>
}

/** The extension in green: built rooms on the storeys it has, a roof terrace on the storey it hasn't. */
export function ExtensionMark({ h, storey }: { h: House; storey: StoreyId }) {
  const x = h.extension
  if (!x) return null
  const t = h.outerWall
  const built = x.storeys.includes(storey)
  const [x0, x1, y0, y1] = [x.from + t, x.to + t, -t, h.inner.y + t]
  const label = built ? 'TILBYGG' : x.roof === 'sedum' ? 'SEDUMTAK' : 'TAKTERRASSE'
  return (
    <g className={built ? 'ext' : 'ext terrace'}>
      <path d={d([[x0, y0], [x1, y0], [x1, y1], [x0, y1]])} />
      <text x={(x0 + x1) / 2} y={built ? y0 - 260 : (y0 + y1) / 2} fontSize={built ? 200 : 260} dy={built ? 0 : 90}>{label}</text>
    </g>
  )
}

/** Wings in green on the storeys they have; above that, their roof or roof terrace seen from above. */
export function WingMarks({ h, storey }: { h: House; storey: StoreyId }) {
  return (
    <>
      {(h.wings ?? []).map((w) => {
        const [x0, y0] = w.min
        const [x1, y1] = w.max
        const built = wingHas(w, storey)
        const deck = w.roof.kind === 'flat' && w.roof.deck
        return (
          <g key={w.id} className={built ? 'ext' : deck ? 'ext deck' : 'ext terrace'}>
            <path d={d([[x0, y0], [x1, y0], [x1, y1], [x0, y1]])} />
            {!built && <text x={(x0 + x1) / 2} y={(y0 + y1) / 2} fontSize={deck ? 230 : 200} dy={70}>{deck ? 'TAKTERRASSE' : 'TAK'}</text>}
          </g>
        )
      })}
    </>
  )
}

/** Fuse box and power intake, with a star because the exact place is estimated. */
export function ServiceMarks({ h, storey, room }: { h: House; storey: StoreyId; room?: RoomShape }) {
  return (
    <>
      {h.services.filter((s) => s.storey === storey && (!room || contains(room.outline, serviceCentre(s)))).map((s) => {
        const [x, y] = serviceCentre(s)
        const move = mustMove(h, s)
        // The text stands clear of the wall, on the room's side.
        const side = s.max[0] - s.min[0] < s.max[1] - s.min[1]
        const [tx, ty] = side ? [s.min[0] - 60, y + 40] : [x, s.min[1] - 60]
        return (
          <g key={s.id} className={move ? 'service move' : 'service'}>
            <path className="box" d={d([s.min, [s.max[0], s.min[1]], s.max, [s.min[0], s.max[1]]])} />
            <path className="bolt" d={`M${x + 18} ${y - 52}L${x - 30} ${y + 8}H${x}L${x - 18} ${y + 52}L${x + 30} ${y - 8}H${x}Z`} />
            <text x={tx} y={move && !side ? ty - 140 : ty} fontSize={135} style={{ textAnchor: side ? 'end' : 'middle' }}>
              {s.name}*
              {move && <tspan x={tx} dy={140}>må flyttes</tspan>}
            </text>
          </g>
        )
      })}
    </>
  )
}

/** Water points as blue dots, and the box in the hall that most likely holds the waste pipe. */
function WaterMarks({ h, storey, room }: { h: House; storey: StoreyId; room?: RoomShape }) {
  const box = pipeBox(h, storey)
  return (
    <g className="water">
      {waterPoints(h, storey).filter((p) => !room || contains(room.outline, p.at)).map(({ id, name, at: [x, y] }) => (
        <g key={id}>
          <circle cx={x} cy={y} r={60} />
          <text x={x} y={y < 300 ? y - 90 : y + 175} fontSize={115}>{name}*</text>
        </g>
      ))}
      {box && (!room || room.room.id === 'gang-1') && (
        <g>
          <path d={d([box.min, [box.max[0], box.min[1]], box.max, [box.min[0], box.max[1]]])} />
          <text x={(box.min[0] + box.max[0]) / 2 - 60} y={box.max[1] + 135} fontSize={115}>Rørkasse*</text>
        </g>
      )}
    </g>
  )
}

/** Windows in the slope, seen from above. */
export function RoofWindows({ h }: { h: House }) {
  return (
    <>
      {(h.exterior.roofWindows ?? []).map((w) => (
        <g key={w.id} className="roof-window">
          <path d={d([[w.x[0], w.y[0]], [w.x[1], w.y[0]], [w.x[1], w.y[1]], [w.x[0], w.y[1]]])} />
          <text x={(w.x[0] + w.x[1]) / 2} y={(w.y[0] + w.y[1]) / 2 + 40} fontSize={120}>takvindu</text>
        </g>
      ))}
    </>
  )
}

/** A new stair down to the basement. Inside it lies under the main stair, so only its outline shows. */
export function BasementStairMark({ h }: { h: House }) {
  const b = h.basementStair
  if (!b) return null
  const xs = b.outline.map((p) => p[0])
  const ys = b.outline.map((p) => p[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const [dx, dy] = b.down
  const len = Math.abs(dx) * (x1 - x0) + Math.abs(dy) * (y1 - y0)
  const c: Pt = [(x0 + x1) / 2, (y0 + y1) / 2]
  const top: Pt = [c[0] - (dx * len) / 2, c[1] - (dy * len) / 2]
  const at = (k: number): Pt => [top[0] + dx * k, top[1] + dy * k]
  // Outside: the full flight with its treads, then a landing at the door. Inside: a short arrow at its top end.
  const run = (len - 1000) / b.steps
  const across = (p: Pt) => (dx ? `M${p[0]} ${y0}L${p[0]} ${y1}` : `M${x0} ${p[1]}L${x1} ${p[1]}`)
  const label: Pt = b.labelAt ?? (b.outside ? [c[0], y1 + 330] : at(-420))
  return (
    <g className={b.outside ? 'cellar' : 'cellar under'}>
      <path d={d(b.outline)} />
      {b.outside && Array.from({ length: b.steps }, (_, i) => <path key={i} d={across(at((i + 1) * run))} />)}
      <path className="run" d={`M${at(180)}L${at(b.outside ? len - 500 : 1300)}`} markerEnd="url(#cellar-arrow)" />
      <text x={label[0]} y={label[1]} fontSize={150} dy={50}>{b.label}</text>
    </g>
  )
}

export function CellarArrow() {
  return (
    <marker id="cellar-arrow" viewBox="0 0 10 10" refX={5} refY={5} markerWidth={4} markerHeight={4} orient="auto-start-reverse">
      <path d="M0 0L10 5L0 10Z" fill="#4c5a5e" />
    </marker>
  )
}

/** A beam in the ceiling where a load-bearing wall was taken out: dashed line with 'bjelke'. */
export function RemovedWallBeams({ h, storey }: { h: House; storey: StoreyId }) {
  return (
    <>
      {(h.beams ?? []).filter((b) => b.storey === storey).map((b, i) => {
        const [x, y] = [(b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2]
        return (
          <g key={i} className="beam-line">
            <path d={d([b.a, b.b])} />
            <text className="beam-mark" x={x} y={y} fontSize={130} dy={45}>bjelke</text>
          </g>
        )
      })}
    </>
  )
}

/** 'bjelke' on a new opening in a load-bearing wall. */
export function BeamMark({ w, o }: { w: Wall; o: Opening }) {
  if (!o.beam) return null
  const [x, y] = wallPoint(w, o.at + o.width / 2, w.thickness / 2 + 190)
  return <text className="beam-mark" x={x} y={y} fontSize={130} dy={45}>bjelke</text>
}

function Dimension({ a, b, label, size, estimated }: { a: Pt; b: Pt; label: string; size: number; estimated?: boolean }) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  const [ux, uy] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]
  const tick = size * 0.45
  let angle = (Math.atan2(uy, ux) * 180) / Math.PI
  if (angle > 89) angle -= 180
  if (angle < -91) angle += 180
  const mark = (p: Pt) => `M${p[0] - (ux + uy) * tick * 0.6} ${p[1] - (uy - ux) * tick * 0.6}L${p[0] + (ux + uy) * tick * 0.6} ${p[1] + (uy - ux) * tick * 0.6}`
  const text = estimated ? `${label}*` : label
  const fits = len > text.length * size * 0.6
  return (
    <g className="dim">
      <path d={`M${a}L${b}${mark(a)}${mark(b)}`} />
      {fits && (
        <text transform={`translate(${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}) rotate(${angle})`} fontSize={size} dy={-size * 0.35}>
          {text}
        </text>
      )}
    </g>
  )
}

function ItemSymbol({ i, label }: { i: Item; label: boolean }) {
  const [w, h] = [i.max[0] - i.min[0], i.max[1] - i.min[1]]
  const [cx, cy] = [i.min[0] + w / 2, i.min[1] + h / 2]
  const vertical = h > w * 1.3
  const size = Math.min(150, (Math.max(w, h) / i.name.length) * 1.5, Math.min(w, h) * 0.5)
  return (
    <g className="item">
      <title>{i.name}</title>
      {i.kind === 'round'
        ? <ellipse cx={cx} cy={cy} rx={w / 2} ry={h / 2} />
        : <rect x={i.min[0]} y={i.min[1]} width={w} height={h} rx={i.kind === 'box' || i.kind === 'table' ? 15 : 70} />}
      {label && i.kind !== 'chair' && size > 60 && (
        <text transform={`translate(${cx} ${cy}) rotate(${vertical ? -90 : 0})`} fontSize={size} dy={size * 0.35}>{i.name}</text>
      )}
    </g>
  )
}

function Stairs({ h, storey }: { h: House; storey: StoreyId }) {
  const steps = treads(h.stairs)
  if (storey === '2') {
    return (
      <g className="stairs">
        <path d={d(h.stairs.hatch)} className="void" />
        {steps.slice(4).map((t) => <path key={t.top} d={d(t.outline)} />)}
      </g>
    )
  }
  return (
    <g className="stairs">
      {steps.map((t, i) => {
        const [x, y] = t.outline.reduce(([a, b], p) => [a + p[0] / t.outline.length, b + p[1] / t.outline.length], [0, 0])
        return (
          <g key={t.top}>
            <path d={d(t.outline)} />
            <text x={x} y={y + 40} fontSize={110}>{i + 1}</text>
          </g>
        )
      })}
    </g>
  )
}

/** Where the sloped ceiling starts, and where it passes 1.90 m. */
function CeilingLines({ s }: { s: RoomShape }) {
  const { min, max } = s.bounds
  return (
    <>
      {s.room.slopes.map((slope) => {
        const [x0, x1] = slope.x ?? [min[0], max[0]]
        const y = (run: number) => (slope.side === 'east' ? min[1] + run : max[1] - run)
        const low = headroomRun(s.room, slope)
        return (
          <g key={slope.side} className="ceiling">
            <rect x={x0} width={x1 - x0} y={Math.min(y(0), y(low))} height={low} />
            <path d={`M${x0} ${y(slope.run)}H${x1}`} />
          </g>
        )
      })}
    </>
  )
}

/** Doors and windows in the walls around one room, with the side the room is on. */
function roomOpenings(h: House, s: RoomShape) {
  return h.walls.filter((w) => w.storey === s.room.storey).flatMap((w) =>
    w.openings.flatMap((o) =>
      ([1, -1] as const)
        .filter((side) => contains(s.outline, wallPoint(w, o.at + o.width / 2, side * (w.thickness / 2 + 60))))
        .map((side) => ({ w, o, side }))))
}

function RoomDimensions({ h, s }: { h: House; s: RoomShape }) {
  const { min, max } = s.bounds
  const gap = 480
  const size = 125
  const seen = new Set<string>()
  return (
    <g>
      <Dimension a={[min[0], min[1] - gap]} b={[max[0], min[1] - gap]} label={cm(s.bounds.width)} size={size * 1.2} />
      <Dimension a={[min[0] - gap, max[1]]} b={[min[0] - gap, min[1]]} label={cm(s.bounds.depth)} size={size * 1.2} />
      {/* Edges that are not already covered by the two overall dimensions. */}
      {s.outline.map((a, i) => {
        const b = s.outline[(i + 1) % s.outline.length]
        const len = Math.hypot(b[0] - a[0], b[1] - a[1])
        if (len < 250 || Math.abs(len - s.bounds.width) < 30 || Math.abs(len - s.bounds.depth) < 30) return null
        const key = `${Math.round(len)}`
        if (seen.has(key)) return null
        seen.add(key)
        const n: Pt = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len]
        const mid: Pt = [(a[0] + b[0]) / 2 + n[0] * 20, (a[1] + b[1]) / 2 + n[1] * 20]
        const inward = contains(s.outline, mid) ? 1 : -1
        const off = (p: Pt): Pt => [p[0] + n[0] * 130 * inward, p[1] + n[1] * 130 * inward]
        return <Dimension key={key} a={off(a)} b={off(b)} label={cm(len)} size={size * 0.85} />
      })}
      {roomOpenings(h, s).map(({ w, o, side }) => {
        const across = side * (w.thickness / 2 + 330)
        return (
          <Dimension
            key={o.id} a={wallPoint(w, o.at, across)} b={wallPoint(w, o.at + o.width, across)}
            label={cm(o.width)} size={size * 0.85} estimated={o.widthSource === 'estimated'}
          />
        )
      })}
    </g>
  )
}

function RoomLabel({ s, big }: { s: RoomShape; big: boolean }) {
  const { bounds: { min, max }, room } = s
  const small = s.bounds.width < 2500
  const size = big ? 170 : small ? 150 : 210
  // Rooms with stairs, a cut corner or a tub: the label sits over the free floor.
  const at: Record<string, Pt> = { 'gang-1': [4950, 1650], toalett: [5700, 560], 'gang-2': [4850, 2150], loftstue: [6400, 4600] }
  const [x, y] = room.label ?? at[room.id] ?? [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2]
  return (
    <g className="label" transform={`translate(${x} ${y})`}>
      <text fontSize={size} className="name">{room.name}</text>
      <text fontSize={size * 0.72} y={size * 1.05}>{m2(s.area)}</text>
      {!big && <text fontSize={size * 0.72} y={size * 1.95}>{cm(s.bounds.width)} × {cm(s.bounds.depth)}</text>}
    </g>
  )
}

/** Porch and terrace, cut off at the edge of the drawing. Estimated, so marked '*'. */
function OutsidePlan({ h }: { h: House }) {
  const { porch, terrace } = h.exterior
  const [t, front] = [h.outerWall, h.inner.y + h.outerWall]
  return (
    <g className="outside">
      {porch && <path d={`M${porch.x[0]} ${-t}V-900M${porch.x[1]} ${-t}V-900`} />}
      {(h.exterior.platforms ?? []).filter((p) => p.kind !== 'canopy').map((p) => <path key={`${p.min}`} fill="none" d={d([p.min, [p.max[0], p.min[1]], p.max, [p.min[0], p.max[1]]])} />)}
      <path d={`M${terrace.x[0]} ${front}V${front + 850}M${terrace.x[1]} ${front}V${front + 850}`} />
      {porch && <text x={porch.x[1] - 420} y={-450} fontSize={150}>Bislag*</text>}
      <text x={terrace.x[0] + 700} y={front + 500} fontSize={150}>Terrasse*</text>
    </g>
  )
}

function ScaleBar({ x, y }: { x: number; y: number }) {
  return (
    <g className="scalebar" transform={`translate(${x} ${y})`}>
      {[0, 1, 2].map((i) => <rect key={i} x={i * 1000} width={1000} height={70} className={i % 2 ? 'odd' : ''} />)}
      {[0, 1, 2, 3].map((i) => <text key={i} x={i * 1000} y={230} fontSize={150}>{i}{i === 3 ? ' m' : ''}</text>)}
    </g>
  )
}

function North({ x, y, h }: { x: number; y: number; h: House }) {
  const [nx, ny] = planDir(h, 0)
  return (
    <g className="north" transform={`translate(${x} ${y})`}>
      <circle r={260} />
      <path d="M-190 0L90 -100L30 0L90 100Z" transform={`rotate(${northRotation(h)})`} />
      <text x={nx * 420} y={ny * 420 + 65} fontSize={190} textAnchor="middle">N</text>
    </g>
  )
}

export function Plan(props: {
  house: House
  storey: StoreyId
  shapes: RoomShape[]
  room?: RoomShape
  interior: boolean
  hovered?: string
  onHover: (id?: string) => void
  onPick: (id?: string) => void
}) {
  const { house: h, storey, shapes, room, interior } = props
  const walls = h.walls.filter((w) => w.storey === storey)
  const pad = 900
  const box = room
    ? [room.bounds.min[0] - pad, room.bounds.min[1] - pad, room.bounds.width + 2 * pad, room.bounds.depth + 2 * pad]
    : (({ x0, y0, x1, y1 }) => [x0 - 1500, y0 - 1700, x1 - x0 + 3000, y1 - y0 + 3400])(extent(h))
  const inside = (i: Item) => !room || contains(room.outline, [(i.min[0] + i.max[0]) / 2, (i.min[1] + i.max[1]) / 2])
  const layer = (visible: boolean, node: ReactNode) => (visible ? node : null)
  return (
    <svg
      className={room ? 'plan focused' : 'plan'} viewBox={box.join(' ')} role="img"
      aria-label={room ? `Plantegning av ${room.room.name}` : `Plantegning av ${storey}. etasje`}
    >
      <defs><CellarArrow /></defs>
      {shapes.map((s) => (
        <path
          key={s.room.id} d={[s.outline, ...s.holes].map(d).join('')} fillRule="evenodd"
          className={['room', room && room !== s ? 'dimmed' : '', props.hovered === s.room.id ? 'hovered' : ''].join(' ')}
          onPointerEnter={() => props.onHover(s.room.id)} onPointerLeave={() => props.onHover()}
          onClick={() => props.onPick(s.room.id)}
        />
      ))}
      <g pointerEvents="none">
        {shapes.filter((s) => !room || s === room).map((s) => <CeilingLines key={s.room.id} s={s} />)}
        {!room && <ExtensionMark h={h} storey={storey} />}
        {!room && <WingMarks h={h} storey={storey} />}
        {storey === '2' && <RoofWindows h={h} />}
        <Stairs h={h} storey={storey} />
        {storey === '1' && <BasementStairMark h={h} />}
        {room && shapes.filter((s) => s !== room).map((s) => <path key={s.room.id} d={d(s.outline)} className="veil" />)}
        {!room && storey === '1' && <OutsidePlan h={h} />}
        {layer(interior, h.items.filter((i) => i.storey === storey && inside(i)).map((i) => <ItemSymbol key={i.id} i={i} label={!!room} />))}
        <path className="walls" d={solidArea(h, storey).flat().map((r) => d(r as Pt[])).join('')} fillRule="evenodd" />
        {walls.flatMap((w) => w.openings.map((o) =>
          o.type === 'door' ? <DoorSymbol key={o.id} w={w} o={o} /> : <WindowSymbol key={o.id} w={w} o={o} />))}
        {walls.flatMap((w) => w.openings.map((o) => <GuessMark key={`g${o.id}`} w={w} o={o} />))}
        {walls.flatMap((w) => w.openings.map((o) => <BeamMark key={`b${o.id}`} w={w} o={o} />))}
        <RemovedWallBeams h={h} storey={storey} />
        {layer(!room || !interior, (room ? [room] : shapes).map((s) => <RoomLabel key={s.room.id} s={s} big={!!room} />))}
        <WaterMarks h={h} storey={storey} room={room} />
        <ServiceMarks h={h} storey={storey} room={room} />
        {room
          ? <RoomDimensions h={h} s={room} />
          : (
            <>
              <Dimension a={[0, -1250]} b={[storeyLength(h, storey), -1250]} label={`${cm(storeyLength(h, storey))} innvendig`} size={190} />
              <Dimension a={[-750, h.inner.y]} b={[-750, 0]} label={`${cm(h.inner.y)} innvendig`} size={190} />
              <ScaleBar x={0} y={h.inner.y + 1150} />
              <North h={h} x={h.inner.x - 300} y={h.inner.y + 1250} />
            </>
          )}
      </g>
    </svg>
  )
}

export { roomOpenings }
