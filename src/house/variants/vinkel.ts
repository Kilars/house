import { alongX, alongY, asIs, door, OUT, window_, X, Y } from '../asis'
import type { Pt } from '../types'
import { build, extend, gabled, inside, keep, levelEave, m1, opening, prop, REACH, room, S0, wing, type Variant } from './build'
import { L_STAIR, NBC } from './bad'

// Tilbygg vinkel: the extension on the bath gable (Bad B) carried round the corner into the garden, in two storeys.

const FRONT = Y + OUT
const TERRACE = asIs.exterior.terrace

// ---- A: the living room as an L round a sunny court, the main bedroom over it ----

const W = { x0: X, x1: NBC + OUT }
const PASS = S0 + 1100 // upstairs, a passage along the old gable leads to the bedroom in the wing
const wingA = wing('vinkel', 'garden', [W.x0, FRONT], [W.x1, FRONT + REACH], gabled('y', levelEave(W.x1 - W.x0)), {
  '1': {
    k: [door({ id: 'D-vinkel-terrasse', from: 8300, width: 2400, hinge: 'start', swing: 1 })],
    g: [window_({ id: 'V-vinkel-hage', from: 10770, width: 2800, sill: 300, height: 1800 })],
    b: [window_({ id: 'V-vinkel-morgen', from: 9200, width: 1400, sill: 800, height: 1150 })],
  },
  '2': {
    g: [window_({ id: 'V-vinkel-hage-2', from: 11285, width: 1770, sill: 700, height: 1150 })],
    k: [window_({ id: 'V-vinkel-kveld-2', from: 9500, width: 1400, sill: 900, height: 950 })],
  },
})
const a: Variant = {
  id: 'vinkel-a',
  name: 'Vinkel A',
  title: 'Stue i vinkel rundt terrassen, L-trapp i badet',
  summary: 'Tilbygget på badegavlen (som Bad B) fortsetter rundt hjørnet og ut i hagen, i to etasjer. Huset blir en L rundt en lun terrasse, med stua i vinkelen og hovedsoverommet over.',
  changes: [
    `Som Bad B, pluss en fløy på ca. ${inside(wingA)} m² i hver etasje, ${m1(W.x1 - W.x0)} m bred og ${m1(REACH)} m ut i hagen, med samme takvinkel og mønehøyde som huset. Terrassen fyller vinkelen, åpen mot kveldssola.`,
    'Med så mye plass mot hagen bør rommene bytte roller: kjøkkenet får hele spisestua, bordet flytter til dagens TV-stue (ved ovnen, midt i huset), og stua blir vinkelen med utgang til terrassen.',
    'Stua er en blindvei: ingen går gjennom sofagruppa for å komme til noe annet. Den innerste delen kan stenges av som TV-rom.',
    'Trapp: i dagens bad, svinger én gang (L). Nede i tilbygget: bad og gjesterom/kontor, ca. 7 m² hver.',
    'Oppe: hovedsoverom i fløya med kveldssol, og et soverom med garderobe i tilbygget. En gang langs gamle gavl fører til begge. Dagens hovedsoverom blir kontor, og det gamle toalettet vaskerom og bod.',
    'Kjøkkenet åpnes 2,9 m mot spisestua. Ovnen der fjernes, pipa blir.',
    'Kjeller: graves ned ca. 45 cm til ca. 2,30 m, med drenering og membran. Kjellertrapp under hovedtrappa.',
    'Det store treet ved hjørnet må bort.',
    'Avveiing: klart størst av alle forslagene, og dyrest. Gangen oppe har ikke eget vindu; glass i dørene låner lys.',
    'Bjelke: som Bad B. Åpningen til fløya (3,6 m) ligger i ny vegg.',
  ],
  house: build(extend(L_STAIR, {
    drop: ['D-hage', 'V-stue-hage'],
    removeWalls: ['n2-west'],
    addOpenings: { 'n1-west': [opening(door({ id: 'A-vinkel', from: S0 + 600, width: 3600, leaf: false }))] },
    addWalls: [
      prop(alongX('2', 'n2-vinkel', [Y, FRONT], [X, NBC], {
        top: 'flat', openings: [door({ id: 'D-fløy-2', from: S0 + 135, width: 830, hinge: 'start', swing: 1 })],
      })),
      prop(alongY('2', 'n2-gang-soverom', [PASS, PASS + 100], [3160, Y], {
        top: 'flat', openings: [door({ id: 'D-soverom-2', from: 5000, width: 830, hinge: 'start', swing: -1 })],
      })),
    ],
    wings: [wingA],
    terrace: { x: [TERRACE.x[0], X], screen: false },
    rooms: [
      { ...keep('spisestue', 'Kjøkken mot hagen') },
      { ...keep('tv-stue', 'Spisestue'), label: [6700, 5400] as Pt },
      room('stue-ny', '1', 'Stue', [S0 + 2400, 5200], 'laminate'),
      room('stue-vinkel', '1', 'Stue mot terrassen', [S0 + 2400, 9800], 'laminate'),
      room('gang-ny', '2', 'Gang', [S0 + 550, 4700], 'pine'),
      room('soverom-ny', '2', 'Soverom', [S0 + 3000, 5200], 'pine'),
      room('soverom-fløy', '2', 'Hovedsoverom', [S0 + 2400, 9800], 'pine'),
    ],
  })),
}

export const VINKEL: Variant[] = [a]
