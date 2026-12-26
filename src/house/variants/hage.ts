import { alongX, alongY, asIs, door, OUT, window_, X, Y } from '../asis'
import type { Pt } from '../types'
import { beamed, build, extend, gabled, inside, keep, levelEave, m1, opening, prop, REACH, room, S0, wing, type Variant } from './build'
import { HALL_STAIR, ST, STY1, T } from './core'

// Tilbygg hage: a wing out into the garden, beside the terrace. It stands on the side of the bath gable, so it only takes
// the morning sun from the terrace; the afternoon and evening sun comes from the other side.
// The letter stays C from the round it came from (A and B were narrow and went, owner 2026-12-26).

const FRONT = Y + OUT // outer face of the garden wall

// ---- C: a wide wing in two storeys, its ridge as high as the house's, and the office in the quiet corner behind the stair ----

const C = { x0: S0 - 5000, x1: S0, y1: FRONT + REACH }
const IN = C.x0 + OUT // inside face towards the terrace
// Upstairs: a passage from the loftstue along the terrace side, a wardrobe beside it, and the bedroom across the end.
const PASS = IN + 1100
const BED = FRONT + 1700
const wingC = wing('hage', 'garden', [C.x0, FRONT], [C.x1, C.y1], gabled('y', levelEave(C.x1 - C.x0)), {
  '1': {
    k: [door({ id: 'D-fløy-terrasse', from: 8300, width: 2400, hinge: 'start', swing: 1 })],
    g: [window_({ id: 'V-fløy-hage', from: 5770, width: 3000, sill: 300, height: 1800 })],
    b: [window_({ id: 'V-fløy-morgen', from: 9300, width: 1400, sill: 800, height: 1150 })],
  },
  '2': {
    g: [window_({ id: 'V-fløy-hage-2', from: 6385, width: 1770, sill: 700, height: 1150 })],
    k: [window_({ id: 'V-fløy-kveld-2', from: 10000, width: 1200, sill: 900, height: 950 })],
  },
})
const OFFICE = 5200 // the office behind the stair reaches this far from the entrance side
const c: Variant = {
  id: 'hage-c',
  name: 'Hage C',
  title: 'Bred fløy i to etasjer, kontor bak trappa',
  summary: 'En ordentlig stue på ca. 22 m² ut i hagen, og nytt hovedsoverom med garderobe over. Taket er like høyt som på huset. Dagens TV-stue blir TV-krok og et lite kontor.',
  changes: [
    `Fløy på ca. ${inside(wingC)} m² i hver etasje, ${m1(C.x1 - C.x0)} m bred og ${m1(REACH)} m ut i hagen. Saltak med samme vinkel og mønehøyde som huset, så det leses som ett hus i L-form.`,
    'Nede: plass til en hel sofagruppe, med sol fra tre sider og skyvedør til terrassen.',
    'Terrassen flyttes mot kveldssida, foran spisestua. Spisestua får egen dør ut: kort vei fra kjøkkenet til bordet ute.',
    'Dagens TV-stue mister hagevinduet. Derfor får den de rollene som tåler det: TV-krok ved ovnen, og kontor (ca. 5,5 m²) i den stille kroken bak trappa, med vindu i gavlen.',
    'Oppe: hovedsoverom innerst i fløya, med utsikt over hagen og kveldssol. En kort gang fra loftstua fører dit, med garderobe ved siden av som demper lyd. Dagens hovedsoverom blir et vanlig soverom.',
    'Arken går opp i fløya. Loftstua beholder vinduet i gavlen.',
    T.hall, T.bigBath, T.kitchen, T.cellar,
    'Vurdert: hele fløya oppe som ett rom. Da må man gå rett fra trappa inn i soverommet, og det blir ingen plass til klær.',
    'Bjelke: stue–fløy (3,6 m), loftstue–fløy, kjøkken–spisestue, gang–stue og gang–loftstue (trappa), toalett–kontor.',
  ],
  house: build(extend(HALL_STAIR, {
    noDormer: true,
    removeWalls: ['w2-west-dormer', 'w2-west-s', 'w2-main-loft'],
    removeOpenings: ['V-tvstue', 'V-spisestue', 'D-terrasse'],
    addOpenings: {
      'w1-west': [
        opening(door({ id: 'D-spisestue', from: 900, width: 1000, hinge: 'start', swing: 1 })),
        opening(window_({ id: 'V-spisestue-ny', from: 2150, width: 1200, sill: 770, height: 1155 })),
        beamed(door({ id: 'A-fløy', from: 5400, width: 3600, leaf: false })),
      ],
      'w1-south': [
        opening(window_({ id: 'V-kontor-1', from: 3500, width: 1300, sill: 780, height: 1155 })),
        opening(window_({ id: 'V-tvkrok', from: 5550, width: 1400, sill: 780, height: 1155 })),
      ],
    },
    addWalls: [
      alongY('1', 'n1-kontor-n', [ST.x1, ST.x1 + 100], [STY1 + 100, OFFICE + 100]),
      prop(alongX('1', 'n1-kontor-v', [OFFICE, OFFICE + 100], [ST.x1 + 100, X], {
        openings: [door({ id: 'D-kontor', from: ST.x1 + 200, width: 800, hinge: 'start', swing: -1 })],
      })),
      // Today it stands under the dormer at full height; without the dormer it follows the roof.
      { ...asIs.walls.find((w) => w.id === 'w2-main-loft')!, id: 'w2-main-loft-low', top: 'roof' },
      prop(alongX('2', 'n2-west-n', [Y, FRONT], [3700, C.x0], { outside: 1 })),
      prop(alongX('2', 'n2-west-s', [Y, FRONT], [C.x0, X], {
        top: 'flat', openings: [beamed(door({ id: 'A-fløy-2', from: IN + 100, width: 900, leaf: false }))],
      })),
      prop(alongX('2', 'n2-soverom', [BED, BED + 100], [IN, X], {
        top: 'flat', openings: [door({ id: 'D-soverom-ny', from: IN + 150, width: 830, hinge: 'start', swing: 1 })],
      })),
      prop(alongY('2', 'n2-garderobe', [PASS, PASS + 100], [FRONT, BED], {
        top: 'flat', openings: [door({ id: 'D-garderobe', from: FRONT + 450, width: 800, hinge: 'start', swing: -1 })],
      })),
    ],
    wings: [wingC],
    basementStair: { ...HALL_STAIR.basementStair!, labelAt: [5250, 5250] },
    terrace: { x: [400, C.x0], screen: false },
    rooms: [
      { ...keep('tv-stue', 'TV-krok'), label: [5000, 6250] as Pt },
      { ...room('kontor-ny', '1', 'Kontor', [8200, 4200], 'laminate') },
      room('stue-ny', '1', 'Stue (fløy)', [7270, 10000], 'laminate'),
      keep('hovedsoverom', 'Soverom'),
      { ...keep('loftstue', 'Loftstue og trappegalleri'), slopes: [{ side: 'west' as const, low: 1450, run: 1240, x: [3820, C.x0] as [number, number] }], label: [5000, 5900] as Pt },
      room('gang-fløy', '2', 'Gang', [IN + 550, FRONT + 850], 'pine'),
      room('garderobe-ny', '2', 'Garderobe', [8000, FRONT + 850], 'pine'),
      room('soverom-ny', '2', 'Hovedsoverom', [7270, 10700], 'pine'),
    ],
  })),
}

export const HAGE: Variant[] = [c]
