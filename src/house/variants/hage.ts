import { alongX, alongY, asIs, door, OUT, window_, X, Y } from '../asis'
import type { Pt, Wall } from '../types'
import { beamed, build, extend, gabled, inside, keep, LOW, opening, prop, room, S0, wing, type Change, type Variant } from './build'
import { BATH_STAIR, HALL_STAIR, ST, STY1, T } from './core'

// Tilbygg hage: a wing out into the garden, beside the terrace. It stands on the side of the bath gable, so it only takes
// the morning sun from the terrace; the afternoon and evening sun comes from the other side.

const FRONT = Y + OUT // outer face of the garden wall
const TERRACE = asIs.exterior.terrace

// ---- A and B: a narrow wing in two storeys between the terrace and the corner ----

const W = { x0: 6800, x1: S0, y1: FRONT + TERRACE.depth }
const narrow = (upstairs: { k?: true; b?: true }) => wing('hage', 'garden', [W.x0, FRONT], [W.x1, W.y1], gabled('y'), {
  '1': {
    k: [door({ id: 'D-fløy-terrasse', from: 8200, width: 1800, hinge: 'start', swing: 1 })],
    g: [window_({ id: 'V-fløy-hage', from: 7400, width: 1800, sill: 300, height: 1800 })],
    b: [window_({ id: 'V-fløy-morgen', from: 8900, width: 1400, sill: 800, height: 1150 })],
  },
  '2': {
    g: [window_({ id: 'V-fløy-hage-2', from: 7400, width: 1770, sill: 700, height: 1150 })],
    k: upstairs.k ? [window_({ id: 'V-fløy-kveld-2', from: 8900, width: 1200, sill: 900, height: 950 })] : [],
    b: upstairs.b ? [window_({ id: 'V-fløy-morgen-2', from: 8900, width: 1200, sill: 900, height: 950 })] : [],
  },
})

/** The garden wall upstairs beside the dormer: full height under the wing's roof, with the door to the wing. */
const upperWall: Wall = prop(alongX('2', 'n2-west-s', [Y, FRONT], [W.x0, X], {
  top: 'flat', openings: [beamed(door({ id: 'D-fløy-2', from: 8000, width: 830, hinge: 'start', swing: 1 }))],
}))
/** The wing takes the TV-stue window; a new one in the gable keeps light from two sides. */
const gableWindow = opening(window_({ id: 'V-stue-morgen', from: 4900, width: 1770, sill: 780, height: 1155 }))

const narrowWing = (base: Change, built: ReturnType<typeof narrow>): Change => extend(base, {
  removeWalls: ['w2-west-s'],
  removeOpenings: ['V-tvstue'],
  addOpenings: {
    'w1-west': [beamed(door({ id: 'A-fløy', from: 7050, width: 2370, leaf: false }))],
    'w1-south': [gableWindow],
  },
  addWalls: [upperWall],
  wings: [built],
  terrace: { x: [TERRACE.x[0], W.x0], screen: false },
  rooms: [room('stue-ny', '1', 'Stue (fløy)', [8200, 9800], 'laminate')],
})

const wingA = narrow({ k: true })
const a: Variant = {
  id: 'hage-a',
  name: 'Hage A',
  title: 'Smal fløy i to etasjer, trapp i gangen',
  summary: 'En smal fløy mellom terrassen og hushjørnet: stua vokser ut i hagen, og oppe blir det kontor. Badene og trappa ligger som i Bad A.',
  changes: [
    `Fløy på ca. ${inside(wingA)} m² i hver etasje mellom arken og hushjørnet, like lang som terrassen. Terrassen blir liggende og får lé på morgensida; kveldssola slipper fritt inn.`,
    'Nede: fløya er den lyseste plassen i huset (sol fra tre sider) og en blindvei, derfor stua. Skyvedør rett ut på terrassen.',
    'Stuevinduet mot hagen går med i åpningen. Nytt vindu i badegavlen gir stua lys fra to sider.',
    'Oppe: kontor med full takhøyde, dør fra loftstua, vindu mot hagen og kveldssola.',
    T.hall, T.bigBath, T.kitchen, T.cellar,
    'Vurdert: spisestue i fløya. Da må maten bæres gjennom stua, så den ble valgt bort.',
    'Avveiing: fløya er bare 2,6 m bred innvendig. Det holder til lenestoler og en sofa langs veggen, ikke en hel sofagruppe (se Hage C).',
    'Bjelke: stue–fløy, loftstue–fløy, kjøkken–spisestue, gang–stue og gang–loftstue (trappa), toalett–kontor.',
  ],
  house: build(extend(narrowWing(HALL_STAIR, wingA), {
    rooms: [
      { ...keep('loftstue', 'Loftstue og trappegalleri'), slopes: [], label: [5900, 6050] as Pt },
      room('kontor-ny', '2', 'Kontor', [8200, 9800], 'pine'),
    ],
  })),
}

const wingB = narrow({ b: true })
const b: Variant = {
  id: 'hage-b',
  name: 'Hage B',
  title: 'Smal fløy i to etasjer, trapp i badet',
  summary: 'Samme fløy som Hage A, men trappa går i dagens bad. To små bad på dagens rør, eget vaskerom, soverom i fløya og kontor mot kveldssola.',
  changes: [
    `Fløy på ca. ${inside(wingB)} m² i hver etasje ved siden av terrassen, som i Hage A.`,
    T.bath, T.smallBaths,
    'Oppe: hovedsoverommet flytter ut i fløya, innerst og stillest, med morgensol og full takhøyde. Det gamle hovedsoverommet blir kontor med kveldssol.',
    'Nede: stua vokser ut i fløya, med skyvedør til terrassen. Nytt vindu i badegavlen.',
    T.kitchen, T.cellar,
    'Avveiing mot Hage A: her blir gangen fri og det blir vaskerom, men begge badene er små, og trappa tar 1,3 m av stua.',
    'Bjelke: stue–fløy, loftstue–fløy, gang–repos, gang–stue og kontor–loftstue (trappa), kjøkken–spisestue, toalett–trappeåpning.',
  ],
  house: build(extend(narrowWing(BATH_STAIR, wingB), {
    rooms: [
      { ...keep('loftstue', 'Loftstue og trappegalleri'), slopes: [], label: [5900, 6050] as Pt },
      keep('hovedsoverom', 'Kontor'),
      room('soverom-ny', '2', 'Hovedsoverom (fløy)', [8200, 9800], 'pine'),
    ],
  })),
}

// ---- C: a wide wing in one storey, and the office in the quiet corner behind the stair ----

const C = { x0: 5770, x1: S0, y1: FRONT + 5200 }
const wingC = wing('hage', 'garden', [C.x0, FRONT], [C.x1, C.y1], gabled('y', LOW), {
  '1': {
    k: [door({ id: 'D-fløy-terrasse', from: 8300, width: 2000, hinge: 'start', swing: 1 })],
    g: [window_({ id: 'V-fløy-hage', from: 6500, width: 2500, sill: 300, height: 1800 })],
    b: [window_({ id: 'V-fløy-morgen', from: 9300, width: 1400, sill: 800, height: 1150 })],
  },
})
const OFFICE = 5200 // the office behind the stair reaches this far from the entrance side
const c: Variant = {
  id: 'hage-c',
  name: 'Hage C',
  title: 'Bred, lav fløy, kontor bak trappa',
  summary: 'Én etasje med saltak: en ordentlig stue på ca. 18 m² ut i hagen. Dagens TV-stue blir TV-krok og et lite kontor. Andre etasje røres nesten ikke.',
  changes: [
    `Fløy på ca. ${inside(wingC)} m² i én etasje, 4,0 m bred: bred nok til en hel sofagruppe, med sol fra tre sider og skyvedør til terrassen.`,
    'Terrassen flyttes ca. 1 m mot kveldssida, så den også ligger foran spisestua. Spisestua får egen dør ut: kort vei fra kjøkkenet til bordet ute.',
    'Dagens TV-stue mister hagevinduet. Derfor får den de rollene som tåler det: TV-krok ved ovnen, og kontor (ca. 5,5 m²) i den stille kroken bak trappa, med vindu i gavlen.',
    T.hall, T.bigBath, T.kitchen, T.cellar,
    'Billigst av hagefløyene: ingen ny etasje, og taket ligger under vinduene oppe. Til gjengjeld blir kontoret lite.',
    'Bjelke: stue–fløy, kjøkken–spisestue, gang–stue og gang–loftstue (trappa), toalett–kontor.',
  ],
  house: build(extend(HALL_STAIR, {
    removeOpenings: ['V-tvstue', 'V-spisestue'],
    editOpenings: { 'D-terrasse': { from: 4780, width: 850 } },
    addOpenings: {
      'w1-west': [
        opening(door({ id: 'D-spisestue', from: 900, width: 1000, hinge: 'start', swing: 1 })),
        opening(window_({ id: 'V-spisestue-ny', from: 2150, width: 1200, sill: 770, height: 1155 })),
        beamed(door({ id: 'A-fløy', from: 6200, width: 3100, leaf: false })),
      ],
      'w1-south': [
        opening(window_({ id: 'V-kontor-1', from: 3500, width: 1300, sill: 780, height: 1155 })),
        opening(window_({ id: 'V-tvkrok', from: 5650, width: 1200, sill: 780, height: 1155 })),
      ],
    },
    addWalls: [
      alongY('1', 'n1-kontor-n', [ST.x1, ST.x1 + 100], [STY1 + 100, OFFICE + 100]),
      prop(alongX('1', 'n1-kontor-v', [OFFICE, OFFICE + 100], [ST.x1 + 100, X], {
        openings: [door({ id: 'D-kontor', from: ST.x1 + 200, width: 800, hinge: 'start', swing: -1 })],
      })),
    ],
    wings: [wingC],
    basementStair: { ...HALL_STAIR.basementStair!, labelAt: [5250, 5250] },
    terrace: { x: [700, C.x0], screen: false },
    rooms: [
      { ...keep('tv-stue', 'TV-krok'), label: [5000, 6250] as Pt },
      { ...room('kontor-ny', '1', 'Kontor', [8200, 4200], 'laminate') },
      room('stue-ny', '1', 'Stue (fløy)', [7770, 10000], 'laminate'),
      { ...keep('loftstue', 'Loftstue og trappegalleri'), label: [5900, 6050] as Pt },
    ],
  })),
}

export const HAGE: Variant[] = [a, b, c]
