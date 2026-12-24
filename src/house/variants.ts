import { alongX, alongY, asIs, door, OUT, window_, X, Y, type OpeningSpec } from './asis'
import type { BasementStair, Beam, House, Item, Opening, Pt, Room, Stairs, StoreyId, Wall, Wing } from './types'
import { compassLong, compassShort, facing } from '../geometry/orientation'

// Proposals (forslag): sketches built as changes on top of the house as it stands (asis.ts).
// Every proposal has all the must-haves in 02-processed/wishes.md, worked into one plan:
// - The entrance stays the heart of the house. A new straight stair rises from the hall, right inside
//   the front door, and runs on through the TV-stue wall; the hall gets the old stair's floor back.
// - The kitchen and both bathrooms stay where their pipes are. The kitchen grows into the spisestue;
//   the upstairs bath takes the toilet and the office above the downstairs bath (one stack).
// - The extension (A on the bath gable) or the low wing (C, D, E) only adds dry rooms. B is the owner's own
//   idea: the stair moves into the bath, the hall opens on an axis to the terrace, the bath grows into a wing.
// All walls count as load-bearing: new openings in them are marked `beam`, and no wall is taken down
// (the short wall under today's stairs excepted). The chimney stays for the TV-stue stove; only the
// spisestue stove goes.

export interface Variant {
  id: string
  /** «Forslag A» */
  name: string
  /** What sets it apart, in a few words. */
  title: string
  summary: string
  changes: string[]
  house: House
}

const COMMON = [
  'Skisse, ikke prosjektert. Mål på nye deler er forslag.',
  'Alle vegger regnes som bærende. Nye åpninger i dem er merket «bjelke» og må bekreftes av ingeniør.',
  'Tilbygg krever søknad. Avstand til nabogrense og utnyttelsesgrad er ikke sjekket.',
]

// ---- Building blocks ----

type Spec = OpeningSpec & { type: 'door' | 'window' }

/** A proposed opening: neither measured nor estimated. */
const proposed = (o: Spec): Spec => ({ widthSource: 'proposed', placeSource: 'proposed', heightSource: 'proposed', ...o })
const opening = (o: Spec): Spec => proposed(o)
const beamed = (o: Spec): Spec => proposed({ beam: true, ...o })

/** Start of a wall along its own axis, as `from` in asis.ts counts. */
const wallStart = (w: Wall) => (w.a[1] === w.b[1] ? Math.min(w.a[0], w.b[0]) : Math.min(w.a[1], w.b[1]))

function toOpening(w: Wall, { from, ...o }: Spec): Opening {
  return {
    at: from - wallStart(w), sill: o.type === 'door' ? 0 : 900, height: o.type === 'door' ? 2030 : 1200,
    widthSource: 'measured', placeSource: 'measured', ...o,
  }
}

interface Change {
  /** Extend the house past the bath gable: new inside length (X for none), and the storeys the extension has. */
  length: number
  storeys: StoreyId[]
  /** Roof of a one-storey extension. */
  roof?: 'terrace' | 'sedum'
  removeWalls?: string[]
  removeOpenings?: string[]
  removeSolids?: string[]
  /** Openings to change, by id: new `from`, width, etc. */
  editOpenings?: Record<string, Partial<Spec>>
  addOpenings?: Record<string, Spec[]>
  addWalls?: Wall[]
  rooms: Room[]
  stairs: Stairs
  basement: House['basement']
  basementStair: BasementStair
  beams?: Beam[]
  items?: Item[]
  /** Low wings on other sides; their walls go in addWalls. */
  wings?: Wing[]
  /** Move or reshape the garden terrace. */
  terrace?: Partial<House['exterior']['terrace']>
  removePlants?: string[]
  /** New centre for the pond, when a wing needs its place. */
  pond?: Pt
  terraceSteps?: number
  lift?: number
}

const S0 = X + OUT // outside face of the old gable, where the extension starts

function build(c: Change): House {
  const nx = c.length
  const edit = (w: Wall): Wall => {
    // The old gable becomes an inner wall on the storeys the extension covers.
    const oldGable = w.outside && w.a[0] === w.b[0] && w.a[0] === X + OUT / 2 && c.storeys.includes(w.storey)
    return {
      ...w,
      outside: oldGable ? undefined : w.outside,
      openings: w.openings
        .filter((o) => !c.removeOpenings?.includes(o.id))
        .map((o): Opening => {
          const e = c.editOpenings?.[o.id]
          if (!e) return o
          const { from, ...rest } = e
          return {
            ...o, ...rest, widthSource: 'proposed', placeSource: 'proposed', heightSource: 'proposed',
            at: from === undefined ? o.at : from - wallStart(w),
          }
        }),
    }
  }
  // The extension's long walls start at the old gable's inside face, so their cladding meets the old walls.
  const shell = c.storeys.flatMap((s) => [
    alongX(s, `n${s}-east`, [-OUT, 0], [X, nx], { outside: -1 }),
    alongX(s, `n${s}-west`, [Y, Y + OUT], [X, nx], { outside: 1 }),
  ])
  const walls = [...asIs.walls.filter((w) => !c.removeWalls?.includes(w.id)).map(edit), ...shell, ...(c.addWalls ?? [])].map((w) => {
    const add = c.addOpenings?.[w.id]
    return add ? { ...w, openings: [...w.openings, ...add.map((o) => toOpening(w, o))] } : w
  })
  const e = asIs.exterior
  const lift = c.lift ?? 0
  return {
    ...asIs,
    inner: { x: nx, y: Y },
    walls,
    solids: asIs.solids.filter((s) => !c.removeSolids?.includes(s.id)),
    rooms: c.rooms,
    items: c.items ?? [],
    stairs: c.stairs,
    basement: c.basement,
    basementStair: c.basementStair,
    beams: c.beams,
    extension: nx > X ? { from: X, to: nx, storeys: c.storeys, roof: c.roof } : undefined,
    wings: c.wings,
    garden: asIs.garden.filter((g) => !c.removePlants?.includes(g.id)),
    site: { ...asIs.site, surfaces: asIs.site.surfaces.map((s) => (s.kind === 'pond' && c.pond ? { ...s, at: c.pond } : s)) },
    exterior: {
      ...e,
      ground: e.ground - lift,
      terrace: { ...e.terrace, ...c.terrace, steps: { ...e.terrace.steps, count: c.terraceSteps ?? e.terrace.steps.count } },
    },
  }
}

const room = (id: string, storey: StoreyId, name: string, seed: Pt, floor: Room['floor'], slopes: Room['slopes'] = []): Room => {
  const was = asIs.rooms.find((r) => r.id === id)
  return { id, storey, name, seed, floor, slopes: was?.slopes ?? slopes, height: was?.height ?? (storey === '1' ? 2380 : 2330) }
}
const keep = (id: string, name?: string, seed?: Pt): Room => {
  const r = asIs.rooms.find((x) => x.id === id)!
  return { ...r, name: name ?? r.name, seed: seed ?? r.seed }
}
const east = (low = 1450, run = 1240) => [{ side: 'east' as const, low, run }]
const west = (low = 1450, run = 1240) => [{ side: 'west' as const, low, run }]

/** 2620 mm floor to floor in 14 rises of about 187: two more and gentler than today's 12 of about 218. */
const RISERS = [187, 187, 187, 187, 187, 187, 188, 187, 187, 187, 187, 187, 187, 188]
const GOING = 250

/** New south gable for each storey, with its windows. */
const gable = (storey: StoreyId, nx: number, windows: Spec[]) =>
  alongY(storey, `n${storey}-south`, [nx, nx + OUT], [-OUT, Y + OUT], { outside: -1, openings: windows.map(proposed) })

const area = (ext: number) => Math.round((ext * (Y + 2 * OUT)) / 1e6)
/** From the outer corner of the extension to the trunk of the tree off the south-east corner. */
const treeGap = (nx: number) => {
  const t = asIs.garden.find((g) => g.kind === 'tree')!
  if (t.kind !== 'tree') return 0
  return Math.hypot(t.at[0] - (nx + OUT), t.at[1] + OUT) - t.trunk / 2
}
/** From the trunk of the big tree to the nearest point of a plan rectangle (outer faces). */
const treeToRect = (x0: number, x1: number, y0: number, y1: number) => {
  const t = asIs.garden.find((g) => g.kind === 'tree')!
  if (t.kind !== 'tree') return 0
  return Math.hypot(Math.max(x0 - t.at[0], 0, t.at[0] - x1), Math.max(y0 - t.at[1], 0, t.at[1] - y1)) - t.trunk / 2
}
/** Area in m² with a decimal comma, from mm × mm. */
const m2c = (a: number, b: number) => (Math.round((a * b) / 1e5) / 10).toFixed(1).replace('.', ',')
const m1 = (mm: number) => (mm / 1000).toFixed(1).replace('.', ',')

// Which way each side faces, from the owner's compass reading of the front door.
const F = facing(asIs)
const toward = (deg: number) => `${compassLong(deg)} (${compassShort(deg)})`

const prop = (w: Wall): Wall => ({ ...w, openings: w.openings.map((o) => ({ ...o, widthSource: 'proposed', placeSource: 'proposed', heightSource: 'proposed' })) })

// ---- The core both proposals share ----

// One straight flight, 90 wide, against the bathroom wall. It starts 1.6 m inside the front door and
// rises west through the TV-stue wall, arriving in the loftstue under the dormer, where the ceiling is
// full height. Under its upper end, walled off from the stue, is room for the stair down to the basement.
const ST = { x0: 5760, x1: 6660, y0: 1590 }
const STY1 = ST.y0 + 13 * GOING // 4840
const STAIRS: Stairs = {
  risers: RISERS,
  treads: Array.from({ length: 13 }, (): [number, number] => [GOING, GOING]),
  inner: [[ST.x0, ST.y0], [ST.x0, (ST.y0 + STY1) / 2], [ST.x0, STY1]],
  outer: [[ST.x1, ST.y0], [ST.x1, (ST.y0 + STY1) / 2], [ST.x1, STY1]],
  // Starts behind the toilet's wall upstairs; one step in, which leaves over 2 m above the stair.
  hatch: [[ST.x0, ST.y0 + 200], [ST.x1, ST.y0 + 200], [ST.x1, STY1], [ST.x0, STY1]],
  // Along the hall side, and on both sides where it stands free in the loftstue.
  rail: [[[ST.x0, ST.y0 + 200], [ST.x0, STY1]], [[ST.x1, 3190], [ST.x1, STY1]]],
}

/** Walls around the upper end of the stair where it stands in the stue, with a door at the end. */
const stairCase = (door_: Spec): Wall[] => [
  alongY('1', 'n1-stair-n', [ST.x0 - 100, ST.x0], [3210, STY1 + 100]),
  alongY('1', 'n1-stair-s', [ST.x1, ST.x1 + 100], [3210, STY1 + 100]),
  prop(alongX('1', 'n1-stair-end', [STY1, STY1 + 100], [ST.x0 - 100, ST.x1 + 100], { openings: [door_] })),
]

// The upstairs bath: the wall between the toilet and the office comes out (a beam takes its load), so
// the two become one room. A short new wall closes it off from the stair. Layout from owners' attic
// baths on byggebolig.no: WC and bathtub under the low slope, basin on a high wall, shower in the full-height corner.
const BATH_WALL = 6722.5
const bathWall = alongY('2', 'n2-bath-stair', [6665, 6780], [1700, 3190])
const bathBeam: Beam = { storey: '2', a: [BATH_WALL, 0], b: [BATH_WALL, 1700] }
const fixture = (name: string, [x0, y0, x1, y1]: [number, number, number, number], height: number, color = '#f6f5f1'): Item => ({
  id: `2-${name}`.toLowerCase().replaceAll(' ', '-'), storey: '2', kind: 'box', name, min: [x0, y0], max: [x1, y1], height, color,
})
const BATH_ITEMS: Item[] = [
  fixture('WC', [6000, 0, 6400, 650], 800),
  fixture('Badekar', [6900, 0, 8600, 750], 560),
  fixture('Dusj', [8670, 2080, 9570, 3080], 40, '#cfd8da'),
  fixture('Servant', [7200, 2580, 8400, 3080], 850),
  fixture('Vaskemaskin og tørketrommel', [5300, 1050, 5950, 1700], 1700, '#e9e6df'),
]

const CORE = {
  removeWalls: ['w1-basement', 'w2-hall-office'],
  removeOpenings: ['D-kjeller', 'D11', 'V-toalett'],
  editOpenings: { D6: { from: 400, width: 2900, leaf: false, beam: true } } as Record<string, Partial<Spec>>,
  openings: {
    'w1-hall-tv': [beamed(door({ id: 'A-trapp', from: ST.x0, width: ST.x1 - ST.x0, leaf: false }))],
    'w2-hall-loft': [beamed(door({ id: 'A-trapp-2', from: ST.x0, width: ST.x1 - ST.x0, leaf: false }))],
  } as Record<string, Spec[]>,
}

const CORE_CHANGES = [
  'Inngangen blir husets midtpunkt: ny rett trapp starter 1,6 m innenfor ytterdøra og går opp gjennom veggen til stua. 14 opptrinn på ca. 18,7 cm og inntrinn 25 cm (i dag 12 på ca. 22 cm, med vindeltrinn).',
  'Gangen får tilbake gulvet under dagens trapp: ca. 1,9 × 3,1 m fritt foran kjøkkendøra og døra til stua. Plass til en 60 cm dyp garderobe med skyvedører langs veggen.',
  'Oppe kommer trappa ut i loftstua under arken, med full takhøyde. Loftstua blir et lyst trappegalleri med dører til alle rom.',
  'Kjøkkenet blir der det er (rør og avløp blir), men åpnes mot spisestua med 2,9 m åpning. Ovnen i spisestua fjernes (pipa blir, for ovnen i TV-stua), så kjøkkenet kan vokse inn der.',
  'Badet i 1. etasje blir der det er og pusses opp.',
  'Bad oppe: veggen mellom toalettet og kontoret tas ut (bjelke i taket), så det blir ett stort bad på ca. 12 m², med inngang fra gangen der toalettdøra er i dag. Kontoret ligger rett over badet i 1. etasje, så rørene går rett ned.',
  'Innredning som i loftsbad andre har bygget: WC og badekar under det lave skråtaket, der man sitter eller ligger; servant på den høye veggen mot loftstua; dusj i hjørnet med full takhøyde; vaskemaskin og tørketrommel i den gamle toalettdelen.',
]

const kitchen = [keep('gang-1'), keep('bad'), keep('kjokken'), keep('spisestue'), { ...keep('tv-stue', 'Stue'), label: [8150, 5500] as Pt }]
const bath2 = [{ ...keep('kontor', 'Bad 2. etg', [8200, 1800]), floor: 'bath' as const, label: [7750, 1650] as Pt }]

// ---- Forslag A: two-storey extension, basement dug out, stair down from inside ----

const EXT_A = 3000
const NA = S0 + EXT_A

const a: Variant = {
  id: 'a',
  name: 'Forslag A',
  title: 'Tilbygg i to etasjer',
  summary: 'Ny rett trapp fra gangen. Kjøkken og bad blir der de er. Tilbygg i to etasjer: større stue, kontor, nytt soverom. Kjellertrapp innenfra.',
  changes: [
    `Tilbygg ${m1(EXT_A)} m på badegavlen, som vender mot ${toward(F.bathGable)}, i to etasjer, ca. ${area(EXT_A)} m² per etasje. Bare tørre rom i tilbygget.`,
    ...CORE_CHANGES,
    '1. etasje i tilbygget: stua utvides (3,3 m åpning i gamle gavl) med dør til hagen, og et kontor/gjesterom ved siden av badet.',
    '2. etasje i tilbygget: loftstua utvides, og et nytt soverom. Det gamle kontorvinduet blir innvendig, så badet oppe får takvindu.',
    'Kjeller: gulvet graves ned ca. 45 cm til ca. 2,30 m, med ny drenering og membran. Ny kjellertrapp innenfra, under hovedtrappa, med dør fra stua (i dag en 69 cm dør under trappa).',
    'Bjelke: kjøkken–spisestue, gang–stue og gang–loftstue (trappa), toalett–kontor (veggen tas ut, bad oppe), gamle gavl (stue, loftstue).',
    `Stammen på det store treet står ca. ${m1(treeGap(NA))} m fra hjørnet av tilbygget.`,
  ],
  house: build({
    length: NA,
    storeys: ['1', '2'],
    removeWalls: CORE.removeWalls,
    removeOpenings: [...CORE.removeOpenings, 'V-kontor', 'V-loftstue'],
    editOpenings: CORE.editOpenings,
    addOpenings: {
      ...CORE.openings,
      'w1-south': [beamed(door({ id: 'A-stue', from: 3500, width: 3300, leaf: false }))],
      'n1-east': [opening(window_({ id: 'V-kontor-ost', from: S0 + 900, width: 1200, sill: 900, height: 1155 }))],
      'n1-west': [opening(door({ id: 'D-hage', from: S0 + 900, width: 1000, hinge: 'start', swing: 1 }))],
      'w2-south': [beamed(door({ id: 'A-loftstue', from: 4300, width: 2600, leaf: false }))],
    },
    addWalls: [
      bathWall,
      ...stairCase(door({ id: 'D-kjeller-ny', from: ST.x0 + 50, width: 800, hinge: 'start', swing: 1 })),
      gable('1', NA, [window_({ id: 'V-kontor-sor', from: 900, width: 1200, sill: 900, height: 1155 }), window_({ id: 'V-stue-sor', from: 4000, width: 2400, sill: 400, height: 1600 })]),
      gable('2', NA, [window_({ id: 'V-soverom-sor', from: 900, width: 1770, sill: 780, height: 1150 }), window_({ id: 'V-loft-sor', from: 4500, width: 1770, sill: 700, height: 1150 })]),
      prop(alongX('1', 'n1-ext-mid', [3060, 3210], [S0, NA], { openings: [door({ id: 'D-kontor', from: S0 + 1700, width: 830, hinge: 'end', swing: -1 })] })),
      prop(alongX('2', 'n2-ext-mid', [3060, 3160], [S0, NA], { openings: [door({ id: 'D-soverom-ny', from: S0 + 1700, width: 830, hinge: 'end', swing: -1 })] })),
    ],
    rooms: [
      ...kitchen,
      room('stue-ny', '1', 'Stue (tilbygg)', [S0 + 1500, 5200], 'laminate'),
      room('kontor-1', '1', 'Kontor / gjesterom', [S0 + 1500, 1500], 'laminate'),
      keep('gang-2'), keep('gjesterom'), keep('hovedsoverom'), { ...keep('loftstue', 'Loftstue og trappegalleri'), label: [4750, 5400] as Pt }, ...bath2,
      room('soverom-ny', '2', 'Soverom (tilbygg)', [S0 + 1500, 1800], 'pine', east()),
      room('loft-ny', '2', 'Loftstue (tilbygg)', [S0 + 1500, 5200], 'tile', west()),
    ],
    stairs: STAIRS,
    beams: [bathBeam],
    items: BATH_ITEMS,
    basement: { height: 2300, change: 'gravd ned ca. 45 cm' },
    basementStair: {
      outline: [[ST.x0, ST.y0], [ST.x1, ST.y0], [ST.x1, STY1], [ST.x0, STY1]],
      down: [0, -1], steps: 14, outside: false, label: 'Kjellertrapp under, ned fra stua',
    },
  }),
}

// ---- Forslag B: the stair moves into the bath, the hall opens on an axis to the terrace ----
// The owner's idea. With the stair out of the hall, the front door, a wide opening and a wider terrace
// door line up: you see the garden as you come in (Alexander 134, Susanka on sight lines). The stair
// stands in the west part of today's bath, against the hall, and runs straight towards the ridge, so it
// arrives in the loftstue at full height. The bath keeps its pipes and grows out through the gable into a
// low wing with a lean-to roof, to about 15 m². Upstairs the office column takes the stairwell; the bath
// over the bath (one stack) and a laundry where the toilet was.

const BS = { x0: 6880, x1: 7780, y0: 1200 } // stair; the 1.2 m before it is a landing at floor level
const BSY1 = BS.y0 + 13 * GOING // 4450
const STAIRS_B: Stairs = {
  risers: RISERS,
  treads: Array.from({ length: 13 }, (): [number, number] => [GOING, GOING]),
  inner: [[BS.x0, BS.y0], [BS.x0, (BS.y0 + BSY1) / 2], [BS.x0, BSY1]],
  outer: [[BS.x1, BS.y0], [BS.x1, (BS.y0 + BSY1) / 2], [BS.x1, BSY1]],
  // Open from the entrance wall: the landing below gets the full height under the roof and a roof window.
  hatch: [[6780, 0], [BS.x1, 0], [BS.x1, BSY1], [BS.x0, BSY1], [BS.x0, 3080], [6780, 3080]],
  rail: [[[BS.x0, 3190], [BS.x0, BSY1]], [[BS.x1, 3190], [BS.x1, BSY1]]],
}
// The bath wing: set back 30 cm from the entrance side, as wide as the bath, long enough for about 15 m².
const BW = { x0: X, x1: 13500, y0: 100, y1: 3140 }
const AXIS = 4680 // the hall–stue opening and the terrace door both start here, on the line from the front door

const b: Variant = {
  id: 'b',
  name: 'Forslag B',
  title: 'Trapp i badet, åpen akse til hagen',
  summary: `Trappa flyttes inn i dagens bad, så gangen blir fri og det åpner seg en rett linje fra ytterdøra gjennom stua til terrassen (${compassShort(F.garden)}). Badet blir ca. 15 m² med en lav badfløy på gavlen.`,
  changes: [
    'Trappa står i den vestre delen av dagens bad, inntil gangen: rett løp mot mønet, 14 opptrinn på ca. 18,7 cm og inntrinn 25 cm, 90 cm bred. Foran første trinn er en 1,2 m repos i gulvhøyde, åpen mot gangen (veggen tas ut der, bjelke).',
    `Gangen blir helt fri. Ytterdøra, en 1,4 m åpning til stua og en ny, bredere terrassedør (1,4 m, glass) ligger på én linje: man ser hagen og kveldssola (${toward(F.garden)}) i det man kommer inn.`,
    'Linjen går langs kanten av stua, ikke gjennom midten: sofagruppa får en rolig ende mot gavlen, der det kommer et nytt vindu (lys fra to sider).',
    `Badet blir der rørene er og vokser ut gjennom gavlen (bjelke) i en lav fløy med pulttak, til ca. 15 m². Fløyen er trukket 30 cm inn fra inngangssida og er lavere enn vinduet i 2. etasje. Badvinduet flyttes øst for trappa; fløyen får vindu mot morgensola (${compassShort(F.bathGable)}), der den hører hjemme for et bad.`,
    'Badet har dør fra reposen, to meter fra ytterdøra: også et gjestebad for den som kommer inn. Over reposen er det åpent opp under taket, med takvindu: dagslys ned i trappa og gangen.',
    'Oppe kommer trappa ut i loftstua med full takhøyde. Kontoret blir trapperom og et bad på ca. 5 m² rett over badet (samme stamme). Toalettet og gulvet over den gamle trappa blir vaskerom og bod.',
    'Kjøkkenet blir der det er, men åpnes mot spisestua med 2,9 m åpning. Ovnen i spisestua fjernes (pipa blir).',
    'Kjeller: gulvet graves ned ca. 45 cm til ca. 2,30 m, med drenering og membran. Kjellertrapp under hovedtrappa, med dør der trappa står inn i stua.',
    'Avveiing: badet oppe blir mindre enn i de andre forslagene (ca. 5 m² mot 12 m²), til gjengjeld blir badet nede stort og gangen fri.',
    'Bjelke: gang–repos, gang–stue (aksen), gang–trapp, gamle gavl (bad), kjøkken–spisestue, kontor–loftstue (trappa).',
  ],
  house: build({
    length: X,
    storeys: [],
    removeWalls: ['w1-basement', 'w1-hall-bath', 'w1-bath-lining-south', 'w1-bath-lining-west', 'w1-south', 'w2-wc-stairs'],
    removeOpenings: ['D-kjeller', 'D1'],
    removeSolids: ['tub-end'],
    editOpenings: {
      ...CORE.editOpenings,
      'D-terrasse': { from: AXIS, width: 1400, leaf: false, beam: true },
      'V-bad': { from: 8200, width: 1100 },
      D11: { from: 7950, width: 750, beam: true },
    },
    addOpenings: {
      'w1-hall-tv': [
        beamed(door({ id: 'A-akse', from: AXIS, width: 1400, leaf: false })),
        beamed(door({ id: 'A-trapp', from: BS.x0, width: BS.x1 - BS.x0, leaf: false })),
      ],
      'w2-office-loft': [beamed(door({ id: 'A-trapp-2', from: BS.x0, width: BS.x1 - BS.x0, leaf: false }))],
      'w1-east': [opening(window_({ id: 'V-repos', from: 7030, width: 600, sill: 900, height: 1155 }))],
    },
    addWalls: [
      // The hall wall stays where the stair runs; the part at the landing comes out (beam).
      prop(alongY('1', 'n1-hall-stair', [6670, 6880], [BS.y0, 3060])),
      prop(alongY('1', 'n1-stair-bath', [BS.x1, BS.x1 + 100], [0, 2940], {
        openings: [door({ id: 'D-bad', from: 100, width: 800, hinge: 'start', swing: -1 })],
      })),
      prop(alongX('1', 'n1-bath-stue', [2940, 3060], [BS.x1 + 100, BW.x0])),
      // Walls round the top of the stair where it stands in the stue, with the basement door at the end.
      alongY('1', 'n1-stair-n', [BS.x0 - 100, BS.x0], [3210, BSY1 + 100]),
      alongY('1', 'n1-stair-s', [BS.x1, BS.x1 + 100], [3210, BSY1 + 100]),
      prop(alongX('1', 'n1-stair-end', [BSY1, BSY1 + 100], [BS.x0 - 100, BS.x1 + 100], {
        openings: [door({ id: 'D-kjeller-ny', from: BS.x0 + 50, width: 800, hinge: 'start', swing: 1 })],
      })),
      // What is left of the old gable: a stub at the entrance corner and the stue part, with a new window.
      alongY('1', 'w1-south-n', [X, X + OUT], [-OUT, BW.y0 + OUT], { outside: -1 }),
      prop(alongY('1', 'w1-south-stue', [X, X + OUT], [BW.y1 - OUT, Y + OUT], {
        outside: -1, openings: [window_({ id: 'V-stue-gavl', from: 4700, width: 1200, sill: 800, height: 1155 })],
      })),
      prop(alongX('1', 'wing-b-n', [BW.y0, BW.y0 + OUT], [X + OUT, BW.x1], { outside: -1 })),
      prop(alongX('1', 'wing-b-s', [BW.y1 - OUT, BW.y1], [X + OUT, BW.x1], { outside: 1 })),
      prop(alongY('1', 'wing-b-far', [BW.x1 - OUT, BW.x1], [BW.y0, BW.y1], {
        outside: -1, openings: [window_({ id: 'V-badfløy', from: 900, width: 1400, sill: 1100, height: 900 })],
      })),
      // Upstairs: a wall between the stairwell and the new bath, and one closing the laundry off the hall
      // where the old stair opening was.
      prop(alongY('2', 'n2-stair-bath', [BS.x1, BS.x1 + 100], [0, 3080])),
      prop(alongY('2', 'n2-hall-laundry', [5225, 5315], [1730, 3070])),
    ],
    wings: [{ id: 'badfløy', min: [BW.x0, BW.y0], max: [BW.x1, BW.y1], roof: { kind: 'pent', falls: 'x+', high: 3100, low: 2600 } }],
    beams: [
      { storey: '1', a: [6775, 0], b: [6775, BS.y0] },
      { storey: '1', a: [X + OUT / 2, BW.y0 + OUT], b: [X + OUT / 2, 2940] },
    ],
    items: [
      fixture('WC', [7980, 0, 8380, 650], 800),
      fixture('Dusj', [8670, 2180, 9570, 3080], 40, '#cfd8da'),
      fixture('Servant', [9070, 1250, 9570, 1850], 850),
      fixture('Vaskemaskin og tørketrommel', [5300, 2300, 5950, 2950], 1700, '#e9e6df'),
    ],
    rooms: [
      keep('gang-1'), { ...keep('bad', 'Bad', [10500, 1500]), label: [10300, 1500] as Pt }, keep('kjokken'), keep('spisestue'),
      { ...keep('tv-stue', 'Stue'), label: [8150, 5700] as Pt },
      keep('gang-2'), keep('gjesterom'), keep('hovedsoverom'), { ...keep('loftstue', 'Loftstue og trappegalleri'), label: [4750, 5400] as Pt },
      { ...keep('toalett', 'Vaskerom og bod', [6000, 2400]), id: 'vaskerom' },
      { ...keep('kontor', 'Bad 2. etg', [8700, 1800]), floor: 'bath' as const, label: [8700, 1700] as Pt },
    ],
    stairs: STAIRS_B,
    basement: { height: 2300, change: 'gravd ned ca. 45 cm' },
    basementStair: {
      outline: [[BS.x0, BS.y0], [BS.x1, BS.y0], [BS.x1, BSY1], [BS.x0, BSY1]],
      down: [0, -1], steps: 14, outside: false, label: 'Kjellertrapp under, ned fra stua',
    },
  }),
}

// ---- C, D, E: a low wing on the sunny side, after the owner's compass reading ----
// From byggeskikk guides (Tønsberg, Sarpsborg): a wing should be lower and narrower than the house and
// stand back from its corners, so the old house still reads; a gable house is not widened, but a long
// side can take a low lean-to; a big addition is joined with a set-back link. All three keep the shared
// core (stair, kitchen and bath where they are, one big upstairs bath) and dig the basement out.

const DUG = { height: 2300, change: 'gravd ned ca. 45 cm' }
const INSIDE_CELLAR: BasementStair = {
  outline: [[ST.x0, ST.y0], [ST.x1, ST.y0], [ST.x1, STY1], [ST.x0, STY1]],
  down: [0, -1], steps: 14, outside: false, label: 'Kjellertrapp under, ned fra stua',
}
const cellarDoor = () => stairCase(door({ id: 'D-kjeller-ny', from: ST.x0 + 50, width: 800, hinge: 'start', swing: 1 }))
const upstairs = (guest = 'Gjesterom') => [
  keep('gang-2'), keep('gjesterom', guest), keep('hovedsoverom'), { ...keep('loftstue', 'Loftstue og trappegalleri'), label: [4750, 5400] as Pt }, ...bath2,
]
const shared = {
  removeWalls: CORE.removeWalls,
  stairs: STAIRS,
  beams: [bathBeam],
  items: BATH_ITEMS,
  basement: DUG,
  basementStair: INSIDE_CELLAR,
}
const FRONT = Y + OUT // outer face of the garden wall

// C: a lean-to garden room along the sunny garden side, in front of the stue.
const CW = { x0: 3830, x1: X + OUT - 600, depth: 3200 }
const c: Variant = {
  id: 'c',
  name: 'Forslag C',
  title: 'Hagestue med pulttak mot sola',
  summary: `Lav hagestue med pulttak langs hagesida, som vender mot ${compassShort(F.garden)} og har sol det meste av dagen. Stua åpnes mot den; terrassen flyttes foran spisestua.`,
  changes: [
    `Hagestue på ca. ${m2c(CW.x1 - CW.x0 - 2 * OUT, CW.depth - OUT)} m² langs hagesida (${toward(F.garden)}): lavt pulttak under takfoten, store vinduer og dør ut. Trukket 60 cm inn fra hjørnet, så husets form står fram.`,
    'Stua (i dag TV-stua) åpnes mot hagestua med en 3,9 m åpning med bjelke. Terrassedøra og stuevinduet går inn i åpningen.',
    'Terrassen flyttes foran spisestua, inntil hagestua, i ly og med kveldssol. Ny terrassedør fra spisestua.',
    'Nytt vindu i gavlen i stua: når hagesida blir hagestue, får stua likevel lys fra to sider.',
    ...CORE_CHANGES,
    'Kontoret oppe blir bad, så gjesterommet blir kontor/gjesterom.',
    'Kjeller: gulvet graves ned ca. 45 cm til ca. 2,30 m, med drenering og membran. Kjellertrapp innenfra, under hovedtrappa, med dør fra stua.',
    'Bjelke: kjøkken–spisestue, gang–stue og gang–loftstue (trappa), toalett–kontor (veggen tas ut, bad oppe), stue–hagestue.',
    'Byggeskikk: et saltakshus bør ikke gjøres bredere, men et lavt pulttak på langsida er en vanlig og underordnet løsning.',
  ],
  house: build({
    length: X,
    storeys: [],
    ...shared,
    removeOpenings: [...CORE.removeOpenings, 'D-terrasse', 'V-tvstue', 'V-spisestue'],
    editOpenings: CORE.editOpenings,
    addOpenings: {
      ...CORE.openings,
      'w1-west': [
        beamed(door({ id: 'A-hagestue', from: 4900, width: 3900, leaf: false })),
        opening(door({ id: 'D-spisestue', from: 900, width: 1000, hinge: 'start', swing: 1 })),
        opening(window_({ id: 'V-spisestue-ny', from: 2100, width: 1200, sill: 770, height: 1155 })),
      ],
      'w1-south': [opening(window_({ id: 'V-stue-gavl', from: 4700, width: 1200, sill: 800, height: 1155 }))],
    },
    addWalls: [
      bathWall,
      ...cellarDoor(),
      prop(alongX('1', 'wing-c-front', [FRONT + CW.depth - OUT, FRONT + CW.depth], [CW.x0 + OUT, CW.x1 - OUT], {
        outside: 1,
        openings: [
          window_({ id: 'V-hagestue-1', from: 4400, width: 1800, sill: 450, height: 1750 }),
          door({ id: 'D-hagestue', from: 6450, width: 1000, hinge: 'start', swing: 1 }),
          window_({ id: 'V-hagestue-2', from: 7700, width: 1100, sill: 450, height: 1750 }),
        ],
      })),
      prop(alongY('1', 'wing-c-n', [CW.x0, CW.x0 + OUT], [FRONT, FRONT + CW.depth], {
        outside: 1, openings: [door({ id: 'D-hagestue-terrasse', from: FRONT + 600, width: 900, hinge: 'end', swing: 1 })],
      })),
      prop(alongY('1', 'wing-c-s', [CW.x1 - OUT, CW.x1], [FRONT, FRONT + CW.depth], {
        outside: -1, openings: [window_({ id: 'V-hagestue-morgen', from: FRONT + 900, width: 1200, sill: 700, height: 1300 })],
      })),
    ],
    wings: [{ id: 'hagestue', min: [CW.x0, FRONT], max: [CW.x1, FRONT + CW.depth], roof: { kind: 'pent', falls: 'y+', high: 3450, low: 2700 } }],
    terrace: { x: [300, CW.x0 - 200], depth: 4000 },
    rooms: [...kitchen, room('hagestue', '1', 'Hagestue', [6500, FRONT + 1500], 'laminate'), ...upstairs('Kontor / gjesterom')],
  }),
}

// D: a low wing off the bath gable with bedrooms on the ground floor, joined by a link set back from both long
// sides. Morning sun where people wake up (Alexander 138), not on a terrace; a lean-to roof on the link, no flat roof.
const LK = { x0: X + OUT, x1: X + OUT + 1600, y0: 2600, y1: 5000 }
const DW = { x0: LK.x1, x1: LK.x1 + 4200, y0: 1000, y1: 6600, mid: 3750 }
const d: Variant = {
  id: 'd',
  name: 'Forslag D',
  title: 'Lav fløy med soverom på bakkeplan',
  summary: `Lav fløy med saltak på badegavlen (${compassShort(F.bathGable)}), koblet med en smal mellomgang. Soverom og kontor på bakkeplan, ved badet: huset kan brukes på ett plan. Morgensola kommer der man våkner.`,
  changes: [
    `Fløy på ca. ${m2c(DW.x1 - DW.x0 - 2 * OUT, DW.y1 - DW.y0 - 2 * OUT)} m² ved badegavlen (${toward(F.bathGable)}): lavere og smalere enn huset, samme takvinkel. Soverom og kontor/gjesterom, begge med vindu mot morgensola.`,
    `Mellomgang på 1,6 m med lavt pulttak og glassdør ut mot hagen (${compassShort(F.garden)}). Den står trukket inn fra begge langsidene, så det gamle huset leses som før.`,
    'Morgensol passer for soverom (man våkner med den, og rommene er kjølige om kvelden), mens stue og terrasse beholder kveldssola på hagesida.',
    'Fra stua (i dag TV-stua) går en 1,4 m åpning med bjelke gjennom gavlen til mellomgangen.',
    ...CORE_CHANGES,
    'Soverom på bakkeplan rett ved badet: huset kan brukes på ett plan senere.',
    'Kjeller: gulvet graves ned ca. 45 cm til ca. 2,30 m, med drenering og membran. Kjellertrapp innenfra, under hovedtrappa, med dør fra stua.',
    'Bjelke: kjøkken–spisestue, gang–stue og gang–loftstue (trappa), toalett–kontor (veggen tas ut, bad oppe), stue–mellomgang.',
    `Stammen på det store treet står ca. ${m1(treeToRect(DW.x0, DW.x1, DW.y0, DW.y1))} m fra fløyen.`,
  ],
  house: build({
    length: X,
    storeys: [],
    ...shared,
    removeOpenings: CORE.removeOpenings,
    editOpenings: CORE.editOpenings,
    addOpenings: {
      ...CORE.openings,
      'w1-south': [beamed(door({ id: 'A-fløy', from: 3300, width: 1400, leaf: false }))],
    },
    addWalls: [
      bathWall,
      ...cellarDoor(),
      prop(alongX('1', 'wing-d-link-n', [LK.y0, LK.y0 + OUT], [LK.x0, LK.x1], { outside: -1 })),
      prop(alongX('1', 'wing-d-link-s', [LK.y1 - OUT, LK.y1], [LK.x0, LK.x1], {
        outside: 1, openings: [door({ id: 'D-mellomgang', from: LK.x0 + 300, width: 900, hinge: 'start', swing: 1 })],
      })),
      prop(alongY('1', 'wing-d-near', [DW.x0, DW.x0 + OUT], [DW.y0, DW.y1], {
        outside: 1,
        openings: [
          door({ id: 'D-soverom-fløy', from: 2900, width: 800, hinge: 'start', swing: -1 }),
          door({ id: 'D-kontor-fløy', from: 3950, width: 800, hinge: 'end', swing: -1 }),
        ],
      })),
      prop(alongY('1', 'wing-d-far', [DW.x1 - OUT, DW.x1], [DW.y0, DW.y1], {
        outside: -1,
        openings: [
          window_({ id: 'V-soverom-fløy', from: 1700, width: 1400, sill: 800, height: 1200 }),
          window_({ id: 'V-kontor-fløy', from: 4500, width: 1400, sill: 800, height: 1200 }),
        ],
      })),
      prop(alongX('1', 'wing-d-n', [DW.y0, DW.y0 + OUT], [DW.x0 + OUT, DW.x1 - OUT], { outside: -1 })),
      prop(alongX('1', 'wing-d-s', [DW.y1 - OUT, DW.y1], [DW.x0 + OUT, DW.x1 - OUT], {
        outside: 1, openings: [window_({ id: 'V-kontor-hage', from: DW.x0 + 1100, width: 1800, sill: 600, height: 1400 })],
      })),
      prop(alongX('1', 'wing-d-mid', [DW.mid, DW.mid + 100], [DW.x0 + OUT, DW.x1 - OUT])),
    ],
    wings: [
      { id: 'mellomgang', min: [LK.x0, LK.y0], max: [LK.x1, LK.y1], roof: { kind: 'pent', falls: 'y+', high: 3000, low: 2650 } },
      { id: 'fløy', min: [DW.x0, DW.y0], max: [DW.x1, DW.y1], roof: { kind: 'gable', ridge: 'x', eave: 2650, pitch: asIs.exterior.pitch } },
    ],
    rooms: [
      ...kitchen,
      room('mellomgang', '1', 'Mellomgang', [(LK.x0 + LK.x1) / 2, (LK.y0 + LK.y1) / 2], 'tile'),
      room('soverom-1', '1', 'Soverom (fløy)', [(DW.x0 + DW.x1) / 2, (DW.y0 + DW.mid) / 2], 'pine'),
      room('kontor-1', '1', 'Kontor / gjesterom', [(DW.x0 + DW.x1) / 2, (DW.mid + DW.y1) / 2], 'laminate'),
      ...upstairs(),
    ],
  }),
}

// E: the kitchen grows out through the kitchen gable into a low wing with evening sun and a door to the garden.
const EW = { x0: -OUT - 2800, x1: -OUT, y0: 600, y1: Y + OUT - 600 }
const e: Variant = {
  id: 'e',
  name: 'Forslag E',
  title: 'Kjøkkenfløy mot kveldssola',
  summary: `Kjøkkenet vokser ut gjennom kjøkkengavlen (${compassShort(F.kitchenGable)}) i en lav fløy med pulttak: spiseplass med kveldssol og dør til hagen. Spisestua blir allrom, åpent mot kjøkkenet.`,
  changes: [
    `Kjøkkenfløy på ca. ${m2c(EW.x1 - EW.x0 - OUT, EW.y1 - EW.y0 - 2 * OUT)} m² på kjøkkengavlen (${toward(F.kitchenGable)}): lavt pulttak under vinduene i 2. etasje, trukket 60 cm inn fra begge hjørnene.`,
    'Kjøkkenet blir der rørene er, men åpnes 2,4 m (bjelke) mot fløyen, der det er plass til spisebord og mer benk. Kjøkkenvinduet i gavlen går inn i åpningen.',
    `Dør fra fløyen ut mot hagen (${compassShort(F.garden)}) og terrassen, og vindu mot kveldssola.`,
    'Spisestua blir allrom, åpent mot kjøkkenet med 2,9 m åpning (bjelke); ovnen fjernes, pipa blir. Kjøkken, spiseplass og allrom ligger da sammen i hjørnet med kveldssol, det beste hjørnet av huset, i stedet for at det blir kontor.',
    'Kontoret oppe blir bad, så gjesterommet oppe blir kontor/gjesterom.',
    'Nytt vindu i gavlen i stua, så stua får lys fra to sider.',
    ...CORE_CHANGES.filter((t) => !t.startsWith('Kjøkkenet blir der det er')),
    'Kjeller: gulvet graves ned ca. 45 cm til ca. 2,30 m, med drenering og membran. Kjellertrapp innenfra, under hovedtrappa, med dør fra stua.',
    'Den store busken ved kjøkkengavlen må fjernes, og dammen flyttes ca. 1,4 m ut. Varmepumpa flyttes.',
    'Bjelke: kjøkken–fløy, kjøkken–allrom, gang–stue og gang–loftstue (trappa), toalett–kontor (veggen tas ut, bad oppe).',
  ],
  house: build({
    length: X,
    storeys: [],
    ...shared,
    removeOpenings: [...CORE.removeOpenings, 'V-kjokken'],
    editOpenings: CORE.editOpenings,
    addOpenings: {
      ...CORE.openings,
      'w1-north': [beamed(door({ id: 'A-kjøkkenfløy', from: 900, width: 2400, leaf: false }))],
      'w1-south': [opening(window_({ id: 'V-stue-gavl', from: 4700, width: 1200, sill: 800, height: 1155 }))],
    },
    addWalls: [
      bathWall,
      ...cellarDoor(),
      prop(alongY('1', 'wing-e-far', [EW.x0, EW.x0 + OUT], [EW.y0, EW.y1], {
        outside: 1,
        openings: [
          window_({ id: 'V-kjøkkenfløy', from: 1300, width: 1600, sill: 950, height: 1100 }),
          window_({ id: 'V-spiseplass', from: 3700, width: 2200, sill: 500, height: 1600 }),
        ],
      })),
      prop(alongX('1', 'wing-e-n', [EW.y0, EW.y0 + OUT], [EW.x0 + OUT, EW.x1], { outside: -1 })),
      prop(alongX('1', 'wing-e-s', [EW.y1 - OUT, EW.y1], [EW.x0 + OUT, EW.x1], {
        outside: 1,
        openings: [
          door({ id: 'D-kjøkkenfløy-hage', from: EW.x0 + 500, width: 1000, hinge: 'start', swing: 1 }),
          window_({ id: 'V-kjøkkenfløy-sør', from: EW.x0 + 1700, width: 800, sill: 500, height: 1600 }),
        ],
      })),
    ],
    wings: [{ id: 'kjøkkenfløy', min: [EW.x0, EW.y0], max: [EW.x1, EW.y1], roof: { kind: 'pent', falls: 'x-', high: 3150, low: 2650 } }],
    removePlants: ['busk'],
    pond: [-5600, 2300],
    rooms: [
      keep('gang-1'), keep('bad'), keep('kjokken'), keep('spisestue', 'Allrom'), { ...keep('tv-stue', 'Stue'), label: [8150, 5500] as Pt },
      room('kjokken-ny', '1', 'Kjøkken og spiseplass (fløy)', [(EW.x0 + EW.x1) / 2, 3600], 'laminate'),
      ...upstairs('Kontor / gjesterom'),
    ],
  }),
}

export const VARIANTS: Variant[] = [a, b, c, d, e]
export const variantById = (id?: string) => VARIANTS.find((v) => v.id === id)
export const VARIANT_NOTES = COMMON
