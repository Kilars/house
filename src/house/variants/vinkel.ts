import { alongX, asIs, door, OUT, window_, X, Y } from '../asis'
import type { Pt } from '../types'
import { beamed, build, DECK, extend, gable, gabled, inside, keep, LOW, opening, prop, roofWindows, room, S0, wing, type Spec, type Variant } from './build'
import { L_STAIR, NBC, U_STAIR } from './bad'
import { BATH_STAIR, HALL_STAIR, ST, STY1, T } from './core'

// Tilbygg vinkel: other L and T shapes. A and B carry the extension on the bath gable round the corner into the garden;
// C and D grow straight out from the dormer, with the terrace on the evening side.

const FRONT = Y + OUT
const TERRACE = asIs.exterior.terrace

// ---- A: the living room as an L round a sunny court ----

const wingA = wing('vinkel', 'garden', [X, FRONT], [NBC + OUT, FRONT + 4000], gabled('y', LOW), {
  '1': {
    k: [door({ id: 'D-vinkel-terrasse', from: 8100, width: 2000, hinge: 'start', swing: 1 })],
    g: [window_({ id: 'V-vinkel-hage', from: 10200, width: 2100, sill: 300, height: 1800 })],
    b: [window_({ id: 'V-vinkel-morgen', from: 8800, width: 1200, sill: 800, height: 1150 })],
  },
})
const a: Variant = {
  id: 'vinkel-a',
  name: 'Vinkel A',
  title: 'Stue i vinkel rundt terrassen, L-trapp i badet',
  summary: 'Tilbygget på badegavlen (som Bad B) fortsetter rundt hjørnet og ut i hagen. Huset blir en L rundt en lun terrasse, og stua flytter ut i vinkelen.',
  changes: [
    `Som Bad B, pluss en lav fløy på ca. ${inside(wingA)} m² ut i hagen. Terrassen fyller vinkelen, ca. 28 m², åpen mot kveldssola.`,
    'Med så mye plass mot hagen bør rommene bytte roller: kjøkkenet får hele spisestua, bordet flytter til dagens TV-stue (ved ovnen, midt i huset), og stua blir vinkelen med utgang til terrassen.',
    'Stua er en blindvei: ingen går gjennom sofagruppa for å komme til noe annet.',
    'Trapp: i dagens bad, svinger én gang (L). Bad over bad i tilbygget, ca. 9 m² hver. Kontor oppe i tilbygget, vaskerom og bod i det gamle toalettet.',
    'Kjøkkenet åpnes 2,9 m mot spisestua. Ovnen der fjernes, pipa blir.',
    'Kjeller: graves ned ca. 45 cm til ca. 2,30 m, med drenering og membran. Kjellertrapp under hovedtrappa.',
    'Avveiing: størst av alle forslagene nede, og stua i vinkelen er bare 3,0 m bred.',
    'Bjelke: som Bad B. Åpningen til fløya ligger i ny vegg.',
  ],
  house: build(extend(L_STAIR, {
    drop: ['D-hage'],
    addOpenings: { 'n1-west': [opening(door({ id: 'A-vinkel', from: S0 + 150, width: 2700, leaf: false }))] },
    wings: [wingA],
    terrace: { x: [TERRACE.x[0], X], depth: 4000, screen: false },
    rooms: [
      { ...keep('spisestue', 'Kjøkken mot hagen') },
      { ...keep('tv-stue', 'Spisestue'), label: [6700, 5400] as Pt },
      room('stue-ny', '1', 'Stue', [S0 + 1500, 5200], 'laminate'),
      room('stue-vinkel', '1', 'Stue mot terrassen', [S0 + 1500, 9300], 'laminate'),
    ],
  })),
}

// ---- B: a bedroom on the ground floor, round the corner ----

const BED = 4900 // the wardrobe ends and the bedroom starts here
const wingB = wing('vinkel', 'garden', [X, FRONT], [NBC + OUT, FRONT + 2100], gabled('y', LOW), {
  '1': { g: [window_({ id: 'V-soverom-hage', from: 10200, width: 2000, sill: 500, height: 1600 })] },
})
const b: Variant = {
  id: 'vinkel-b',
  name: 'Vinkel B',
  title: 'Soverom på bakkeplan, U-trapp i badet',
  summary: 'Vinkelen blir en egen avdeling nede: garderobe, soverom og bad på rekke. Huset kan brukes på ett plan senere. Stua blir som i dag.',
  changes: [
    'Som Bad C, men den delen av tilbygget som vender mot hagen blir soverom, og går 2,1 m forbi husveggen for å få lys fra hagen også.',
    'Rekkefølgen er stue → garderobe → soverom. Garderoben demper lyd, og har egen dør til badet.',
    'Badet nede har også dør fra gangen, så gjester slipper å gå gjennom soveromsdelen.',
    'Stua, terrassen og alle vinduer mot hagen er urørt.',
    'Trapp: i dagens bad, svinger to ganger (U) og kommer opp midt i huset. Oppe: bad, kontor, vaskerom og bod som i Bad C.',
    'Kjøkkenet åpnes 2,9 m mot spisestua. Ovnen der fjernes, pipa blir.',
    'Kjeller: graves ned ca. 45 cm til ca. 2,30 m, med drenering og membran. Kjellertrapp under hovedtrappa, dør fra gangen.',
    'Avveiing: ett soverom mer, men ingen større stue.',
    'Bjelke: som Bad C, men bare en vanlig dør mellom stua og tilbygget. Ny bjelke under ytterveggen i 2. etasje, der soverommet går ut i hagen.',
  ],
  house: build(extend(U_STAIR, {
    drop: ['A-stue', 'D-hage', 'stue-ny', 'n1-south'],
    removeWalls: ['n1-west'],
    addOpenings: {
      'w1-south': [beamed(door({ id: 'D-garderobe', from: 3500, width: 830, hinge: 'start', swing: -1 }))],
      'n1-ext-mid': [opening(door({ id: 'D-bad-garderobe', from: S0 + 1900, width: 800, hinge: 'end', swing: 1 }))],
    },
    addWalls: [
      gable('1', NBC, [
        window_({ id: 'V-bad-ny', from: 900, width: 1200, sill: 1100, height: 900 }),
        window_({ id: 'V-soverom-morgen', from: 5600, width: 1400, sill: 800, height: 1150 }),
      ]),
      prop(alongX('1', 'n1-garderobe', [BED, BED + 100], [S0, NBC], {
        openings: [door({ id: 'D-soverom', from: S0 + 200, width: 830, hinge: 'start', swing: 1 })],
      })),
    ],
    beams: [{ storey: '1', a: [S0, Y + OUT / 2], b: [NBC, Y + OUT / 2] }],
    wings: [wingB],
    rooms: [
      { ...keep('tv-stue', 'Stue'), label: [6700, 5300] as Pt },
      room('garderobe', '1', 'Garderobe', [S0 + 1500, 4100], 'laminate'),
      { ...room('soverom-1', '1', 'Soverom', [S0 + 1500, 7000], 'pine'), label: [S0 + 1500, 6200] as Pt },
    ],
  })),
}

// ---- C and D: straight out from the dormer, the terrace on the evening side ----

/** The spisestue gets the terrace: a door and a smaller window instead of today's window. */
const diningDoor: Spec[] = [
  opening(door({ id: 'D-spisestue', from: 900, width: 1000, hinge: 'start', swing: 1 })),
  opening(window_({ id: 'V-spisestue-ny', from: 2100, width: 1100, sill: 770, height: 1155 })),
]
const intoWing = beamed(door({ id: 'A-fløy', from: 3950, width: 2700, leaf: false }))

const wingC = wing('tverr', 'garden', [3600, FRONT], [6900, FRONT + 3800], gabled('y'), {
  '1': {
    k: [door({ id: 'D-fløy-terrasse', from: 8200, width: 1800, hinge: 'start', swing: 1 })],
    g: [window_({ id: 'V-fløy-hage', from: 4250, width: 2000, sill: 300, height: 1800 })],
    b: [window_({ id: 'V-fløy-morgen', from: 8600, width: 1200, sill: 800, height: 1150 })],
  },
  '2': {
    g: [window_({ id: 'V-fløy-hage-2', from: 4370, width: 1770, sill: 460, height: 1550 })],
    k: [window_({ id: 'V-fløy-kveld-2', from: 8600, width: 1200, sill: 900, height: 950 })],
  },
})
const c: Variant = {
  id: 'vinkel-c',
  name: 'Vinkel C',
  title: 'T-form: arken blir en tverrfløy, trapp i badet',
  summary: 'Arken vokser rett ut i hagen som en fløy i to etasjer. Terrassen flytter til kveldssida, rett utenfor spisestua.',
  changes: [
    `Fløy på ca. ${inside(wingC)} m² i hver etasje, der arken er i dag. Oppe er det allerede full takhøyde der, så rommene henger naturlig sammen.`,
    'Terrassen flyttes til kveldssida: ca. 18 m² foran spisestua, med egen dør fra spisestua og skyvedør fra fløya. Kort vei fra kjøkkenet, og fløya gir lé.',
    'Nede: stua går ut i fløya, og beholder vinduet mot hagen på den andre sida. Lys fra alle kanter.',
    'Oppe: kontor i fløya, med utsikt over hagen og kveldssol. Loftstua mister arkvinduet og får to takvinduer mot hagen i stedet.',
    T.bath, T.smallBaths, T.kitchen, T.cellar,
    'Vurdert: fløy foran spisestua. Den ville tatt kveldssola fra terrassen.',
    'Bjelke: stue–fløy, loftstue–fløy, gang–repos, gang–stue og kontor–loftstue (trappa), kjøkken–spisestue, toalett–trappeåpning.',
  ],
  house: build(extend(BATH_STAIR, {
    noDormer: true,
    roofWindows: roofWindows('V-tak', 7250, 8350),
    removeWalls: ['w2-west-dormer'],
    removeOpenings: ['D-terrasse', 'V-spisestue'],
    addOpenings: { 'w1-west': [...diningDoor, intoWing] },
    addWalls: [prop(alongX('2', 'n2-west-mid', [Y, FRONT], [3700, 6800], {
      top: 'flat', openings: [beamed(door({ id: 'D-fløy-2', from: 4000, width: 830, hinge: 'start', swing: 1 }))],
    }))],
    wings: [wingC],
    terrace: { x: [-OUT, 3600], screen: false },
    rooms: [
      room('stue-ny', '1', 'Stue (fløy)', [5250, 9400], 'laminate'),
      room('kontor-ny', '2', 'Kontor', [5250, 9400], 'pine'),
      { ...keep('loftstue', 'Loftstue og trappegalleri'), label: [5700, 5600] as Pt },
    ],
  })),
}

const wingD = wing('tverr', 'garden', [3400, FRONT], [6950, FRONT + 4400], DECK, {
  '1': {
    k: [door({ id: 'D-fløy-terrasse', from: 8300, width: 2000, hinge: 'start', swing: 1 })],
    g: [window_({ id: 'V-fløy-hage', from: 3950, width: 2450, sill: 300, height: 1800 })],
    b: [window_({ id: 'V-fløy-morgen', from: 8800, width: 1400, sill: 800, height: 1150 })],
  },
})
const d: Variant = {
  id: 'vinkel-d',
  name: 'Vinkel D',
  title: 'T-form: lav fløy med takterrasse fra arken',
  summary: 'Fløya er lav, og taket blir en terrasse med dør fra arken i loftstua: sol hele dagen og kvelden, og alle når den uten å gå gjennom et soverom.',
  changes: [
    `Fløy på ca. ${inside(wingD)} m² i én etasje under arken, med takterrasse på ca. 14 m² oppå. Arkvinduet blir dør, like bredt som i dag.`,
    'Takterrassen vender mot sola midt på dagen og kvelden (den dere valgte bort på badegavlen, fikk bare morgensol).',
    'Nede: stua flytter ut i fløya. Den innerste delen av TV-stua, bak trappa, blir et stille kontor på ca. 11 m² som beholder hagevinduet.',
    'Terrassen på bakken flyttes til kveldssida foran spisestua, med dør derfra.',
    T.hall, T.bigBath, T.kitchen, T.cellar,
    'Åpent: flatt tak over oppvarmet rom må bygges tett og isoleres godt. Det er det som koster ved takterrasse.',
    'Bjelke: stue–fløy, kjøkken–spisestue, gang–stue og gang–loftstue (trappa), toalett–kontor.',
  ],
  house: build(extend(HALL_STAIR, {
    removeOpenings: ['D-terrasse', 'V-spisestue', 'V-ark'],
    addOpenings: {
      'w1-west': [...diningDoor, intoWing],
      'w2-west-dormer': [opening(door({ id: 'D-takterrasse', from: 4300, width: 1770, hinge: 'start', swing: 1 }))],
    },
    addWalls: [prop({
      id: 'n1-kontor', storey: '1', a: [ST.x1 + 50, STY1 + 100], b: [ST.x1 + 50, Y], thickness: 100, top: 'flat',
      openings: [{ id: 'D-kontor', type: 'door', at: 300, width: 830, sill: 0, height: 2030, hinge: 'start', swing: -1, widthSource: 'proposed', placeSource: 'proposed' }],
    })],
    wings: [wingD],
    basementStair: { ...HALL_STAIR.basementStair!, labelAt: [5250, 5250] },
    terrace: { x: [-OUT, 3400], depth: 4400, screen: false },
    rooms: [
      { ...keep('tv-stue', 'Stue'), label: [5150, 6200] as Pt },
      { ...room('kontor-ny', '1', 'Kontor', [8200, 5200], 'laminate') },
      room('stue-ny', '1', 'Stue (fløy)', [5180, 9800], 'laminate'),
    ],
  })),
}

export const VINKEL: Variant[] = [a, b, c, d]
