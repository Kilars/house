import { alongX, alongY, door, OUT, window_, X } from '../asis'
import type { Platform, Pt, Stairs } from '../types'
import { beamed, build, DUG, east, extend, fixture, flight, gabled, GOING, keep, prop, RISERS, room, wing, type Variant } from './build'
import { CORE, HALL, HALL_STAIR_OFFICE, T } from './core'

// Tilbygg inngang: a bay in two storeys over the front door, in place of the porch. Everything on the garden side stays.

/** A landing with three steps down to the gravel, and a small roof over the door. */
const stoop = (x0: number, x1: number, face: number): Platform[] => [
  { min: [x0, face - 1500], max: [x1, face], top: -120, kind: 'step' },
  ...flight([x0, face - 1500], x1 - x0, [0, -1], -120, -800, 4, 300),
  { min: [x0 - 100, face - 1500], max: [x1 + 100, face], top: 2560, thick: 120, kind: 'canopy' },
]
/** The entrance wall upstairs, cut up: today's wall outside the bay, open or inner wall behind it. */
const upperEntrance = (x0: number, x1: number) => [
  alongX('2', 'w2-east-n', [-OUT, 0], [0, x0], { outside: -1 }),
  alongX('2', 'w2-east-s', [-OUT, 0], [x1, X], { outside: -1 }),
]

// ---- A: the stair in the bay ----
// U-shaped: up from the hall towards the entrance side, a landing at the front with a tall window, and back into the upper hall.

const TA = { x0: 2500, x1: 6860, face: -2750 } // outer faces
const FL = { x0: 4830, mid: 5745, x1: 6660, y0: -50, y1: -2550 }
const LEG = 6 * GOING
const STAIRS_T: Stairs = {
  risers: RISERS,
  treads: [
    ...Array.from({ length: 6 }, (): [number, number] => [GOING, GOING]),
    [0, 2 * (FL.y0 - FL.y1) + FL.x1 - FL.x0 - 2 * LEG],
    ...Array.from({ length: 6 }, (): [number, number] => [GOING, GOING]),
  ],
  outer: [[FL.x0, FL.y0], [FL.x0, FL.y1], [FL.x1, FL.y1], [FL.x1, FL.y0]],
  inner: [[FL.mid, FL.y0], [FL.mid, FL.y0 - LEG], [FL.mid, FL.y0]],
  hatch: [[FL.x0, FL.y1], [FL.x1, FL.y1], [FL.x1, FL.y0], [FL.x0, FL.y0]],
  rail: [[[FL.x0, FL.y0], [FL.mid, FL.y0], [FL.mid, FL.y0 - LEG]]],
  cut: (FL.x0 + FL.mid) / 2,
}
const bayA = wing('inngang', 'entrance', [TA.x0, TA.face], [TA.x1, -OUT], gabled('y'), {
  '1': {
    e: [door({ id: 'D-ytter', from: 3000, width: 1000, hinge: 'start', swing: 1 }), window_({ id: 'V-vindfang', from: 4150, width: 450, sill: 900, height: 1100 })],
    k: [window_({ id: 'V-vindfang-kveld', from: -1900, width: 700, sill: 1100, height: 900 })],
  },
  '2': {
    e: [
      window_({ id: 'V-kontor-front', from: 2950, width: 1400, sill: 800, height: 1150 }),
      window_({ id: 'V-trapp', from: 5000, width: 1500, sill: 150, height: 1800 }),
    ],
    k: [window_({ id: 'V-kontor-kveld', from: -1950, width: 1000, sill: 900, height: 1050 })],
  },
})
const a: Variant = {
  id: 'inngang-a',
  name: 'Inngang A',
  title: 'Trappa i et tilbygg over inngangen',
  summary: 'Bislaget byttes ut med et tilbygg i to etasjer med vindfang, trapp og et lite kontor. Ingen rom mister gulv til trappa, og hagesida er urørt.',
  changes: [
    'Tilbygg på 4,4 × 2,6 m der bislaget står. Nede: vindfang med plass til yttertøy, ca. 5 m². Oppe: lite kontor, ca. 5 m², med kveldslys.',
    'Trapp: U-form med repos og høyt vindu, starter i gangen rett ved ytterdøra og kommer opp i gangen oppe. 14 opptrinn på ca. 18,7 cm, inntrinn 25 cm, 91 cm bred.',
    'Dette er det eneste forslaget der både stua, badet nede og loftstua beholder alt gulvet, og gangen får sitt tilbake.',
    'Oppe: kontoret (over badet nede) blir bad, ca. 9 m², med dør fra gangen. Toalettet blir gang, og vaskemaskin og tørketrommel får et eget lite rom der trappa er i dag.',
    T.kitchen,
    'Kjeller: graves ned ca. 45 cm til ca. 2,30 m, med drenering og membran. Tilbygget får kjeller, så kjellertrappa ligger under hovedtrappa, med dør fra gangen.',
    'Rørkassen i hjørnet av gangen hører til dagens toalett oppe og må bort. Det må sjekkes hva som går der.',
    'Tenkt sammen med et større tilbygg på en annen side, ikke alene. Derfor er det unntatt fra regelen om minst 4 m.',
    'Åpent: terrenget faller mot huset her, så grunnmuren må dreneres godt.',
    'Bjelke: gang–vindfang, gang–trapp, gang–kjellertrapp, kjøkken–spisestue, ytterveggen i 2. etasje bak tilbygget (tas ut), gang–bad oppe.',
  ],
  house: build({
    length: X, storeys: [],
    noPorch: true,
    removeWalls: ['w1-basement', 'w2-east', 'w2-wc-hall', 'w2-wc-diagonal'],
    removeOpenings: ['D-kjeller', 'D3', 'D11', 'V-toalett'],
    removeSolids: ['kasse-gang'],
    editOpenings: CORE.editOpenings,
    addOpenings: {
      'w1-east': [
        beamed(door({ id: 'D-vindfang', from: 3880, width: 830, hinge: 'start', swing: -1 })),
        beamed(door({ id: 'A-trapp', from: FL.x0, width: FL.mid - FL.x0 - 45, leaf: false })),
        beamed(door({ id: 'D-kjeller-ny', from: FL.mid + 55, width: 800, hinge: 'end', swing: 1 })),
      ],
      'w2-hall-office': [beamed(door({ id: 'D-bad-2', from: 870, width: 780, hinge: 'end', swing: -1 }))],
    },
    addWalls: [
      ...upperEntrance(TA.x0, 6665),
      prop(alongX('2', 'n2-kontor', [-OUT, 0], [TA.x0, FL.x0], { top: 'flat', openings: [beamed(door({ id: 'D-kontor', from: 3920, width: 780, hinge: 'start', swing: -1 }))] })),
      prop(alongY('1', 'n1-vindfang', [FL.x0 - 100, FL.x0], [TA.face + OUT, -OUT])),
      prop({ ...alongY('2', 'n2-kontor-trapp', [FL.x0 - 100, FL.x0], [TA.face + OUT, -OUT]), top: 'flat' }),
      prop(alongY('2', 'n2-vask', [5225, 5315], [1700, 3070], { openings: [door({ id: 'D-vask', from: 1950, width: 800, hinge: 'start', swing: 1 })] })),
    ],
    wings: [bayA],
    beams: [{ storey: '2', a: [FL.x0, -OUT / 2], b: [6665, -OUT / 2] }],
    platforms: stoop(2800, 4300, TA.face),
    items: [
      fixture('Badekar', [6900, 0, 8600, 750], 560),
      fixture('WC', [8900, 0, 9300, 650], 800),
      fixture('Dusj', [8570, 2080, X, 3080], 40, '#cfd8da'),
      fixture('Servant', [7200, 2580, 8400, 3080], 850),
      fixture('Vaskemaskin og tørketrommel', [5320, 2430, 6620, 3070], 850, '#e9e6df'),
    ],
    rooms: [
      room('vindfang', '1', 'Vindfang', [3700, -1200], 'tile'),
      { ...HALL, label: [5150, 1900] }, keep('bad'), keep('kjokken'), keep('spisestue'), keep('tv-stue', 'Stue'),
      { ...keep('gang-2', 'Gang 2. etg'), slopes: [], label: [5150, 1000] as Pt },
      keep('gjesterom'), keep('hovedsoverom'), keep('loftstue'),
      { ...room('kontor-ny', '2', 'Kontor', [3700, -1200], 'pine') },
      { ...room('bad-2', '2', 'Bad 2. etg', [8000, 1500], 'bath', east(1470, 1220)) },
      room('vaskerom', '2', 'Vask', [5900, 2200], 'bath'),
    ],
    stairs: STAIRS_T,
    basement: DUG,
    basementStair: {
      outline: [[FL.x0, FL.y1], [FL.x1, FL.y1], [FL.x1, FL.y0], [FL.x0, FL.y0]],
      down: [0, -1], steps: 14, outside: false, label: 'Kjellertrapp under, dør fra gangen', labelAt: [5700, 520],
    },
  }),
}

// ---- B: the upstairs bath in the bay, the stair in the hall ----

const TB = { x0: 3600, x1: 6865, face: -2800 }
const bayB = wing('inngang', 'entrance', [TB.x0, TB.face], [TB.x1, -OUT], gabled('y'), {
  '1': {
    e: [
      window_({ id: 'V-vindfang', from: 4000, width: 600, sill: 900, height: 1100 }),
      door({ id: 'D-ytter', from: 4900, width: 1000, hinge: 'start', swing: 1 }),
    ],
    k: [window_({ id: 'V-vindfang-kveld', from: -1900, width: 900, sill: 900, height: 1100 })],
  },
  '2': {
    e: [window_({ id: 'V-bad-2', from: 4600, width: 1300, sill: 1000, height: 950 })],
    k: [window_({ id: 'V-bad-kveld', from: -1800, width: 700, sill: 1100, height: 850 })],
  },
})
const b: Variant = {
  id: 'inngang-b',
  name: 'Inngang B',
  title: 'Vindfang nede, badet oppe over inngangen',
  summary: 'Bislaget byttes ut med et tilbygg i to etasjer: et ordentlig vindfang nede, og toalettet oppe vokser ut til et fullt bad. Kontoret blir stående.',
  changes: [
    'Tilbygg på 3,3 × 2,6 m der bislaget står. Nede: vindfang på ca. 7 m² med benk og garderobe på begge sider av døra. Dagens ytterdør blir innerdør, på samme sted.',
    'Oppe: dagens toalett vokser ut over inngangen til et bad på ca. 11 m², på rørene det har, med full takhøyde og eget vindu.',
    'Dermed kan kontoret bli der det er. Badet nede er også urørt.',
    'Alt mot inngangssida er rom som ikke trenger sol. Alle rom mot hagen blir som i dag.',
    T.hall, T.kitchen, T.cellar,
    'Tenkt sammen med et større tilbygg på en annen side, ikke alene. Derfor er det unntatt fra regelen om minst 4 m.',
    'Avveiing mot Inngang A: billigere trapp og større bad, men trappa tar gulv i gangen og stua.',
    'Åpent: vindfanget er kaldere enn badet over, så gulvet i badet må isoleres. Terrenget faller mot huset her, så grunnmuren må dreneres godt.',
    'Bjelke: ytterveggen i 2. etasje bak tilbygget (tas ut ved badet), kjøkken–spisestue, gang–stue og gang–loftstue (trappa).',
  ],
  house: build(extend(HALL_STAIR_OFFICE, {
    noPorch: true,
    drop: ['toalett'],
    removeWalls: ['w2-east'],
    addWalls: [
      ...upperEntrance(TB.x0, 6665),
      prop(alongX('2', 'n2-east-mid', [-OUT, 0], [TB.x0, 4545], { top: 'flat' })),
    ],
    wings: [bayB],
    beams: [{ storey: '2', a: [4545, -OUT / 2], b: [6665, -OUT / 2] }],
    platforms: stoop(4650, 6150, TB.face),
    items: [
      fixture('Dusj', [3800, -2600, 4800, -1600], 40, '#cfd8da'),
      fixture('Badekar', [5900, -2600, 6650, -900], 560),
      fixture('Servant', [3800, -700, 4500, -200], 850),
      fixture('WC', [6000, 200, 6650, 600], 800),
      fixture('Vaskemaskin og tørketrommel', [5320, 1050, 6620, 1690], 850, '#e9e6df'),
    ],
    rooms: [
      room('vindfang', '1', 'Vindfang', [5200, -1400], 'tile'),
      { ...keep('gang-2'), slopes: [] },
      { ...room('bad-2', '2', 'Bad 2. etg', [5300, -1400], 'bath'), label: [5250, -1300] as Pt },
    ],
  })),
}

export const INNGANG: Variant[] = [a, b]
