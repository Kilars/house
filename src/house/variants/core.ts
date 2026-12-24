import { alongX, alongY, door, window_, X } from '../asis'
import type { Beam, Item, Pt, Room, Stairs, Wall } from '../types'
import { beamed, DUG, east, fixture, GOING, keep, opening, prop, RISERS, room, type Change, type Spec } from './build'

// The two stairs that need no extension of their own, each with the baths that follow from it.

// ---- The stair in the hall: baths stay where they are, the upstairs bath takes the office ----

// One straight flight, 90 wide, against the bathroom wall. It starts 1.6 m inside the front door and
// rises west through the TV-stue wall, arriving in the loftstue under the dormer, where the ceiling is
// full height. Under its upper end, walled off from the stue, is room for the stair down to the basement.
export const ST = { x0: 5760, x1: 6660, y0: 1590 }
export const STY1 = ST.y0 + 13 * GOING // 4840
export const STAIRS: Stairs = {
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
export const stairCase = (door_: Spec): Wall[] => [
  alongY('1', 'n1-stair-n', [ST.x0 - 100, ST.x0], [3210, STY1 + 100]),
  alongY('1', 'n1-stair-s', [ST.x1, ST.x1 + 100], [3210, STY1 + 100]),
  prop(alongX('1', 'n1-stair-end', [STY1, STY1 + 100], [ST.x0 - 100, ST.x1 + 100], { openings: [door_] })),
]

// The upstairs bath: the wall between the toilet and the office comes out (a beam takes its load), so
// the two become one room. A short new wall closes it off from the stair. Layout from owners' attic
// baths on byggebolig.no: WC and bathtub under the low slope, basin on a high wall, shower in the full-height corner.
const BATH_WALL = 6722.5
export const bathWall = alongY('2', 'n2-bath-stair', [6665, 6780], [1700, 3190])
export const bathBeam: Beam = { storey: '2', a: [BATH_WALL, 0], b: [BATH_WALL, 1700] }
export const BATH_ITEMS: Item[] = [
  fixture('WC', [6000, 0, 6400, 650], 800),
  fixture('Badekar', [6900, 0, 8600, 750], 560),
  fixture('Dusj', [8670, 2080, 9570, 3080], 40, '#cfd8da'),
  fixture('Servant', [7200, 2580, 8400, 3080], 850),
  fixture('Vaskemaskin og tørketrommel', [5300, 1050, 5950, 1700], 1700, '#e9e6df'),
]

export const CORE = {
  removeWalls: ['w1-basement', 'w2-hall-office'],
  removeOpenings: ['D-kjeller', 'D11', 'V-toalett'],
  editOpenings: { D6: { from: 400, width: 2900, leaf: false, beam: true } } as Record<string, Partial<Spec>>,
  openings: {
    'w1-hall-tv': [beamed(door({ id: 'A-trapp', from: ST.x0, width: ST.x1 - ST.x0, leaf: false }))],
    'w2-hall-loft': [beamed(door({ id: 'A-trapp-2', from: ST.x0, width: ST.x1 - ST.x0, leaf: false }))],
  } as Record<string, Spec[]>,
}

export const CORE_CHANGES = [
  'Inngangen blir husets midtpunkt: ny rett trapp starter 1,6 m innenfor ytterdøra og går opp gjennom veggen til stua. 14 opptrinn på ca. 18,7 cm og inntrinn 25 cm (i dag 12 på ca. 22 cm, med vindeltrinn).',
  'Gangen får tilbake gulvet under dagens trapp: ca. 1,9 × 3,1 m fritt foran kjøkkendøra og døra til stua. Plass til en 60 cm dyp garderobe med skyvedører langs veggen.',
  'Oppe kommer trappa ut i loftstua under arken, med full takhøyde. Loftstua blir et lyst trappegalleri med dører til alle rom.',
  'Kjøkkenet blir der det er (rør og avløp blir), men åpnes mot spisestua med 2,9 m åpning. Ovnen i spisestua fjernes (pipa blir, for ovnen i TV-stua), så kjøkkenet kan vokse inn der.',
  'Badet i 1. etasje blir der det er og pusses opp.',
  'Bad oppe: veggen mellom toalettet og kontoret tas ut (bjelke i taket), så det blir ett stort bad på ca. 12 m², med inngang fra gangen der toalettdøra er i dag. Kontoret ligger rett over badet i 1. etasje, så rørene går rett ned.',
  'Innredning som i loftsbad andre har bygget: WC og badekar under det lave skråtaket, der man sitter eller ligger; servant på den høye veggen mot loftstua; dusj i hjørnet med full takhøyde; vaskemaskin og tørketrommel i den gamle toalettdelen.',
]

export const kitchen = [
  { ...keep('gang-1'), label: [4790, 1500] as Pt }, keep('bad'), keep('kjokken'), keep('spisestue'),
  { ...keep('tv-stue', 'Stue'), label: [8150, 6000] as Pt },
]
/** The hall when the stair has left it, and the small rooms upstairs next to it. Labels keep clear of the doors. */
export const HALL: Room = { ...keep('gang-1'), label: [5100, 1700] }
export const HALL_2: Room = { ...keep('gang-2'), label: [4520, 2400] }
export const LAUNDRY: Room = { ...keep('toalett', 'Vaskerom og bod', [6000, 2400]), id: 'vaskerom', label: [5720, 850] }
export const bath2 = [{ ...keep('kontor', 'Bad 2. etg', [8200, 1800]), floor: 'bath' as const, label: [7750, 1650] as Pt }]


/** The stair in the hall as a whole: the base of the proposals that keep the baths where they are. */
export const HALL_STAIR: Change = {
  length: X, storeys: [],
  removeWalls: CORE.removeWalls,
  removeOpenings: CORE.removeOpenings,
  editOpenings: CORE.editOpenings,
  addOpenings: CORE.openings,
  addWalls: [bathWall, ...stairCase(door({ id: 'D-kjeller-ny', from: ST.x0 + 50, width: 800, hinge: 'start', swing: 1 }))],
  rooms: [
    ...kitchen, keep('gang-2'), keep('gjesterom'), keep('hovedsoverom'),
    { ...keep('loftstue', 'Loftstue og trappegalleri'), label: [5900, 6050] as Pt }, ...bath2,
  ],
  stairs: STAIRS,
  beams: [bathBeam],
  items: BATH_ITEMS,
  basement: DUG,
  basementStair: {
    outline: [[ST.x0, ST.y0], [ST.x1, ST.y0], [ST.x1, STY1], [ST.x0, STY1]],
    down: [0, -1], steps: 14, outside: false, label: 'Kjellertrapp under, ned fra stua',
  },
}

/** The same stair, but the office stays: only the toilet is free, and the bath has to go somewhere else upstairs. */
export const HALL_STAIR_OFFICE: Change = {
  ...HALL_STAIR,
  removeWalls: ['w1-basement'],
  removeOpenings: ['D-kjeller', 'V-toalett'],
  addWalls: HALL_STAIR.addWalls!.filter((w) => w !== bathWall),
  rooms: HALL_STAIR.rooms.map((r) => (r.id === 'kontor' ? keep('kontor') : r)),
  beams: [],
  items: [],
}

// ---- The straight stair in the bath, without an extension there: two smaller baths, one over the other ----
// As Bad D, but the old gable stays. The stair takes the part of the bath next to the hall; the part with the pipes and
// the window stays a bath of about 5 m², with the upstairs bath right over it. The old toilet becomes the laundry.

export const DS = { x0: 6880, x1: 7780, y0: 1200 } // stair, 90 wide; the 1.2 m before it is a landing
export const DSY1 = DS.y0 + 13 * GOING // 4450
export const STAIRS_D: Stairs = {
  risers: RISERS,
  treads: Array.from({ length: 13 }, (): [number, number] => [GOING, GOING]),
  inner: [[DS.x0, DS.y0], [DS.x0, (DS.y0 + DSY1) / 2], [DS.x0, DSY1]],
  outer: [[DS.x1, DS.y0], [DS.x1, (DS.y0 + DSY1) / 2], [DS.x1, DSY1]],
  // Open from the entrance wall: the landing gets the height under the roof and a roof window.
  hatch: [[6780, 0], [DS.x1, 0], [DS.x1, DSY1], [DS.x0, DSY1], [DS.x0, 3080], [6780, 3080]],
  rail: [[[DS.x0, 3190], [DS.x0, DSY1]], [[DS.x1, 3190], [DS.x1, DSY1]]],
}

export const BATH_STAIR: Change = {
  length: X, storeys: [],
  removeWalls: ['w1-basement', 'w1-hall-bath', 'w1-bath-lining-west', 'w2-wc-stairs'],
  removeOpenings: ['D-kjeller', 'D4'],
  removeSolids: ['tub-end'],
  editOpenings: {
    ...CORE.editOpenings,
    'V-bad': { from: 8200, width: 1100 },
    D11: { from: 7950, width: 800, beam: true },
  },
  addOpenings: {
    'w1-hall-tv': [beamed(door({ id: 'A-trapp', from: DS.x0, width: DS.x1 - DS.x0, leaf: false }))],
    'w2-office-loft': [beamed(door({ id: 'A-trapp-2', from: DS.x0, width: DS.x1 - DS.x0, leaf: false }))],
    'w1-east': [opening(window_({ id: 'V-repos', from: 7030, width: 600, sill: 900, height: 1155 }))],
  },
  addWalls: [
    prop(alongY('1', 'n1-hall-stair', [6670, 6880], [DS.y0, 3060])),
    prop(alongY('1', 'n1-stair-bath', [DS.x1, DS.x1 + 100], [0, 2940], {
      openings: [door({ id: 'D-bad', from: 100, width: 800, hinge: 'start', swing: -1 })],
    })),
    prop(alongX('1', 'n1-bath-stue', [2940, 3060], [DS.x1, X])),
    alongY('1', 'n1-stair-n', [DS.x0 - 100, DS.x0], [3210, DSY1 + 100]),
    alongY('1', 'n1-stair-s', [DS.x1, DS.x1 + 100], [3210, DSY1 + 100]),
    prop(alongX('1', 'n1-stair-end', [DSY1, DSY1 + 100], [DS.x0 - 100, DS.x1 + 100], {
      openings: [door({ id: 'D-kjeller-ny', from: DS.x0 + 50, width: 800, hinge: 'start', swing: 1 })],
    })),
    prop(alongY('2', 'n2-stair-bath', [DS.x1, DS.x1 + 100], [0, 3080])),
    prop(alongY('2', 'n2-hall-laundry', [5225, 5315], [1730, 3070])),
  ],
  beams: [
    { storey: '1', a: [6775, 0], b: [6775, DS.y0] },
    { storey: '2', a: [5240, 1745], b: [6665, 1745] },
  ],
  items: [
    fixture('Dusj', [8570, 2080, X, 3080], 40, '#cfd8da'),
    fixture('WC', [8700, 0, 9100, 650], 800),
    fixture('Vaskemaskin og tørketrommel', [5320, 2300, 5970, 2950], 1700, '#e9e6df'),
  ],
  rooms: [
    HALL, keep('kjokken'), keep('spisestue'), { ...keep('tv-stue', 'Stue'), label: [5400, 5900] as Pt },
    { ...room('bad', '1', 'Bad', [8700, 1500], 'bath'), label: [8700, 1900] as Pt },
    HALL_2, LAUNDRY, keep('gjesterom'), keep('hovedsoverom'), { ...keep('loftstue', 'Loftstue og trappegalleri'), label: [5900, 6050] as Pt },
    room('bad-2', '2', 'Bad 2. etg', [8700, 1800], 'bath', east()),
  ],
  stairs: STAIRS_D,
  basement: DUG,
  basementStair: {
    outline: [[DS.x0, DS.y0], [DS.x1, DS.y0], [DS.x1, DSY1], [DS.x0, DSY1]],
    down: [0, -1], steps: 14, outside: false, label: 'Kjellertrapp under, ned fra stua',
  },
}

// ---- Texts the proposals share ----

export const T = {
  hall: 'Trapp: rett løp fra gangen, 1,6 m innenfor ytterdøra, opp gjennom veggen til stua og fram i loftstua. 14 opptrinn på ca. 18,7 cm, inntrinn 25 cm. Badene blir på rørene de har.',
  bath: 'Trapp: rett løp i dagens bad, inntil gangen, med en 1,2 m repos ved gangen. 14 opptrinn på ca. 18,7 cm, inntrinn 25 cm. Gangen får hele gulvet tilbake.',
  bigBath: 'Bad oppe: toalettet og kontoret slås sammen til ca. 12 m², rett over badet nede.',
  smallBaths: 'Bad: to små, ca. 5 m² hver, rett over hverandre på dagens rør (badet nede er 7,5 m² i dag). Toalettet oppe blir vaskerom og bod.',
  kitchen: 'Kjøkkenet blir på rørene sine og åpnes 2,9 m mot spisestua. Ovnen i spisestua fjernes, pipa blir.',
  cellar: 'Kjeller: graves ned ca. 45 cm til ca. 2,30 m, med drenering og membran. Kjellertrapp under hovedtrappa, dør fra stua.',
}
