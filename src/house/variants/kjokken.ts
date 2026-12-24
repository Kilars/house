import { alongX, alongY, door, OUT, window_, Y } from '../asis'
import type { Pt } from '../types'
import { beamed, build, DECK, east, extend, flight, gabled, inside, keep, opening, prop, roofWindows, room, west, wing, type Change, type Variant } from './build'
import { BATH_STAIR, HALL_STAIR, T } from './core'

// Tilbygg kjøkken: on the kitchen gable, towards the evening sun. The shrub goes and the pond moves out of the way.

const FRONT = Y + OUT
const FAR = -OUT - 3600 // outer face of every kitchen wing
const site: Partial<Change> = { removePlants: ['busk'], pond: [-6300, 1800] }
const SITE_TEXT = 'Den store busken ved gavlen må bort, og dammen og varmepumpa flyttes.'
/** The terrace runs along the spisestue and on to the wing. */
const TERRACE = { x: [FAR + 400, 5900] as [number, number], depth: 3600, screen: false as const }

// ---- A: two storeys on the garden half of the gable; bedroom with evening sun, the office in the middle room ----

const A = { y0: 3000, y1: Y - 100 }
const wingA = wing('kveld', 'kitchen', [FAR, A.y0], [-OUT, A.y1], gabled('x', 4227), {
  '1': {
    k: [window_({ id: 'V-kveld', from: 3900, width: 2200, sill: 400, height: 1700 })],
    g: [door({ id: 'D-kveld', from: -2900, width: 1800, hinge: 'start', swing: 1 })],
    e: [window_({ id: 'V-kveld-nord', from: -2600, width: 1000, sill: 1000, height: 950 })],
  },
  '2': { k: [window_({ id: 'V-kveld-2', from: 4160, width: 1770, sill: 700, height: 1150 })] },
})
const PASSAGE = 4690 // the way from the loftstue to the new bedroom ends here
const a: Variant = {
  id: 'kjokken-a',
  name: 'Kjøkken A',
  title: 'Fløy i to etasjer: kveldsstue og soverom, trapp i gangen',
  summary: 'En smal fløy på gavlen, i forlengelsen av spisestua: kveldsstue nede og hovedsoverom oppe, begge med kveldssol. Kjøkkenet og badene blir på rørene sine.',
  changes: [
    `Fløy på ca. ${inside(wingA)} m² i hver etasje på hagehalvdelen av kjøkkengavlen. Kjøkkenvinduet og gjesteromsvinduet blir som i dag.`,
    'Nede: kjøkken, spisestue og kveldsstue ligger på rekke, med terrassen langs hele. TV-stua blir det rolige rommet ved ovnen.',
    'Oppe: hovedsoverommet flytter ut i fløya. En kort gang fra loftstua fører dit, så ingen går gjennom et rom for å komme til et annet.',
    'Dagens hovedsoverom mister vinduet i gavlen og blir kontor på ca. 9 m², med to takvinduer mot hagen: jevnt lys og stille.',
    T.hall, T.bigBath, T.kitchen, T.cellar, SITE_TEXT,
    'Vurdert: badet i midtrommet, så dagens kontor kunne bli stående. Da må det nye rør ned gjennom spisestua, så det ble valgt bort.',
    'Åpent: gangen til soverommet er mørk; glass i døra låner lys fra soverommet.',
    'Bjelke: spisestue–fløy, soverom–fløy, loftstue–gang, kjøkken–spisestue, gang–stue og gang–loftstue (trappa), toalett–kontor.',
  ],
  house: build(extend(HALL_STAIR, {
    ...site,
    drop: ['hovedsoverom'],
    removeOpenings: ['V-hovedsoverom'],
    addOpenings: {
      'w1-north': [beamed(door({ id: 'A-kveld', from: 3750, width: 2900, leaf: false }))],
      'w2-north': [beamed(door({ id: 'D-soverom-ny', from: 3750, width: 830, hinge: 'start', swing: 1 }))],
      'w2-main-loft': [beamed(door({ id: 'D-soveromsgang', from: 3770, width: 830, hinge: 'start', swing: 1 }))],
    },
    addWalls: [prop(alongX('2', 'n2-passage', [PASSAGE, PASSAGE + 100], [0, 3700]))],
    wings: [wingA],
    roofWindows: roofWindows('V-tak', 850, 2070),
    terrace: TERRACE,
    platforms: [{ min: [TERRACE.x[0], A.y1], max: [-OUT, FRONT], top: -120, kind: 'deck' }],
    rooms: [
      room('kveldsstue', '1', 'Kveldsstue', [-1900, 5000], 'laminate'),
      { ...room('kontor-ny', '2', 'Kontor', [1800, 6000], 'pine', west(1440, 1100)), label: [1850, 5380] as Pt },
      room('soveromsgang', '2', 'Gang', [1800, 4200], 'tile'),
      room('soverom-ny', '2', 'Hovedsoverom', [-1900, 5000], 'pine', [...east(), ...west()]),
    ],
  })),
}

// ---- B: the dining table in a low wing by the kitchen, with a roof terrace from the main bedroom ----

const B = { y0: 600, y1: Y - 400 }
const evening = opening(door({ id: 'D-takterrasse', from: 4340, width: 1770, hinge: 'start', swing: 1 }))
const wingB = wing('kveld', 'kitchen', [FAR, B.y0], [-OUT, B.y1], DECK, {
  '1': {
    k: [
      window_({ id: 'V-kveld-1', from: 1300, width: 1700, sill: 400, height: 1700 }),
      window_({ id: 'V-kveld', from: 3900, width: 2300, sill: 400, height: 1700 }),
    ],
    g: [door({ id: 'D-kveld', from: -2900, width: 1800, hinge: 'start', swing: 1 })],
    e: [window_({ id: 'V-kveld-nord', from: -2500, width: 900, sill: 1000, height: 950 })],
  },
})
const b: Variant = {
  id: 'kjokken-b',
  name: 'Kjøkken B',
  title: 'Spisestue i fløy, takterrasse fra soverommet',
  summary: 'Spisebordet flytter ut i en lav fløy ved kjøkkenet, mot kveldssola. Oppå ligger en takterrasse med dør fra hovedsoverommet. Dagens spisestue blir kontor eller gjesterom.',
  changes: [
    `Fløy på ca. ${inside(wingB)} m² i én etasje langs kjøkkengavlen: plass til langbord og en sittekrok, med skyvedør til terrassen.`,
    'Kjøkkenet blir på rørene sine og åpnes 2,5 m mot fløya. Det mister vinduet sitt og får lyset derfra; den som lager mat ser rett mot bordet og kveldssola.',
    'Takterrasse på ca. 20 m² oppå: soveromsvinduet blir dør, like bred som i dag.',
    'Dagens spisestue blir ledig og lukkes med dør mot kjøkkenet: kontor eller gjesterom på bakkeplan, ca. 13 m². Ovnen der fjernes, pipa blir.',
    T.hall, T.bigBath, T.cellar, SITE_TEXT,
    'Avveiing mot Kjøkken C: her er takterrassen privat, for den nås bare gjennom soverommet.',
    'Vurdert: hele kjøkkenet ut i fløya. Da må vann og avløp forlenges 3–4 m, så det ble valgt bort.',
    'Åpent: flatt tak over oppvarmet rom må bygges tett og isoleres godt.',
    'Bjelke: kjøkken–fløy, gang–stue og gang–loftstue (trappa), toalett–kontor.',
  ],
  house: build(extend({ ...HALL_STAIR, editOpenings: { D6: { leaf: undefined } } }, {
    ...site,
    removeOpenings: ['V-kjokken', 'V-hovedsoverom'],
    addOpenings: {
      'w1-north': [beamed(door({ id: 'A-kveld', from: 850, width: 2500, leaf: false }))],
      'w2-north': [evening],
    },
    wings: [wingB],
    terrace: TERRACE,
    platforms: [{ min: [TERRACE.x[0], B.y1], max: [-OUT, FRONT], top: -120, kind: 'deck' }],
    rooms: [
      keep('spisestue', 'Kontor / gjesterom'),
      room('spisestue-ny', '1', 'Spisestue (fløy)', [-1900, 3700], 'laminate'),
    ],
  })),
}

// ---- C: a smaller low wing, a roof terrace everyone can reach from the garden, the stair in the bath ----

const C = { y0: 3000, y1: FRONT }
const DEPTH = 4600
const wingC = wing('kveld', 'kitchen', [FAR, C.y0], [-OUT, C.y1], DECK, {
  '1': {
    k: [window_({ id: 'V-kveld', from: 3900, width: 2600, sill: 400, height: 1700 })],
    g: [door({ id: 'D-kveld', from: -2500, width: 1800, hinge: 'start', swing: 1 })],
    e: [window_({ id: 'V-kveld-nord', from: -2600, width: 1000, sill: 1000, height: 950 })],
  },
})
const STUDY = 4650 // the office under the dormer starts here, so the way to the bedroom stays free
const c: Variant = {
  id: 'kjokken-c',
  name: 'Kjøkken C',
  title: 'Kveldsstue med takterrasse for alle, trapp i badet',
  summary: 'En lav fløy utenfor spisestua. Takterrassen har trapp ned til hagen, så hele familien kan bruke den. Kontor under arken.',
  changes: [
    `Fløy på ca. ${inside(wingC)} m² i én etasje på hagehalvdelen av gavlen. Kjøkkenvinduet og gjesteromsvinduet blir som i dag.`,
    'Nede: spisestua blir midten av huset, med kjøkkenet på ene sida og kveldsstua på den andre.',
    'Takterrasse på ca. 14 m² med dør fra hovedsoverommet og utvendig trapp fra terrassen. Gjester slipper å gå gjennom soverommet.',
    'Oppe: kontor på ca. 7 m² under arken, der lyset er best. Hovedsoverommet får dør nærmere trappa, og resten av loftstua blir trappegalleri med sitteplass ved vinduet mot morgensola.',
    T.bath, T.smallBaths, T.kitchen, T.cellar, SITE_TEXT,
    'Avveiing: terrassen blir stor (ca. 45 m²) for å rekke fra fløya til stuedøra. Den kan gjøres mindre.',
    'Åpent: flatt tak over oppvarmet rom må bygges tett og isoleres godt.',
    'Bjelke: spisestue–fløy, loftstue–soverom (ny dør), kjøkken–spisestue, gang–repos, gang–stue og kontor–loftstue (trappa), toalett–trappeåpning.',
  ],
  house: build(extend(BATH_STAIR, {
    ...site,
    removeOpenings: ['V-hovedsoverom', 'D10'],
    addOpenings: {
      'w1-north': [beamed(door({ id: 'A-kveld', from: 3750, width: 3200, leaf: false }))],
      'w2-north': [evening],
      'w2-main-loft': [beamed(door({ id: 'D-hovedsoverom', from: 3770, width: 800, hinge: 'start', swing: 1 }))],
    },
    addWalls: [
      prop(alongX('2', 'n2-kontor-e', [STUDY, STUDY + 100], [3820, 6800], {
        openings: [door({ id: 'D-kontor', from: 5700, width: 800, hinge: 'end', swing: 1 })],
      })),
      prop(alongY('2', 'n2-kontor-b', [6700, 6800], [STUDY + 100, Y])),
    ],
    wings: [wingC],
    terrace: { x: [FAR, 5900], depth: DEPTH, screen: false },
    platforms: flight([FAR, FRONT], 900, [0, 1], 2640, -120, 15, 250, true),
    rooms: [
      room('kveldsstue', '1', 'Kveldsstue', [-1900, 5200], 'laminate'),
      { ...keep('loftstue', 'Trappegalleri', [8600, 5500]), label: [8250, 5750] as Pt },
      room('kontor-ny', '2', 'Kontor', [5200, 6000], 'pine'),
    ],
  })),
}

export const KJOKKEN: Variant[] = [a, b, c]
