import { alongX, alongY, asIs, door, OUT, window_, X, Y, type OpeningSpec } from './asis'
import type { BasementStair, Beam, House, Item, Opening, Pt, Room, Stairs, StoreyId, Wall, Wing } from './types'
import { compassLong, compassShort, facing } from '../geometry/orientation'

// Proposals (forslag): sketches built as changes on top of the house as it stands (asis.ts).
// Every proposal has all the must-haves in 02-processed/wishes.md, worked into one plan:
// - The entrance stays the heart of the house. A new straight stair rises from the hall, right inside
//   the front door, and runs on through the TV-stue wall; the hall gets the old stair's floor back.
// - The kitchen and both bathrooms stay where their pipes are. The kitchen grows into the spisestue;
//   the upstairs bath takes the toilet and the office above the downstairs bath (one stack).
// - A keeps the stair in the hall; B and C move it into today's bath (the owner's idea), with the baths
//   moved into a two-storey extension. All extensions are plain: same roof and pitch as the house.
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

// ---- B and C: the stair moves into today's bath, a two-storey extension on the bath gable ----
// The owner's idea: the stair goes where the bath is, so the hall is free, and the bath moves into a plain
// extension in two storeys (same roof, same pitch), stacked over itself. The office stays (in the extension),
// and the old upstairs toilet becomes a laundry and store on its own pipes. B turns the stair once (L), C
// twice (U), so they can be compared. Both start where the bath door is today, next to the pipe box in the hall.

const EXT_BC = 3000
const NBC = S0 + EXT_BC
const SW = 1000 // stair width, enough for winders (TEK17: 0.8 m + 0.1 m)
const F1 = { x0: 7070, x1: 8570 } // first flight, along the entrance wall: 6 treads of 250
// The opening over the stairs starts at the second tread: under the floor before that there is over 2 m.
const HATCH_X = F1.x0 + GOING

const bcChanges = (shape: string, upstairsHall: string): string[] => [
  `Trappa flyttes inn i dagens bad, med start der baddøra er i dag, rett ved gangen. ${shape} 14 opptrinn på ca. 18,7 cm, inntrinn 25 cm, 1,0 m bred (i dag 12 på ca. 22 cm).`,
  'Gangen får hele gulvet tilbake: dagens trapp og kjellerdøra under den forsvinner. Plass til garderobe; døra til stua blir som i dag.',
  'Vinduet i dagens bad blir trappevindu: trappa får dagslys der den starter.',
  `Tilbygg ${m1(EXT_BC)} m på badegavlen i to etasjer, med samme tak og takvinkel som huset, ca. ${area(EXT_BC)} m² per etasje.`,
  'Nede i tilbygget: bad på ca. 9 m² mot inngangssida, og stua utvides mot hagesida (3,3 m åpning i gamle gavl) med dør til hagen.',
  `Oppe i tilbygget: bad på ca. 9 m² rett over badet nede (ny stamme), og kontoret, som får vindu i gavlen og dør fra loftstua. ${upstairsHall}`,
  'Toalettet oppe blir vaskerom og bod, på de rørene det har i dag.',
  'Kjøkkenet blir der det er, men åpnes mot spisestua med 2,9 m åpning. Ovnen i spisestua fjernes (pipa blir, for ovnen i stua).',
  'Kjeller: gulvet graves ned ca. 45 cm til ca. 2,30 m, med drenering og membran.',
]

/** What B and C share: the extension, its rooms, the kitchen, the laundry upstairs. */
const bcCommon = {
  length: NBC,
  storeys: ['1', '2'] as StoreyId[],
  removeOpenings: ['D-kjeller', 'D4', 'V-kontor', 'V-loftstue'],
  removeSolids: ['tub-end'],
  editOpenings: CORE.editOpenings,
  extWalls: [
    gable('1', NBC, [window_({ id: 'V-bad-ny', from: 900, width: 1200, sill: 1100, height: 900 }), window_({ id: 'V-stue-sor', from: 4000, width: 2400, sill: 400, height: 1600 })]),
    gable('2', NBC, [window_({ id: 'V-bad-2', from: 900, width: 1200, sill: 1000, height: 900 }), window_({ id: 'V-kontor-sor', from: 4500, width: 1770, sill: 700, height: 1150 })]),
    prop(alongX('1', 'n1-ext-mid', [3060, 3210], [S0, NBC])),
    prop(alongX('2', 'n2-ext-mid', [3060, 3160], [S0, NBC])),
  ],
  extOpenings: {
    'w1-south': [
      beamed(door({ id: 'D-bad', from: 2150, width: 800, hinge: 'end', swing: -1 })),
      beamed(door({ id: 'A-stue', from: 3500, width: 3300, leaf: false })),
    ],
    'w2-south': [
      beamed(door({ id: 'D-bad-2', from: 2150, width: 800, hinge: 'end', swing: -1 })),
      beamed(door({ id: 'D-kontor', from: 3400, width: 830, hinge: 'start', swing: -1 })),
    ],
    'n1-west': [opening(door({ id: 'D-hage', from: S0 + 900, width: 1000, hinge: 'start', swing: 1 }))],
  } as Record<string, Spec[]>,
  items: [
    fixture('WC', [S0 + 150, 0, S0 + 550, 650], 800),
    fixture('Dusj', [NBC - 1000, 2060, NBC, 3060], 40, '#cfd8da'),
    fixture('Servant', [S0 + 1000, 2560, S0 + 2000, 3060], 850),
    fixture('Vaskemaskin og tørketrommel', [5300, 0, 6600, 650], 1700, '#e9e6df'),
  ],
  rooms1: [
    keep('gang-1'), keep('kjokken'), keep('spisestue'), { ...keep('tv-stue', 'Stue'), label: [7700, 5500] as Pt },
    room('bad', '1', 'Bad', [S0 + 1500, 1500], 'bath'),
    room('stue-ny', '1', 'Stue (tilbygg)', [S0 + 1500, 5200], 'laminate'),
  ],
  rooms2: [
    keep('gjesterom'), keep('hovedsoverom'), keep('loftstue'),
    room('bad-2', '2', 'Bad 2. etg', [S0 + 1500, 1800], 'bath', east()),
    room('kontor-ny', '2', 'Kontor', [S0 + 1500, 5200], 'pine', west()),
  ],
  basement: { height: 2300, change: 'gravd ned ca. 45 cm' },
}

// B: one turn. Six treads east along the entrance wall, three winders in the corner by the gable, four
// treads towards the ridge. It arrives under the full height by the gable, on a landing that reaches the
// bath and the office in the extension and the loftstue.
const STAIRS_L: Stairs = {
  risers: RISERS,
  treads: [...Array.from({ length: 6 }, (): [number, number] => [GOING, GOING]), [0, 600], [0, 800], [0, 600], ...Array.from({ length: 4 }, (): [number, number] => [GOING, GOING])],
  inner: [[F1.x0, SW], [F1.x1, SW], [F1.x1, 2 * SW]],
  outer: [[F1.x0, 0], [X, 0], [X, 2 * SW]],
  hatch: [[HATCH_X, 0], [X, 0], [X, 2 * SW], [F1.x1, 2 * SW], [F1.x1, SW], [HATCH_X, SW]],
  rail: [[[HATCH_X, SW], [F1.x1, SW], [F1.x1, 2 * SW]]],
  cut: (F1.x1 + X) / 2,
}

const b: Variant = {
  id: 'b',
  name: 'Forslag B',
  title: 'Trapp i badet (L), tilbygg i to etasjer',
  summary: 'Trappa flyttes inn i dagens bad og svinger én gang. Gangen blir fri. Tilbygg i to etasjer på badegavlen med bad over bad, kontor og større stue. Toalettet oppe blir vaskerom og bod.',
  changes: [
    ...bcChanges(
      'Den går langs inngangsveggen, svinger med tre vindeltrinn ved gavlen og går de siste trinnene mot mønet, så den kommer opp med full takhøyde.',
      'Trappa kommer opp på en repos ved gamle gavl: derfra går en dør til badet, en til loftstua, og kontoret ligger rett ved.',
    ),
    'Nede går en kort bakgang fra gangen langs trappa til badet. Kjellertrappa ligger under hovedtrappa, med dør fra bakgangen.',
    'Over det lave skråtaket oppe tar trappa bare plass som i dag er for lav til å stå i, så rommet ved siden av blir et lyst trapperom. Takvindu over trappa.',
    'Vurdert: U-trapp (se forslag C). L-trappa tar mindre av 2. etasje og kommer opp nær badet og kontoret.',
    'Bjelke: gang–trapp og gang–bakgang, kjøkken–spisestue, gamle gavl (bad, stue, bad oppe, kontor), toalett–trappeåpning (veggen tas ut).',
  ],
  house: build({
    ...bcCommon,
    removeWalls: ['w1-basement', 'w1-bath-lining-south', 'w2-wc-stairs'],
    addOpenings: {
      ...bcCommon.extOpenings,
      'w1-hall-bath': [
        beamed(door({ id: 'A-trapp', from: 160, width: SW - 160, leaf: false })),
        beamed(door({ id: 'D-bakgang', from: 2050, width: 800, hinge: 'start', swing: 1 })),
      ],
    },
    addWalls: [
      ...bcCommon.extWalls,
      prop(alongX('1', 'n1-stair-back', [SW, SW + 100], [6880, F1.x1 - 100])),
      prop(alongY('1', 'n1-stair-back-2', [F1.x1 - 100, F1.x1], [SW, 2 * SW + 100])),
      prop(alongX('1', 'n1-cellar', [2 * SW, 2 * SW + 100], [F1.x1, X], {
        openings: [door({ id: 'D-kjeller-ny', from: F1.x1 + 100, width: 800, hinge: 'start', swing: 1 })],
      })),
      prop(alongY('2', 'n2-hall-laundry', [5225, 5315], [1730, 3070])),
    ],
    beams: [{ storey: '2', a: [5240, 1745], b: [6665, 1745] }],
    rooms: [
      ...bcCommon.rooms1,
      { ...room('bakgang', '1', 'Bakgang', [7600, 2400], 'laminate'), label: [7600, 1600] as Pt },
      ...bcCommon.rooms2,
      keep('gang-2'),
      { ...keep('toalett', 'Vaskerom og bod', [6000, 2400]), id: 'vaskerom' },
      { ...keep('kontor', 'Trapperom', [7500, 2400]), id: 'trapperom', floor: 'tile' as const },
    ],
    stairs: STAIRS_L,
    basementStair: {
      outline: [[F1.x0, 0], [X, 0], [X, 2 * SW], [F1.x1, 2 * SW], [F1.x1, SW], [F1.x0, SW]],
      down: [0, -1], steps: 14, outside: false, label: 'Kjellertrapp under, dør fra bakgangen', labelAt: [8300, 2650],
    },
  }),
}

// C: two turns. Six treads east along the entrance wall, a landing by the gable, six treads back west.
// It arrives in the middle of the house, where today's stair arrives; the upper hall reaches every room.
const STAIRS_U: Stairs = {
  risers: RISERS,
  treads: [...Array.from({ length: 6 }, (): [number, number] => [GOING, GOING]), [0, 4000], ...Array.from({ length: 6 }, (): [number, number] => [GOING, GOING])],
  inner: [[F1.x0, SW], [F1.x1, SW], [F1.x0, SW]],
  outer: [[F1.x0, 0], [X, 0], [X, 2 * SW], [F1.x0, 2 * SW]],
  hatch: [[HATCH_X, 0], [X, 0], [X, 2 * SW], [F1.x0, 2 * SW], [F1.x0, SW], [HATCH_X, SW]],
  rail: [[[HATCH_X, SW], [F1.x1, SW]], [[F1.x0, 2 * SW], [X, 2 * SW]]],
  cut: (F1.x0 + F1.x1) / 2,
}

const c: Variant = {
  id: 'c',
  name: 'Forslag C',
  title: 'Trapp i badet (U), tilbygg i to etasjer',
  summary: 'Som B, men trappa svinger to ganger og kommer opp midt i huset, der den gjør i dag. Kjellertrappa får dør rett fra gangen.',
  changes: [
    ...bcChanges(
      'Den går langs inngangsveggen, har en repos ved gavlen (med vindu) og går tilbake mot gangen, så den kommer opp midt i huset, der dagens trapp kommer opp.',
      'Oppe blir gangen større og når alle rom: gjesterom, loftstua, vaskerommet, og langs trappa fram til badet og kontoret.',
    ),
    'Kjellertrappa ligger under hovedtrappa, med dør rett fra gangen, og det blir en kort gang fra gangen til badet.',
    'Avveiing mot B: U-trappa kommer opp der det er naturlig å fordele seg, men tar mer av 2. etasje (det meste av dagens kontor blir trapp og gang).',
    'Bjelke: gang–trapp, gang–kjeller og gang–badegang, kjøkken–spisestue, gamle gavl (bad, stue, bad oppe, kontor), gang–kontor oppe (veggen tas ut).',
  ],
  house: build({
    ...bcCommon,
    removeWalls: ['w1-basement', 'w1-bath-lining-south', 'w2-hall-office'],
    // The upper hall wall stays only beside the laundry (the old toilet); past it, a beam.
    addOpenings: {
      ...bcCommon.extOpenings,
      'w1-hall-bath': [
        beamed(door({ id: 'A-trapp', from: 160, width: SW - 160, leaf: false })),
        beamed(door({ id: 'D-kjeller-ny', from: SW + 100, width: 800, hinge: 'start', swing: 1 })),
        beamed(door({ id: 'D-badegang', from: 2 * SW + 100, width: 800, hinge: 'start', swing: 1 })),
      ],
    },
    addWalls: [
      ...bcCommon.extWalls,
      prop(alongX('1', 'n1-stair-back', [2 * SW, 2 * SW + 100], [6880, X])),
      alongY('2', 'w2-laundry-office', [6665, 6780], [0, 1790]),
    ],
    beams: [{ storey: '2', a: [6722.5, 1790], b: [6722.5, 3190] }],
    rooms: [
      ...bcCommon.rooms1,
      room('badegang', '1', 'Gang til bad', [7800, 2500], 'laminate'),
      ...bcCommon.rooms2,
      { ...keep('gang-2', 'Gang 2. etg'), seed: [6000, 2600] as Pt, label: [7800, 2550] as Pt },
      { ...keep('toalett', 'Vaskerom og bod'), id: 'vaskerom' },
    ],
    stairs: STAIRS_U,
    basementStair: {
      outline: [[F1.x0, 0], [X, 0], [X, 2 * SW], [F1.x0, 2 * SW]],
      down: [1, 0], steps: 14, outside: false, label: 'Kjellertrapp under, dør fra gangen', labelAt: [8300, 1500],
    },
  }),
}

// ---- D: the owner's first version of the idea, with a plain two-storey extension ----
// A straight stair in the west part of today's bath, after a landing at floor level open to the hall, running towards
// the ridge and arriving in the loftstue (as the first B). The bath keeps its east half and its pipes and runs on into
// the extension, to about 15 m², with the bath upstairs stacked over it. The office is upstairs in the extension.

const DS = { x0: 6880, x1: 7780, y0: 1200 } // stair, 90 wide; the 1.2 m before it is a landing
const DSY1 = DS.y0 + 13 * GOING // 4450
const STAIRS_D: Stairs = {
  risers: RISERS,
  treads: Array.from({ length: 13 }, (): [number, number] => [GOING, GOING]),
  inner: [[DS.x0, DS.y0], [DS.x0, (DS.y0 + DSY1) / 2], [DS.x0, DSY1]],
  outer: [[DS.x1, DS.y0], [DS.x1, (DS.y0 + DSY1) / 2], [DS.x1, DSY1]],
  // Open from the entrance wall: the landing gets the height under the roof and a roof window.
  hatch: [[6780, 0], [DS.x1, 0], [DS.x1, DSY1], [DS.x0, DSY1], [DS.x0, 3080], [6780, 3080]],
  rail: [[[DS.x0, 3190], [DS.x0, DSY1]], [[DS.x1, 3190], [DS.x1, DSY1]]],
}

const d: Variant = {
  id: 'd',
  name: 'Forslag D',
  title: 'Rett trapp i badet, tilbygg i to etasjer',
  summary: 'Rett trapp i dagens bad, med repos rett innenfor ytterdøra. Badet vokser inn i et vanlig tilbygg i to etasjer, til ca. 15 m², med bad over bad. Kontor i tilbygget, vaskerom og bod der toalettet er.',
  changes: [
    'Trappa står i den vestre delen av dagens bad, inntil gangen: rett løp mot mønet, 14 opptrinn på ca. 18,7 cm, inntrinn 25 cm, 90 cm bred. Foran første trinn er en 1,2 m repos i gulvhøyde, åpen mot gangen (veggen tas ut der, bjelke).',
    'Over reposen er det åpent opp under taket, med takvindu, og badevinduet flyttes øst for trappa: dagslys ned i trappa og gangen.',
    'Gangen får hele gulvet tilbake. Døra til stua blir som i dag.',
    'Trappa kommer opp midt i loftstua, med full takhøyde. Toppen av trappa står ca. 1,3 m inn i stua, med kjellerdøra i enden.',
    `Tilbygg ${m1(EXT_BC)} m på badegavlen i to etasjer, med samme tak og takvinkel som huset, ca. ${area(EXT_BC)} m² per etasje.`,
    'Badet beholder rørene i den østre halvdelen og fortsetter gjennom gamle gavl (bjelke) inn i tilbygget, til ca. 15 m². Døra er fra reposen, to meter fra ytterdøra.',
    'Oppe ligger badet rett over badet nede, også ca. 14 m²; det kan deles med en vegg om det blir for stort. Kontoret ligger i tilbygget mot hagen, med dør fra loftstua.',
    'Nede i tilbygget mot hagen: stua utvides (3,3 m åpning i gamle gavl) med dør til hagen.',
    'Toalettet oppe blir vaskerom og bod, på de rørene det har i dag.',
    'Kjøkkenet blir der det er, men åpnes mot spisestua med 2,9 m åpning. Ovnen i spisestua fjernes (pipa blir).',
    'Kjeller: gulvet graves ned ca. 45 cm til ca. 2,30 m, med drenering og membran. Kjellertrapp under hovedtrappa, dør fra stua.',
    'Bjelke: gang–repos, gang–stue og kontor–loftstue (trappa), gamle gavl i begge etasjer (bad, stue, kontor), kjøkken–spisestue, toalett–trappeåpning.',
  ],
  house: build({
    length: NBC,
    storeys: ['1', '2'],
    removeWalls: ['w1-basement', 'w1-hall-bath', 'w1-bath-lining-south', 'w1-bath-lining-west', 'w1-south', 'w2-south', 'w2-wc-stairs'],
    removeOpenings: ['D-kjeller', 'D4'],
    removeSolids: ['tub-end'],
    editOpenings: {
      ...CORE.editOpenings,
      'V-bad': { from: 8200, width: 1100 },
      D11: { from: 7950, width: 750, beam: true },
    },
    addOpenings: {
      'w1-hall-tv': [beamed(door({ id: 'A-trapp', from: DS.x0, width: DS.x1 - DS.x0, leaf: false }))],
      'w2-office-loft': [beamed(door({ id: 'A-trapp-2', from: DS.x0, width: DS.x1 - DS.x0, leaf: false }))],
      'w1-east': [opening(window_({ id: 'V-repos', from: 7030, width: 600, sill: 900, height: 1155 }))],
      'n1-west': [opening(door({ id: 'D-hage', from: S0 + 900, width: 1000, hinge: 'start', swing: 1 }))],
    },
    addWalls: [
      prop(alongY('1', 'n1-hall-stair', [6670, 6880], [DS.y0, 3060])),
      prop(alongY('1', 'n1-stair-bath', [DS.x1, DS.x1 + 100], [0, 2940], {
        openings: [door({ id: 'D-bad', from: 100, width: 800, hinge: 'start', swing: -1 })],
      })),
      prop(alongX('1', 'n1-bath-stue', [2940, 3060], [DS.x1 + 100, X])),
      alongY('1', 'n1-stair-n', [DS.x0 - 100, DS.x0], [3210, DSY1 + 100]),
      alongY('1', 'n1-stair-s', [DS.x1, DS.x1 + 100], [3210, DSY1 + 100]),
      prop(alongX('1', 'n1-stair-end', [DSY1, DSY1 + 100], [DS.x0 - 100, DS.x1 + 100], {
        openings: [door({ id: 'D-kjeller-ny', from: DS.x0 + 50, width: 800, hinge: 'start', swing: 1 })],
      })),
      // What stays of the old gable: the stue part downstairs, the loftstue part upstairs.
      prop(alongY('1', 'w1-south-stue', [X, X + OUT], [2940, Y + OUT], { openings: [beamed(door({ id: 'A-stue', from: 3500, width: 3300, leaf: false }))] })),
      prop(alongY('2', 'w2-south-loft', [X, X + OUT], [3080, Y + OUT], { openings: [beamed(door({ id: 'D-kontor', from: 3400, width: 830, hinge: 'start', swing: -1 }))] })),
      prop(alongX('1', 'n1-ext-mid', [3060, 3210], [X, NBC])),
      prop(alongX('2', 'n2-ext-mid', [3080, 3180], [X, NBC])),
      gable('1', NBC, [window_({ id: 'V-bad-ny', from: 900, width: 1200, sill: 1100, height: 900 }), window_({ id: 'V-stue-sor', from: 4000, width: 2400, sill: 400, height: 1600 })]),
      gable('2', NBC, [window_({ id: 'V-bad-2', from: 900, width: 1200, sill: 1000, height: 900 }), window_({ id: 'V-kontor-sor', from: 4500, width: 1770, sill: 700, height: 1150 })]),
      prop(alongY('2', 'n2-stair-bath', [DS.x1, DS.x1 + 100], [0, 3080])),
      prop(alongY('2', 'n2-hall-laundry', [5225, 5315], [1730, 3070])),
    ],
    beams: [
      { storey: '1', a: [6775, 0], b: [6775, DS.y0] },
      { storey: '1', a: [X + OUT / 2, 0], b: [X + OUT / 2, 2940] },
      { storey: '2', a: [X + OUT / 2, 0], b: [X + OUT / 2, 3080] },
      { storey: '2', a: [5240, 1745], b: [6665, 1745] },
    ],
    items: [
      fixture('WC', [7980, 0, 8380, 650], 800),
      fixture('Badekar', [S0 + 300, 0, S0 + 2000, 750], 560),
      fixture('Dusj', [NBC - 1000, 2080, NBC, 3080], 40, '#cfd8da'),
      fixture('Servant', [S0 - 600, 2480, S0 + 600, 3080], 850),
      fixture('Vaskemaskin og tørketrommel', [5300, 2300, 5950, 2950], 1700, '#e9e6df'),
    ],
    rooms: [
      keep('gang-1'), keep('kjokken'), keep('spisestue'), { ...keep('tv-stue', 'Stue'), label: [8150, 5700] as Pt },
      room('bad', '1', 'Bad', [S0 + 1000, 1500], 'bath'),
      room('stue-ny', '1', 'Stue (tilbygg)', [S0 + 1500, 5200], 'laminate'),
      keep('gang-2'), keep('gjesterom'), keep('hovedsoverom'), { ...keep('loftstue', 'Loftstue og trappegalleri'), label: [4750, 5400] as Pt },
      { ...keep('toalett', 'Vaskerom og bod', [6000, 2400]), id: 'vaskerom' },
      room('bad-2', '2', 'Bad 2. etg', [S0 + 1000, 1800], 'bath', east()),
      room('kontor-ny', '2', 'Kontor', [S0 + 1500, 5200], 'pine', west()),
    ],
    stairs: STAIRS_D,
    basement: { height: 2300, change: 'gravd ned ca. 45 cm' },
    basementStair: {
      outline: [[DS.x0, DS.y0], [DS.x1, DS.y0], [DS.x1, DSY1], [DS.x0, DSY1]],
      down: [0, -1], steps: 14, outside: false, label: 'Kjellertrapp under, ned fra stua',
    },
  }),
}

export const VARIANTS: Variant[] = [a, b, c, d]
export const variantById = (id?: string) => VARIANTS.find((v) => v.id === id)
export const VARIANT_NOTES = COMMON
