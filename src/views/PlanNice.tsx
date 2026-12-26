// The default plan: a presentation drawing for people who don't read technical drawings.
// Floors in their real material, walls with a soft shadow, sizes in metres on labels instead of dimension lines.
import { m, m2 } from '../format'
import { contains, headroomRun, rect, solidArea, type RoomShape } from '../geometry/rooms'
import { treads } from '../geometry/stairs'
import { storeyLength, wallPoint, wallQuad } from '../geometry/walls'
import type { House, Item, Pt, Room, StoreyId } from '../house/types'
import { northRotation, planDir } from '../geometry/orientation'
import { extent } from '../geometry/wings'
import { wingHas } from '../geometry/wingroof'
import { BasementStairMark, BeamMark, RemovedWallBeams, RoofWindows, ServiceMarks, WingMarks, CellarArrow, d, ExtensionMark, GuessMark, roomOpenings } from './Plan'

/** Floor finishes, as SVG patterns in mm. */
function Patterns() {
  const planks = (id: string, base: string, line: string, w: number, l: number) => (
    <pattern id={id} patternUnits="userSpaceOnUse" width={l} height={w * 2}>
      <rect width={l} height={w * 2} fill={base} />
      <path d={`M0 0H${l}M0 ${w}H${l}M${l * 0.62} 0V${w}M${l * 0.12} ${w}V${w * 2}`} stroke={line} strokeWidth={6} />
    </pattern>
  )
  const tiles = (id: string, base: string, line: string, s: number) => (
    <pattern id={id} patternUnits="userSpaceOnUse" width={s} height={s}>
      <rect width={s} height={s} fill={base} />
      <path d={`M0 0H${s}M0 0V${s}`} stroke={line} strokeWidth={8} />
    </pattern>
  )
  return (
    <defs>
      {planks('f-laminate', '#e2c398', '#cfab7b', 190, 1300)}
      {planks('f-pine', '#ecd09f', '#d9b47c', 140, 2400)}
      {planks('f-dark', '#8a5d48', '#74493a', 150, 1500)}
      {planks('f-deck', '#8f7466', '#7a6155', 120, 3000)}
      {tiles('f-tile', '#6c7173', '#5d6264', 300)}
      {tiles('f-bath', '#e4e1da', '#cfcbc2', 200)}
      <pattern id="low" patternUnits="userSpaceOnUse" width={160} height={160} patternTransform="rotate(45)">
        <rect width={160} height={160} fill="#ffffff" opacity={0.35} />
        <path d="M0 0V160" stroke="#ffffff" strokeWidth={40} opacity={0.55} />
      </pattern>
      <filter id="soft" x="-10%" y="-10%" width="120%" height="120%">
        <feDropShadow dx={0} dy={60} stdDeviation={90} floodColor="#2f3a36" floodOpacity={0.28} />
      </filter>
      <filter id="lift" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx={0} dy={25} stdDeviation={30} floodColor="#2f3a36" floodOpacity={0.25} />
      </filter>
      <CellarArrow />
      <marker id="arrow" viewBox="0 0 10 10" refX={5} refY={5} markerWidth={4} markerHeight={4} orient="auto-start-reverse">
        <path d="M0 0L10 5L0 10Z" fill="#7d7464" />
      </marker>
    </defs>
  )
}

const FLOOR: Record<Room['floor'], string> = {
  laminate: 'url(#f-laminate)', pine: 'url(#f-pine)', dark: 'url(#f-dark)', tile: 'url(#f-tile)', bath: 'url(#f-bath)',
}
/** Text on dark floors is still on a white card, so one ink works everywhere. */

/** A rounded card with centred lines of text; the first line is the title. */
function Card({ x, y, lines, size, strong = true }: { x: number; y: number; lines: string[]; size: number; strong?: boolean }) {
  const widest = Math.max(...lines.map((l, i) => l.length * size * (i === 0 && strong ? 0.6 : 0.5)))
  const [w, h] = [widest + size * 1.4, lines.length * size * 1.25 + size * 0.7]
  return (
    <g className="card" transform={`translate(${x} ${y})`}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={size * 0.55} />
      {lines.map((l, i) => (
        <text
          key={i} y={-h / 2 + size * 0.35 + (i + 0.82) * size * 1.25 - (i === 0 ? 0 : size * 0.12)}
          fontSize={i === 0 && strong ? size * 1.05 : size * 0.82} className={i === 0 && strong ? 'title' : ''}
        >{l}</text>
      ))}
    </g>
  )
}

/** Where the ceiling is lower than 1.90 m, hatched in white. */
function LowCeiling({ s, label }: { s: RoomShape; label: boolean }) {
  const { min, max } = s.bounds
  return (
    <>
      {s.room.slopes.map((slope) => {
        const [x0, x1] = slope.x ?? [min[0], max[0]]
        const low = headroomRun(s.room, slope)
        const y0 = slope.side === 'east' ? min[1] : max[1] - low
        return (
          <g key={slope.side} className="low">
            <rect x={x0} width={x1 - x0} y={y0} height={low} fill="url(#low)" />
            {label && low > 300 && x1 - x0 > 2200 && (
              <text x={(x0 + x1) / 2} y={y0 + low / 2 + 45} fontSize={120}>Skråtak · under 1,9 m</text>
            )}
          </g>
        )
      })}
    </>
  )
}

/** Light colours get dark text. */
const light = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 170
}

function Furniture({ i, label }: { i: Item; label: boolean }) {
  const [w, h] = [i.max[0] - i.min[0], i.max[1] - i.min[1]]
  const round = i.kind === 'round'
  const size = Math.min(110, (Math.max(w, h) / i.name.length) * 1.4, Math.min(w, h) * 0.45)
  return (
    <g className={light(i.color) ? 'furniture light' : 'furniture'}>
      <title>{i.name}</title>
      {round
        ? <ellipse cx={i.min[0] + w / 2} cy={i.min[1] + h / 2} rx={w / 2} ry={h / 2} fill={i.color} />
        : <rect x={i.min[0]} y={i.min[1]} width={w} height={h} rx={i.kind === 'sofa' || i.kind === 'bed' ? 90 : 30} fill={i.color} />}
      {label && size > 55 && (
        <text transform={`translate(${i.min[0] + w / 2} ${i.min[1] + h / 2}) rotate(${h > w * 1.3 ? -90 : 0})`} fontSize={size} dy={size * 0.35}>{i.name}</text>
      )}
    </g>
  )
}

function Stairs({ h, storey }: { h: House; storey: StoreyId }) {
  const steps = treads(h.stairs)
  const shown = storey === '2' ? steps.slice(4) : steps
  const centre = (o: Pt[]): Pt => o.reduce(([a, b], p) => [a + p[0] / o.length, b + p[1] / o.length], [0, 0])
  const path = shown.map((t) => centre(t.outline))
  return (
    <g className="nice-stairs">
      {storey === '2' && <path d={d(h.stairs.hatch)} className="void" />}
      {/* The way down can lie beside the lowest steps, where there is no room to show. */}
      {storey === '1' && h.basementStair && !h.basementStair.outside && <path d={d(h.basementStair.outline)} className="void" />}
      {shown.map((t) => <path key={t.top} d={d(t.outline)} />)}
      <path className="run" d={`M${path.map((p) => p.join(' ')).join('L')}`} markerEnd="url(#arrow)" />
    </g>
  )
}

/** Porch and terrace in full, with their steps. All estimated from video. */
function Outside({ h }: { h: House }) {
  const { porch, terrace, platforms } = h.exterior
  const t = h.outerWall
  const front = h.inner.y + t
  const [x0, x1] = terrace.x
  const far = front + terrace.depth
  const { cut, steps } = terrace
  const [cx, cy] = [x0 + cut.x, far - cut.y]
  const len = Math.hypot(cut.x, cut.y)
  const out = (p: Pt, k: number): Pt => [p[0] - (cut.y / len) * k, p[1] + (cut.x / len) * k]
  const flat = (platforms ?? []).filter((p) => p.kind !== 'canopy')
  const stoop = flat.filter((p) => p.max[1] < 0)
  return (
    <g className="outside-nice">
      <path d={d([[x0, front], [x1, front], [x1, far], [cx, far], [x0, cy]])} fill="url(#f-deck)" filter="url(#soft)" />
      {Array.from({ length: steps.count }, (_, i) => (
        <path key={i} d={d([out([cx, far], i * steps.run), out([cx, far], (i + 1) * steps.run), out([x0, cy], (i + 1) * steps.run), out([x0, cy], i * steps.run)])} className="step" />
      ))}
      {flat.map((p) => (
        <path key={`${p.min}`} d={d(rect(p.min, p.max))} fill={p.kind === 'deck' ? 'url(#f-deck)' : undefined} className={p.kind === 'deck' ? '' : p.max[1] < 0 ? 'step light' : 'step'} />
      ))}
      <text x={(x0 + x1) / 2 + 300} y={front + Math.min(1500, terrace.depth / 2)} fontSize={320} className="place">Terrasse</text>
      {porch
        ? <PorchPlan h={h} porch={porch} />
        : stoop.length > 0 && <text x={(stoop[0].min[0] + stoop[0].max[0]) / 2} y={Math.min(...stoop.map((p) => p.min[1])) - 220} fontSize={230} className="place">Inngang</text>}
    </g>
  )
}

function PorchPlan({ h, porch }: { h: House; porch: NonNullable<House['exterior']['porch']> }) {
  const t = h.outerWall
  const [p0, p1] = porch.x
  const py = -t - porch.depth
  const [o0, o1] = porch.opening
  const sd = porch.steps.depth
  return (
    <>
      <path d={d([[p0, py], [o0, py], [o0, py + sd], [o1, py + sd], [o1, py], [p1, py], [p1, -t], [p0, -t]])} className="porch" filter="url(#soft)" />
      {[0, 1].map((i) => <path key={i} d={d([[o0, py + i * porch.steps.run], [o1, py + i * porch.steps.run], [o1, py + (i + 1) * porch.steps.run], [o0, py + (i + 1) * porch.steps.run]])} className="step light" />)}
      <text x={(p0 + o0) / 2} y={py + porch.depth / 2 + 60} fontSize={230} className="place">Bislag</text>
      <text x={(o0 + o1) / 2} y={py - 220} fontSize={230} className="place">Inngang</text>
    </>
  )
}

function Compass({ x, y, h }: { x: number; y: number; h: House }) {
  const [nx, ny] = planDir(h, 0)
  return (
    <g className="compass" transform={`translate(${x} ${y})`}>
      <circle r={330} filter="url(#lift)" />
      <path d="M-230 0L60 -95L20 0L60 95Z" transform={`rotate(${northRotation(h)})`} />
      <text x={nx * 470} y={ny * 470 + 60} fontSize={170} textAnchor="middle">N</text>
    </g>
  )
}

/** Labels for the doors and windows of the open room, set just inside it. */
function OpeningTags({ h, s }: { h: House; s: RoomShape }) {
  return (
    <>
      {roomOpenings(h, s).map(({ w, o, side }) => {
        const [x, y] = wallPoint(w, o.at + o.width / 2, side * (w.thickness / 2 + 300))
        const what = o.type === 'window' ? 'Vindu' : o.id === 'D-terrasse' ? 'Terrassedør' : 'Dør'
        const width = `${Math.round(o.width / 10)} cm${o.widthSource === 'estimated' ? '*' : ''}`
        return <Card key={o.id} x={x} y={y} lines={[`${what} ${width}`]} size={95} strong={false} />
      })}
    </>
  )
}

/** Width and depth of the open room, on cards along two walls. */
function RoomSize({ s }: { s: RoomShape }) {
  const { min, max } = s.bounds
  return (
    <g className="size">
      <path d={`M${min[0] + 120} ${min[1] - 330}H${max[0] - 120}`} markerStart="url(#arrow)" markerEnd="url(#arrow)" />
      <path d={`M${min[0] - 330} ${min[1] + 120}V${max[1] - 120}`} markerStart="url(#arrow)" markerEnd="url(#arrow)" />
      <Card x={(min[0] + max[0]) / 2} y={min[1] - 330} lines={[m(s.bounds.width)]} size={120} strong={false} />
      <Card x={min[0] - 330} y={(min[1] + max[1]) / 2} lines={[m(s.bounds.depth)]} size={120} strong={false} />
    </g>
  )
}

const LABEL_AT: Record<string, Pt> = { 'gang-1': [4560, 1400], toalett: [5800, 620], 'gang-2': [4850, 2150], loftstue: [6400, 4600] }

export function PlanNice(props: {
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
  const t = h.outerWall
  const pad = 1000
  const box = room
    ? [room.bounds.min[0] - pad, room.bounds.min[1] - pad, room.bounds.width + 2 * pad, room.bounds.depth + 2 * pad]
    : (({ x0, y0, x1, y1 }) => {
      if (storey === '2') return [x0 - 700, y0 - 800, x1 - x0 + 1400, y1 - y0 + 1600]
      const { terrace: tr } = h.exterior
      const [left, top] = [Math.min(x0 - 700, tr.x[0] - 900), Math.min(-2500, y0 - 2200, ...(h.exterior.platforms ?? []).map((p) => p.min[1] - 800))]
      return [left, top, x1 + 700 - left, Math.max(h.inner.y + 3800, y1 + 900) - top]
    })(extent(h))
  const inside = (i: Item) => !room || contains(room.outline, [(i.min[0] + i.max[0]) / 2, (i.min[1] + i.max[1]) / 2])
  const len = storeyLength(h, storey)
  const outer = d([[-t, -t], [len + t, -t], [len + t, h.inner.y + t], [-t, h.inner.y + t]])
  return (
    <svg
      className={room ? 'plan nice focused' : 'plan nice'} viewBox={box.join(' ')} role="img"
      aria-label={room ? `Plantegning av ${room.room.name}` : `Plantegning av ${storey}. etasje`}
    >
      <Patterns />
      {storey === '1' && <Outside h={h} />}
      {(h.wings ?? []).map((w) => {
        const deck = storey === '2' && w.roof.kind === 'flat' && w.roof.deck
        if (!wingHas(w, storey) && !deck) return null
        return <path key={w.id} d={d(rect(w.min, w.max))} className={deck ? '' : 'shadow'} fill={deck ? 'url(#f-deck)' : undefined} filter="url(#soft)" />
      })}
      <path d={outer} className="shadow" filter="url(#soft)" />
      {shapes.map((s) => (
        <g key={s.room.id}>
          <path d={[s.outline, ...s.holes].map(d).join('')} fillRule="evenodd" fill={FLOOR[s.room.floor]} />
          <path
            d={[s.outline, ...s.holes].map(d).join('')} fillRule="evenodd"
            className={['hit', props.hovered === s.room.id ? 'hovered' : ''].join(' ')}
            onPointerEnter={() => props.onHover(s.room.id)} onPointerLeave={() => props.onHover()}
            onClick={() => props.onPick(s.room.id)}
          />
        </g>
      ))}
      <g pointerEvents="none">
        {shapes.map((s) => <LowCeiling key={s.room.id} s={s} label={!room || s === room} />)}
        {!room && <ExtensionMark h={h} storey={storey} />}
        {!room && <WingMarks h={h} storey={storey} />}
        <Stairs h={h} storey={storey} />
        {storey === '1' && <BasementStairMark h={h} />}
        {interior && h.items.filter((i) => i.storey === storey && inside(i)).map((i) => <Furniture key={i.id} i={i} label={!!room} />)}
        <path className="nice-walls" d={solidArea(h, storey).flat().map((r) => d(r as Pt[])).join('')} fillRule="evenodd" />
        {walls.flatMap((w) => w.openings.map((o) => (
          <path key={o.id} d={d(wallQuad(w, o.at, o.at + o.width))} className={o.type === 'window' ? 'glass' : 'doorway'} />
        )))}
        {walls.flatMap((w) => w.openings.filter((o) => o.type === 'window').map((o) => (
          <path key={o.id} d={`M${wallPoint(w, o.at)}L${wallPoint(w, o.at + o.width)}`} className="glass-line" />
        )))}
        {storey === '2' && <RoofWindows h={h} />}
        {walls.flatMap((w) => w.openings.map((o) => <GuessMark key={`g${o.id}`} w={w} o={o} />))}
        {walls.flatMap((w) => w.openings.map((o) => <BeamMark key={`b${o.id}`} w={w} o={o} />))}
        <RemovedWallBeams h={h} storey={storey} />
        {room && shapes.filter((s) => s !== room).map((s) => <path key={s.room.id} d={d(s.outline)} className="mist" />)}
        {(room ? [room] : shapes).map((s) => {
          const { min, max } = s.bounds
          const [x, y] = s.room.label ?? LABEL_AT[s.room.id] ?? [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2]
          const small = s.bounds.width < 2500 || s.bounds.depth < 2000
          return (
            <Card
              key={s.room.id} x={x} y={y} size={room ? 160 : (small ? 140 : 190) * (storey === '1' ? 1.1 : 1)}
              lines={[s.room.name, m2(s.area), `${m(s.bounds.width)} × ${m(s.bounds.depth)}`]}
            />
          )
        })}
        <ServiceMarks h={h} storey={storey} room={room} />
        {room
          ? <><RoomSize s={room} /><OpeningTags h={h} s={room} /></>
          : <Compass h={h} x={h.inner.x + 200} y={storey === '1' ? -1800 : -450} />}
      </g>
    </svg>
  )
}
