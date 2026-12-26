import { alongX, alongY, door, OUT, window_, X, Y } from '../asis'
import type { Pt, Stairs, StoreyId } from '../types'
import {
  area, beamed, build, east, F, fixture, gable, GOING, keep, m1, opening, prop, REACH, RISERS, room, S0, toward, west, type Change, type Spec, type Variant,
} from './build'
import { bath2, bathBeam, bathWall, BATH_ITEMS, CORE, CORE_CHANGES, DS, DSY1, HALL, kitchen, LAUNDRY, ST, stairCase, STAIRS, STAIRS_D, STY1 } from './core'

// Tilbygg bad: plain two-storey extensions on the bath gable, same roof and pitch as the house, all 5 m out.
// The big tree stands right beside them and goes (owner, 2026-12-26).

const EXT = REACH - OUT // inside length
const TREE = 'Det store treet ved hjørnet må bort: tilbygget går forbi stammen med ca. 2 m, og gravingen ville tatt røttene.'

// ---- A: two-storey extension, basement dug out, stair down from inside ----

const NA = S0 + EXT
const PASS = { x: S0 + 1150, y: 4250 } // the passage upstairs, from the loftstue to the bedroom behind the bath

/** The living room in the extension towards the garden: a door and a window. */
const GARDEN_SIDE: Spec[] = [
  opening(door({ id: 'D-hage', from: S0 + 700, width: 1000, hinge: 'start', swing: 1 })),
  opening(window_({ id: 'V-stue-hage', from: S0 + 2300, width: 1770, sill: 780, height: 1155 })),
]

const a: Variant = {
  id: 'a',
  name: 'Bad A',
  title: 'Tilbygg i to etasjer',
  summary: 'Ny rett trapp fra gangen. Kjøkken og bad blir der de er. Tilbygg i to etasjer: større stue, et rom nede som kan bli soverom, og to nye soverom oppe. Kjellertrapp innenfra.',
  changes: [
    `Tilbygg ${m1(REACH)} m på badegavlen, som vender mot ${toward(F.bathGable)}, i to etasjer, ca. ${area(REACH)} m² per etasje. Bare tørre rom i tilbygget.`,
    ...CORE_CHANGES,
    '1. etasje i tilbygget: stua utvides (3,3 m åpning i gamle gavl) med dør til hagen, og et rom på ca. 15 m² bak badet, stort nok til soverom på bakkeplan.',
    '2. etasje i tilbygget: to nye soverom, hvert med egen dør, så ingen går gjennom et rom for å nå et annet. Loftstua er stor nok som den er. Det gamle kontorvinduet blir innvendig, så badet oppe får takvindu.',
    'Kjeller: gulvet graves ned ca. 45 cm til ca. 2,30 m, med ny drenering og membran. Ny kjellertrapp innenfra, under hovedtrappa, med dør fra stua (i dag en 69 cm dør under trappa).',
    'Bjelke: kjøkken–spisestue, gang–stue og gang–loftstue (trappa), toalett–kontor (veggen tas ut, bad oppe), gamle gavl (stue, de to nye soverommene).',
    TREE,
  ],
  house: build({
    length: NA,
    storeys: ['1', '2'],
    removePlants: ['tre'],
    removeWalls: CORE.removeWalls,
    removeOpenings: [...CORE.removeOpenings, 'V-kontor', 'V-loftstue'],
    editOpenings: CORE.editOpenings,
    addOpenings: {
      ...CORE.openings,
      'w1-south': [beamed(door({ id: 'A-stue', from: 3500, width: 3300, leaf: false }))],
      'n1-east': [opening(window_({ id: 'V-kontor-ost', from: S0 + 900, width: 1200, sill: 900, height: 1155 }))],
      'n1-west': GARDEN_SIDE,
      'w2-south': [
        beamed(door({ id: 'A-gang-ny', from: 3250, width: 900, leaf: false })),
        beamed(door({ id: 'D-soverom-hage', from: 4700, width: 830, hinge: 'start', swing: -1 })),
      ],
    },
    addWalls: [
      bathWall,
      ...stairCase(door({ id: 'D-kjeller-ny', from: ST.x0 + 50, width: 800, hinge: 'start', swing: 1 })),
      gable('1', NA, [window_({ id: 'V-kontor-sor', from: 900, width: 1200, sill: 900, height: 1155 }), window_({ id: 'V-stue-sor', from: 4000, width: 2400, sill: 400, height: 1600 })]),
      gable('2', NA, [window_({ id: 'V-soverom-sor', from: 900, width: 1770, sill: 780, height: 1150 }), window_({ id: 'V-soverom-hage', from: 4500, width: 1770, sill: 700, height: 1150 })]),
      prop(alongX('1', 'n1-ext-mid', [3060, 3210], [S0, NA], { openings: [door({ id: 'D-kontor', from: S0 + 1700, width: 830, hinge: 'end', swing: -1 })] })),
      prop(alongX('2', 'n2-ext-mid', [3060, 3160], [S0, NA], { openings: [door({ id: 'D-soverom-ny', from: S0 + 150, width: 830, hinge: 'start', swing: -1 })] })),
      prop(alongX('2', 'n2-pass-g', [PASS.y, PASS.y + 100], [S0, PASS.x + 100])),
      prop(alongY('2', 'n2-pass-b', [PASS.x, PASS.x + 100], [3160, PASS.y])),
    ],
    rooms: [
      ...kitchen,
      room('stue-ny', '1', 'Stue (tilbygg)', [S0 + 2400, 5200], 'laminate'),
      room('kontor-1', '1', 'Soverom / kontor', [S0 + 2400, 1500], 'laminate'),
      keep('gang-2'), keep('gjesterom'), keep('hovedsoverom'), { ...keep('loftstue', 'Loftstue og trappegalleri'), label: [4750, 5400] as Pt }, ...bath2,
      room('soverom-ny', '2', 'Soverom', [S0 + 2400, 1800], 'pine', east()),
      room('gang-ny', '2', 'Gang', [S0 + 575, 3700], 'tile'),
      room('soverom-hage', '2', 'Soverom mot hagen', [S0 + 2600, 5500], 'pine', west()),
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

export const NBC = S0 + EXT
const BATH = S0 + 2400 // the baths end here; behind them, by the gable, is a small room on each storey
export const SW = 1000 // stair width, enough for winders (TEK17: 0.8 m + 0.1 m)
export const F1 = { x0: 7070, x1: 8570 } // first flight, along the entrance wall: 6 treads of 250
// The opening over the stairs starts at the second tread: under the floor before that there is over 2 m.
const HATCH_X = F1.x0 + GOING

const bcChanges = (shape: string, upstairsHall: string, width = '1,0 m'): string[] => [
  `Trappa flyttes inn i dagens bad, med start der baddøra er i dag, rett ved gangen. ${shape} 14 opptrinn på ca. 18,7 cm, inntrinn 25 cm, ${width} bred (i dag 12 på ca. 22 cm).`,
  'Gangen får hele gulvet tilbake: dagens trapp og kjellerdøra under den forsvinner. Plass til garderobe; døra til stua blir som i dag.',
  'Vinduet i dagens bad blir trappevindu: trappa får dagslys der den starter.',
  `Tilbygg ${m1(REACH)} m på badegavlen i to etasjer, med samme tak og takvinkel som huset, ca. ${area(REACH)} m² per etasje.`,
  'Nede i tilbygget: bad på ca. 7 m² mot inngangssida, og et gjesterom/kontor på ca. 7 m² bak det. Stua utvides mot hagesida (3,3 m åpning i gamle gavl) med ca. 19 m² og dør til hagen.',
  `Oppe i tilbygget: bad på ca. 7 m² rett over badet nede (ny stamme, takvindu), og nytt hovedsoverom på ca. 19 m² med egen garderobe med vindu. Dagens hovedsoverom blir kontor med kveldssol. ${upstairsHall}`,
  'Toalettet oppe blir vaskerom og bod, på de rørene det har i dag.',
  'Kjøkkenet blir der det er, men åpnes mot spisestua med 2,9 m åpning. Ovnen i spisestua fjernes (pipa blir, for ovnen i stua).',
  'Kjeller: gulvet graves ned ca. 45 cm til ca. 2,30 m, med drenering og membran.',
  TREE,
]

/** What B and C share: the extension, its rooms, the kitchen, the laundry upstairs. */
const bcCommon = {
  length: NBC,
  storeys: ['1', '2'] as StoreyId[],
  removePlants: ['tre'],
  removeOpenings: ['D-kjeller', 'D4', 'V-kontor', 'V-loftstue'],
  removeSolids: ['tub-end'],
  editOpenings: CORE.editOpenings,
  extWalls: [
    gable('1', NBC, [window_({ id: 'V-gjest-sor', from: 900, width: 1200, sill: 900, height: 1155 }), window_({ id: 'V-stue-sor', from: 4000, width: 2400, sill: 400, height: 1600 })]),
    gable('2', NBC, [window_({ id: 'V-garderobe', from: 1500, width: 900, sill: 900, height: 1000 }), window_({ id: 'V-soverom-sor', from: 4300, width: 2070, sill: 700, height: 1150 })]),
    prop(alongX('1', 'n1-ext-mid', [3060, 3210], [S0, NBC], { openings: [door({ id: 'D-gjest', from: BATH + 300, width: 830, hinge: 'start', swing: -1 })] })),
    prop(alongX('2', 'n2-ext-mid', [3060, 3160], [S0, NBC], { openings: [door({ id: 'D-garderobe', from: BATH + 300, width: 830, hinge: 'start', swing: -1 })] })),
    prop(alongY('1', 'n1-ext-bath', [BATH, BATH + 100], [0, 3060])),
    prop(alongY('2', 'n2-ext-bath', [BATH, BATH + 100], [0, 3060])),
  ],
  extOpenings: {
    'w1-south': [
      beamed(door({ id: 'D-bad', from: 2150, width: 800, hinge: 'end', swing: -1 })),
      beamed(door({ id: 'A-stue', from: 3500, width: 3300, leaf: false })),
    ],
    'w2-south': [
      beamed(door({ id: 'D-bad-2', from: 2150, width: 800, hinge: 'end', swing: -1 })),
      beamed(door({ id: 'D-soverom-ny', from: 3400, width: 830, hinge: 'start', swing: -1 })),
    ],
    'n1-west': GARDEN_SIDE,
    'n1-east': [opening(window_({ id: 'V-bad-ny', from: S0 + 800, width: 900, sill: 1100, height: 900 }))],
  } as Record<string, Spec[]>,
  items: [
    fixture('WC', [S0 + 150, 0, S0 + 550, 650], 800),
    fixture('Dusj', [BATH - 1000, 2060, BATH, 3060], 40, '#cfd8da'),
    fixture('Servant', [BATH - 500, 850, BATH, 1950], 850),
    fixture('Vaskemaskin og tørketrommel', [5300, 0, 6600, 650], 1700, '#e9e6df'),
  ],
  rooms1: [
    HALL, keep('kjokken'), keep('spisestue'), { ...keep('tv-stue', 'Stue'), label: [7700, 5500] as Pt },
    room('bad', '1', 'Bad', [S0 + 1200, 1500], 'bath'),
    room('gjest-1', '1', 'Gjesterom / kontor', [BATH + 1250, 1500], 'laminate'),
    room('stue-ny', '1', 'Stue (tilbygg)', [S0 + 2400, 5200], 'laminate'),
  ],
  rooms2: [
    keep('gjesterom'), keep('hovedsoverom', 'Kontor'), keep('loftstue'),
    room('bad-2', '2', 'Bad 2. etg', [S0 + 1200, 1800], 'bath', east()),
    room('garderobe-ny', '2', 'Garderobe', [BATH + 1250, 1800], 'pine', east()),
    room('soverom-ny', '2', 'Hovedsoverom', [S0 + 2400, 5200], 'pine', west()),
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

/** Stair in the bath, one turn, with the extension on the bath gable. Also the base of Vinkel A. */
export const L_STAIR: Change = {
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
    LAUNDRY,
    { ...keep('kontor', 'Trapperom', [7500, 2400]), id: 'trapperom', floor: 'tile' as const },
  ],
  stairs: STAIRS_L,
  basementStair: {
    outline: [[F1.x0, 0], [X, 0], [X, 2 * SW], [F1.x1, 2 * SW], [F1.x1, SW], [F1.x0, SW]],
    down: [0, -1], steps: 14, outside: false, label: 'Kjellertrapp under, dør fra bakgangen', labelAt: [8300, 2650],
  },
}

const b: Variant = {
  id: 'b',
  name: 'Bad B',
  title: 'Trapp i badet (L), tilbygg i to etasjer',
  summary: 'Trappa flyttes inn i dagens bad og svinger én gang. Gangen blir fri. Tilbygg i to etasjer på badegavlen med bad over bad, større stue, gjesterom nede og nytt hovedsoverom med garderobe oppe. Toalettet oppe blir vaskerom og bod.',
  changes: [
    ...bcChanges(
      'Den går langs inngangsveggen, svinger med tre vindeltrinn ved gavlen og går de siste trinnene mot mønet, så den kommer opp med full takhøyde.',
      'Trappa kommer opp på en repos ved gamle gavl: derfra går en dør til badet, en til loftstua, og hovedsoverommet ligger rett ved.',
    ),
    'Nede går en kort bakgang fra gangen langs trappa til badet. Kjellertrappa ligger under hovedtrappa, med dør fra bakgangen.',
    'Over det lave skråtaket oppe tar trappa bare plass som i dag er for lav til å stå i, så rommet ved siden av blir et lyst trapperom. Takvindu over trappa.',
    'Vurdert: U-trapp (se Bad C). L-trappa tar mindre av 2. etasje og kommer opp nær badet og hovedsoverommet.',
    'Bjelke: gang–trapp og gang–bakgang, kjøkken–spisestue, gamle gavl (bad, stue, bad oppe, hovedsoverom), toalett–trappeåpning (veggen tas ut).',
  ],
  house: build(L_STAIR),
}

// C: two turns. Eight treads east along the entrance wall, a landing by the gable, four treads back west.
// It arrives in the middle of the house, where today's stair arrives; the upper hall reaches every room.
// The first flight is the longer one, starting in the opening from the hall: that leaves the second one so short that
// there is a full landing between its top and the laundry wall.
const U = { x0: 6670, turn: 8670, top: 7670, y1: SW, y2: SW + 900 }
const STAIRS_U: Stairs = {
  risers: RISERS,
  treads: [
    ...Array.from({ length: 8 }, (): [number, number] => [GOING, GOING]),
    [0, 2 * (X - U.turn) + U.y2],
    ...Array.from({ length: 4 }, (): [number, number] => [GOING, GOING]),
  ],
  inner: [[U.x0, U.y1], [U.turn, U.y1], [U.top, U.y1]],
  outer: [[U.x0, 0], [X, 0], [X, U.y2], [U.top, U.y2]],
  hatch: [[U.x0 + GOING, 0], [X, 0], [X, U.y2], [U.top, U.y2], [U.top, U.y1], [U.x0 + GOING, U.y1]],
  rail: [[[U.x0 + GOING, U.y1], [U.turn, U.y1]], [[U.top, U.y2], [X, U.y2]]],
  cut: (U.top + U.turn) / 2,
}

/** Stair in the bath, two turns, with the extension on the bath gable. */
const U_STAIR: Change = {
  ...bcCommon,
  removeWalls: ['w1-basement', 'w1-bath-lining-south', 'w2-hall-office'],
  // The upper hall wall stays only beside the laundry (the old toilet); past it, a beam.
  addOpenings: {
    ...bcCommon.extOpenings,
    'w1-hall-bath': [
      beamed(door({ id: 'A-trapp', from: 160, width: SW - 160, leaf: false })),
      beamed(door({ id: 'D-kjeller-ny', from: U.y1 + 50, width: 800, hinge: 'start', swing: 1 })),
      beamed(door({ id: 'D-badegang', from: U.y2 + 200, width: 800, hinge: 'start', swing: 1 })),
    ],
  },
  addWalls: [
    ...bcCommon.extWalls,
    prop(alongX('1', 'n1-stair-back', [U.y2, U.y2 + 100], [6880, X])),
    alongY('2', 'w2-laundry-office', [6665, 6780], [0, 1790]),
  ],
  beams: [{ storey: '2', a: [6722.5, 1790], b: [6722.5, 3190] }],
  rooms: [
    ...bcCommon.rooms1,
    room('badegang', '1', 'Gang til bad', [7800, 2500], 'laminate'),
    ...bcCommon.rooms2,
    { ...keep('gang-2', 'Gang 2. etg'), seed: [6000, 2600] as Pt, label: [7800, 2480] as Pt },
    { ...keep('toalett', 'Vaskerom og bod'), id: 'vaskerom' },
  ],
  stairs: STAIRS_U,
  basementStair: {
    outline: [[6880, 0], [X, 0], [X, U.y2], [6880, U.y2]],
    down: [1, 0], steps: 14, outside: false, label: 'Kjellertrapp under, dør fra gangen', labelAt: [8300, 1500],
  },
}

const c: Variant = {
  id: 'c',
  name: 'Bad C',
  title: 'Trapp i badet (U), tilbygg i to etasjer',
  summary: 'Som Bad B, men trappa svinger to ganger og kommer opp midt i huset, der den gjør i dag. Kjellertrappa får dør rett fra gangen.',
  changes: [
    ...bcChanges(
      'Den går langs inngangsveggen, har en repos ved gavlen (med vindu) og går tilbake mot gangen, så den kommer opp midt i huset, der dagens trapp kommer opp.',
      'Oppe blir gangen større og når alle rom: gjesterom, loftstua, vaskerommet, og langs trappa fram til badet. Trappa ender 0,9 m fra vaskeromsveggen, så det er en ordentlig avsats øverst.',
      '0,9–1,0 m',
    ),
    'Kjellertrappa ligger under hovedtrappa, med dør rett fra gangen, og det blir en kort gang fra gangen til badet.',
    'Avveiing mot Bad B: U-trappa kommer opp der det er naturlig å fordele seg, men tar mer av 2. etasje (det meste av dagens kontor blir trapp og gang).',
    'Bjelke: gang–trapp, gang–kjeller og gang–badegang, kjøkken–spisestue, gamle gavl (bad, stue, bad oppe, hovedsoverom), gang–kontor oppe (veggen tas ut).',
  ],
  house: build(U_STAIR),
}

// ---- D: the owner's first version of the idea, with a plain two-storey extension ----
// A straight stair in the west part of today's bath, after a landing at floor level open to the hall, running towards
// the ridge and arriving in the loftstue (as the first B). The bath keeps its east half and its pipes and runs on into
// the extension, to about 15 m², with the bath upstairs stacked over it. The main bedroom is upstairs in the extension, the office in today's main bedroom.
const BATH_D = S0 + 2900 // the bath through the old gable ends here

const d: Variant = {
  id: 'd',
  name: 'Bad D',
  title: 'Rett trapp i badet, tilbygg i to etasjer',
  summary: 'Rett trapp i dagens bad, med repos rett innenfor ytterdøra. Badet vokser inn i et vanlig tilbygg i to etasjer, til ca. 15 m², med bad over bad. Nytt hovedsoverom i tilbygget, vaskerom og bod der toalettet er.',
  changes: [
    'Trappa står i den vestre delen av dagens bad, inntil gangen: rett løp mot mønet, 14 opptrinn på ca. 18,7 cm, inntrinn 25 cm, 90 cm bred. Foran første trinn er en 1,2 m repos i gulvhøyde, åpen mot gangen (veggen tas ut der, bjelke).',
    'Over reposen er det åpent opp under taket, med takvindu, og badevinduet flyttes øst for trappa: dagslys ned i trappa og gangen.',
    'Gangen får hele gulvet tilbake. Døra til stua blir som i dag.',
    'Trappa kommer opp midt i loftstua, med full takhøyde. Toppen av trappa står ca. 1,3 m inn i stua, med kjellerdøra i enden.',
    `Tilbygg ${m1(REACH)} m på badegavlen i to etasjer, med samme tak og takvinkel som huset, ca. ${area(REACH)} m² per etasje.`,
    'Badet beholder rørene i den østre halvdelen og fortsetter gjennom gamle gavl (bjelke) inn i tilbygget, til ca. 15 m². Døra er fra reposen, to meter fra ytterdøra.',
    'Oppe ligger badet rett over badet nede, også ca. 15 m², med takvindu. Mot hagen kommer nytt hovedsoverom på ca. 19 m² med dør fra loftstua og egen garderobe. Dagens hovedsoverom blir kontor med kveldssol.',
    'Nede i tilbygget mot hagen: stua utvides med ca. 19 m² (3,3 m åpning i gamle gavl) og dør til hagen. Bak badet blir det en bod på ca. 5 m², med vindu.',
    TREE,
    'Toalettet oppe blir vaskerom og bod, på de rørene det har i dag.',
    'Kjøkkenet blir der det er, men åpnes mot spisestua med 2,9 m åpning. Ovnen i spisestua fjernes (pipa blir).',
    'Kjeller: gulvet graves ned ca. 45 cm til ca. 2,30 m, med drenering og membran. Kjellertrapp under hovedtrappa, dør fra stua.',
    'Bjelke: gang–repos, gang–stue og kontor–loftstue (trappa), gamle gavl i begge etasjer (bad, stue, hovedsoverom), kjøkken–spisestue, toalett–trappeåpning.',
  ],
  house: build({
    length: NBC,
    storeys: ['1', '2'],
    removePlants: ['tre'],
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
      'n1-west': GARDEN_SIDE,
      'n1-east': [opening(window_({ id: 'V-bad-ny', from: S0 + 700, width: 1200, sill: 1100, height: 900 }))],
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
      prop(alongY('2', 'w2-south-loft', [X, X + OUT], [3080, Y + OUT], { openings: [beamed(door({ id: 'D-soverom-ny', from: 3400, width: 830, hinge: 'start', swing: -1 }))] })),
      prop(alongX('1', 'n1-ext-mid', [3060, 3210], [X, NBC], { openings: [door({ id: 'D-bod', from: BATH_D + 400, width: 830, hinge: 'start', swing: 1 })] })),
      prop(alongX('2', 'n2-ext-mid', [3080, 3180], [X, NBC], { openings: [door({ id: 'D-garderobe', from: BATH_D + 400, width: 830, hinge: 'start', swing: 1 })] })),
      prop(alongY('1', 'n1-ext-bath', [BATH_D, BATH_D + 100], [0, 3060])),
      prop(alongY('2', 'n2-ext-bath', [BATH_D, BATH_D + 100], [0, 3080])),
      gable('1', NBC, [window_({ id: 'V-bod', from: 1100, width: 900, sill: 1100, height: 900 }), window_({ id: 'V-stue-sor', from: 4000, width: 2400, sill: 400, height: 1600 })]),
      gable('2', NBC, [window_({ id: 'V-garderobe', from: 1500, width: 900, sill: 900, height: 1000 }), window_({ id: 'V-soverom-sor', from: 4300, width: 2070, sill: 700, height: 1150 })]),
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
      fixture('Dusj', [BATH_D - 1000, 2080, BATH_D, 3080], 40, '#cfd8da'),
      fixture('Servant', [S0 - 600, 2480, S0 + 600, 3080], 850),
      fixture('Vaskemaskin og tørketrommel', [5300, 2300, 5950, 2950], 1700, '#e9e6df'),
    ],
    rooms: [
      HALL, keep('kjokken'), keep('spisestue'), { ...keep('tv-stue', 'Stue'), label: [8150, 5700] as Pt },
      room('bad', '1', 'Bad', [S0 + 1000, 1500], 'bath'),
      room('bod', '1', 'Bod', [BATH_D + 1000, 1500], 'laminate'),
      room('stue-ny', '1', 'Stue (tilbygg)', [S0 + 2400, 5200], 'laminate'),
      keep('gang-2'), keep('gjesterom'), keep('hovedsoverom', 'Kontor'), { ...keep('loftstue', 'Loftstue og trappegalleri'), label: [4750, 5400] as Pt },
      LAUNDRY,
      room('bad-2', '2', 'Bad 2. etg', [S0 + 1000, 1800], 'bath', east()),
      room('garderobe-ny', '2', 'Garderobe', [BATH_D + 1000, 1800], 'pine', east()),
      room('soverom-ny', '2', 'Hovedsoverom', [S0 + 2400, 5200], 'pine', west()),
    ],
    stairs: STAIRS_D,
    basement: { height: 2300, change: 'gravd ned ca. 45 cm' },
    basementStair: {
      outline: [[DS.x0, DS.y0], [DS.x1, DS.y0], [DS.x1, DSY1], [DS.x0, DSY1]],
      down: [0, -1], steps: 14, outside: false, label: 'Kjellertrapp under, ned fra stua',
    },
  }),
}

export const BAD: Variant[] = [a, b, c, d]
