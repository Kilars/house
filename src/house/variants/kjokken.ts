import { alongX, door, OUT, window_, Y } from '../asis'
import type { Pt } from '../types'
import { beamed, build, east, extend, gabled, inside, prop, REACH, roofWindows, room, west, wing, type Change, type Variant } from './build'
import { HALL_STAIR, T } from './core'

// Tilbygg kjøkken: on the kitchen gable, towards the evening sun. The shrub goes and the pond moves out of the way.

const FRONT = Y + OUT
const FAR = -OUT - REACH // outer face of the wing
const site: Partial<Change> = { removePlants: ['busk'], pond: [-7600, 1500] }
const SITE_TEXT = 'Den store busken ved gavlen må bort, og dammen og varmepumpa flyttes. Låven står 10–12 m unna på denne sida (anslag), så det blir 5–7 m igjen: under 8 m mellom bygninger må brannsmitte vurderes.'
/** The terrace runs along the spisestue and on to the wing. */
const TERRACE = { x: [FAR + 400, 5900] as [number, number], depth: 3600, screen: false as const }

// ---- A: two storeys on the garden half of the gable; bedroom with evening sun, the office in the middle room ----

const A = { y0: 3000, y1: Y - 100 }
const wingA = wing('kveld', 'kitchen', [FAR, A.y0], [-OUT, A.y1], gabled('x', 4227), {
  '1': {
    k: [window_({ id: 'V-kveld', from: 3900, width: 2200, sill: 400, height: 1700 })],
    g: [door({ id: 'D-kveld', from: -3800, width: 2000, hinge: 'start', swing: 1 })],
    e: [window_({ id: 'V-kveld-nord', from: -3400, width: 1000, sill: 1000, height: 950 })],
  },
  '2': { k: [window_({ id: 'V-kveld-2', from: 4160, width: 1770, sill: 700, height: 1150 })] },
})
const PASSAGE = 4690 // the way from the loftstue to the new bedroom ends here
const a: Variant = {
  id: 'kjokken-a',
  name: 'Kjøkken A',
  title: 'Fløy i to etasjer: kveldsstue og soverom, trapp i gangen',
  summary: 'En fløy på 5 m ut fra gavlen, i forlengelsen av spisestua: kveldsstue nede og hovedsoverom oppe, begge med kveldssol. Kjøkkenet og badene blir på rørene sine.',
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
      room('kveldsstue', '1', 'Kveldsstue', [-2700, 5000], 'laminate'),
      { ...room('kontor-ny', '2', 'Kontor', [1800, 6000], 'pine', west(1440, 1100)), label: [1850, 5380] as Pt },
      room('soveromsgang', '2', 'Gang', [1800, 4200], 'tile'),
      room('soverom-ny', '2', 'Hovedsoverom', [-2700, 5000], 'pine', [...east(), ...west()]),
    ],
  })),
}

export const KJOKKEN: Variant[] = [a]
