import type { House, Opening, Pt, StoreyId, Wall } from './types'

// The house as it stands, December 2026.
// Room sizes, heights, door widths, stairs and (from round 2) door and window placement, door heights,
// window heights and sills are measured (02-processed/measurements.md). Wall thickness and the exterior
// are estimated from video until 02-processed/open-questions.md is filled in.
// A placement is stored as the opening's start along its wall: corner + measured distance (see measured.ts).

export const X = 9570
export const Y = 7190
export const OUT = 200

export type OpeningSpec = Partial<Opening> & Pick<Opening, 'id' | 'width'> & { from: number }

export const door = (o: OpeningSpec): OpeningSpec & { type: 'door' } => ({ ...o, type: 'door' })
export const window_ = (o: OpeningSpec): OpeningSpec & { type: 'window' } => ({ ...o, type: 'window' })

function openings(start: number, specs: (OpeningSpec & { type: 'door' | 'window' })[]): Opening[] {
  return specs.map(({ from, ...o }) => ({
    at: from - start,
    sill: o.type === 'door' ? 0 : 900,
    height: o.type === 'door' ? 2030 : 1200,
    widthSource: 'measured',
    placeSource: 'measured',
    ...o,
  }))
}

interface WallExtra {
  outside?: 1 | -1
  top?: 'roof' | 'flat'
  openings?: (OpeningSpec & { type: 'door' | 'window' })[]
}

/** Wall running along x (north -> south) between faces y0 and y1. Side +1 is west. */
export function alongX(storey: StoreyId, id: string, [y0, y1]: Pt, [x0, x1]: Pt, e: WallExtra = {}): Wall {
  const y = (y0 + y1) / 2
  return {
    id, storey, a: [x0, y], b: [x1, y], thickness: y1 - y0, outside: e.outside,
    top: e.top ?? (storey === '1' ? 'flat' : 'roof'), openings: openings(x0, e.openings ?? []),
  }
}

/** Wall running along y (east -> west) between faces x0 and x1. Side +1 is north. */
export function alongY(storey: StoreyId, id: string, [x0, x1]: Pt, [y0, y1]: Pt, e: WallExtra = {}): Wall {
  const x = (x0 + x1) / 2
  return {
    id, storey, a: [x, y0], b: [x, y1], thickness: x1 - x0, outside: e.outside,
    top: e.top ?? (storey === '1' ? 'flat' : 'roof'), openings: openings(y0, e.openings ?? []),
  }
}

const ground: Wall[] = [
  alongY('1', 'w1-north', [-OUT, 0], [-OUT, Y + OUT], {
    outside: 1,
    openings: [window_({ id: 'V-kjokken', from: 1050, width: 1770, sill: 800, height: 1155 })],
  }),
  alongY('1', 'w1-south', [X, X + OUT], [-OUT, Y + OUT], { outside: -1 }),
  alongX('1', 'w1-east', [-OUT, 0], [0, X], {
    outside: -1,
    openings: [
      door({ id: 'D3', from: 4980, width: 850, height: 1900, hinge: 'start', swing: -1 }),
      window_({ id: 'V-bad', from: 7330, width: 1360, sill: 780, height: 1155 }),
    ],
  }),
  alongX('1', 'w1-west', [Y, Y + OUT], [0, X], {
    outside: 1,
    openings: [
      window_({ id: 'V-spisestue', from: 1020, width: 1770, sill: 770, height: 1155 }),
      door({ id: 'D-terrasse', from: 4940, width: 850, hinge: 'end', swing: 1, heightSource: 'estimated' }),
      window_({ id: 'V-tvstue', from: 7060, width: 1770, sill: 780, height: 1155 }),
    ],
  }),
  alongY('1', 'w1-kitchen-hall', [3710, 3830], [0, 3480], {
    openings: [door({ id: 'D2', from: 880, width: 830, height: 1940, hinge: 'start', swing: 1 })],
  }),
  alongX('1', 'w1-kitchen-dining', [3480, 3600], [0, 3920], {
    openings: [door({ id: 'D6', from: 1130, width: 840, height: 1940, hinge: 'start', swing: 1, leaf: false })],
  }),
  alongY('1', 'w1-dining-tv', [3770, 3920], [3600, Y], {
    openings: [door({ id: 'D5', from: 4790, width: 840, height: 1950, hinge: 'end', swing: 1 })],
  }),
  alongX('1', 'w1-hall-tv', [3060, 3210], [3830, X], {
    openings: [door({ id: 'D1', from: 4680, width: 830, height: 1950, hinge: 'end', swing: 1 })],
  }),
  // Fills the gap left by the shallower kitchen/dining wall, around the chimney.
  alongX('1', 'w1-chimney-infill', [3210, 3480], [3830, 3920]),
  // Basement door: 69 wide, 2.36 m from the entrance wall (measured). The short wall under the
  // stairs that holds it is placed by guess, just clear of D1.
  alongY('1', 'w1-basement', [5520, 5620], [2260, 3060], {
    openings: [door({ id: 'D-kjeller', from: 2360, width: 690, height: 1950, hinge: 'start', swing: 1, placeSource: 'estimated', heightSource: 'estimated' })],
  }),
  // About 21 cm: the D4 jamb is 25.6 deep with casings, against about 19.7 at walls modelled 15 (round 2 photos).
  alongY('1', 'w1-hall-bath', [6670, 6880], [0, 3060], {
    openings: [door({ id: 'D4', from: 170, width: 750, height: 1960, hinge: 'start', swing: -1 })],
  }),
  // The bathroom measures 6 x 12 cm less than what is left of the space: assumed built-out walls.
  alongY('1', 'w1-bath-lining-south', [9510, X], [0, 3060]),
  alongX('1', 'w1-bath-lining-west', [2940, 3060], [6880, 9510]),
]

const upper: Wall[] = [
  alongY('2', 'w2-north', [-OUT, 0], [-OUT, Y + OUT], {
    outside: 1,
    openings: [
      window_({ id: 'V-gjesterom', from: 1020, width: 1770, sill: 780, height: 1150 }),
      window_({ id: 'V-hovedsoverom', from: 4340, width: 1770, sill: 790, height: 1150 }),
    ],
  }),
  alongY('2', 'w2-south', [X, X + OUT], [-OUT, Y + OUT], {
    outside: -1,
    openings: [
      window_({ id: 'V-kontor', from: 910, width: 1770, sill: 730, height: 1160 }),
      window_({ id: 'V-loftstue', from: 4490, width: 1770, sill: 700, height: 1150 }),
    ],
  }),
  alongX('2', 'w2-east', [-OUT, 0], [0, X], { outside: -1 }),
  alongX('2', 'w2-west-n', [Y, Y + OUT], [0, 3700], { outside: 1 }),
  alongX('2', 'w2-west-dormer', [Y, Y + OUT], [3700, 6800], {
    outside: 1,
    top: 'flat',
    openings: [window_({ id: 'V-ark', from: 4300, width: 1770, sill: 460, height: 1550, frame: 'white' })],
  }),
  alongX('2', 'w2-west-s', [Y, Y + OUT], [6800, X], { outside: 1 }),
  alongY('2', 'w2-guest-loft', [3720, 3820], [3070, 3460]),
  alongY('2', 'w2-guest-hall', [3720, 3835], [0, 3070], {
    openings: [door({ id: 'D8', from: 900, width: 830, height: 1760, hinge: 'end', swing: 1 })],
  }),
  // 23 cm is what remains between the two measured rooms. Not explained yet.
  alongX('2', 'w2-guest-main', [3460, 3690], [0, 3700]),
  alongY('2', 'w2-main-loft', [3700, 3820], [3190, Y], {
    top: 'flat',
    openings: [door({ id: 'D10', from: 4880, width: 730, height: 1950, hinge: 'end', swing: 1 })],
  }),
  alongX('2', 'w2-hall-loft', [3070, 3190], [3820, 6780], {
    openings: [door({ id: 'D7', from: 4405, width: 850, height: 1950, hinge: 'start', swing: 1 })],
  }),
  alongX('2', 'w2-office-loft', [3080, 3190], [6780, X], {
    openings: [door({ id: 'D11', from: 7710, width: 820, height: 1950, hinge: 'end', swing: 1 })],
  }),
  alongY('2', 'w2-hall-office', [6665, 6780], [0, 3190]),
  alongY('2', 'w2-wc-hall', [4425, 4545], [0, 920]),
  alongX('2', 'w2-wc-stairs', [1700, 1790], [5240, 6665], {
    openings: [window_({ id: 'V-toalett', from: 5600, width: 550, sill: 1800, height: 400, frame: 'white', widthSource: 'estimated', placeSource: 'estimated', heightSource: 'estimated' })],
  }),
  {
    id: 'w2-wc-diagonal', storey: '2', a: [4511.5, 890], b: [5271.5, 1730], thickness: 90, top: 'roof',
    openings: [{
      id: 'D9', type: 'door', at: 216, width: 700, sill: 0, height: 1950, hinge: 'start', swing: -1,
      widthSource: 'measured', placeSource: 'estimated', heightSource: 'estimated',
    }],
  },
]

const west = (low: number, run: number, x?: [number, number]) => ({ side: 'west' as const, low, run, x })
const east = (low: number, run: number) => ({ side: 'east' as const, low, run })

export const asIs: House = {
  inner: { x: X, y: Y },
  outerWall: OUT,
  storeyHeight: { '1': 2380, '2': 2330 },
  ceiling: { low: 1450, flat: 2330, tan: Math.tan((35.5 * Math.PI) / 180) },
  walls: [...ground, ...upper],
  solids: [
    { id: 'pipe-1', storey: '1', name: 'Pipe', min: [3310, 3080], max: [3710, 3480] },
    { id: 'pipe-2', storey: '2', name: 'Pipe', min: [3320, 3060], max: [3720, 3460] },
    { id: 'kasse-gang', storey: '1', name: 'Kasse', min: [6370, 0], max: [6670, 160] },
    { id: 'tub-end', storey: '1', name: 'Vegg ved badekar', min: [8690, 900], max: [9510, 1140], height: 1950 },
  ],
  // The notebook marks S in the upper hall, on the loftstue wall by the stairs, and HS (main fuse, intake) in the office on
  // the bath gable, between the window and the corner. Places are read off the sketches; sizes and heights are guesses.
  services: [
    { id: 'sikringsskap', storey: '2', name: 'Sikringsskap', wall: 'w2-hall-loft', min: [5550, 2950], max: [5950, 3070], base: 1200, top: 1800 },
    { id: 'inntak', storey: '2', name: 'Strøminntak', wall: 'w2-south', outer: true, min: [X - 120, 2730], max: [X, 3030], base: 1200, top: 1700 },
  ],
  rooms: [
    { id: 'gang-1', storey: '1', name: 'Gang', seed: [4500, 2500], height: 2310, slopes: [], floor: 'laminate' },
    { id: 'bad', storey: '1', name: 'Bad', seed: [7500, 1800], height: 2300, slopes: [], floor: 'bath' },
    { id: 'kjokken', storey: '1', name: 'Kjøkken', seed: [1500, 1500], height: 2380, slopes: [], floor: 'laminate' },
    { id: 'spisestue', storey: '1', name: 'Spisestue', seed: [1500, 5500], height: 2380, slopes: [], floor: 'laminate' },
    { id: 'tv-stue', storey: '1', name: 'TV-stue', seed: [6500, 5500], height: 2350, slopes: [], floor: 'laminate' },
    { id: 'gang-2', storey: '2', name: 'Gang 2. etg', seed: [4200, 2500], height: 2330, slopes: [east(1450, 1240)], floor: 'tile' },
    { id: 'toalett', storey: '2', name: 'Toalett', seed: [6000, 800], height: 2340, slopes: [east(1410, 1250)], floor: 'bath' },
    { id: 'gjesterom', storey: '2', name: 'Gjesterom', seed: [1500, 1500], height: 2290, slopes: [east(1420, 1240)], floor: 'pine' },
    { id: 'hovedsoverom', storey: '2', name: 'Hovedsoverom', seed: [1500, 5500], height: 2290, slopes: [west(1440, 1100)], floor: 'pine' },
    { id: 'kontor', storey: '2', name: 'Kontor', seed: [8000, 1500], height: 2340, slopes: [east(1470, 1220)], floor: 'dark' },
    { id: 'loftstue', storey: '2', name: 'Loftstue', seed: [6500, 5000], height: 2310, slopes: [west(1500, 1290, [6650, X])], floor: 'tile' },
  ],
  items: [], // filled in by furniture.ts
  exterior: {
    ground: -800,
    claddingBottom: -300,
    upperFloor: 2620, // sum of the measured risers
    roofBuildUp: 300,
    pitch: 35.5,
    eaves: 450,
    gables: 400,
    dormer: { x: [3700, 6800], eave: 5200 },
    chimney: { min: [3310, 3070], max: [3710, 3470], top: 7650 },
    porch: {
      x: [3600, 7100], depth: 1850, floor: -120, eave: 2150, ridge: 3200,
      opening: [4800, 5900], steps: { depth: 650, run: 300, rise: 205 },
    },
    terrace: {
      x: [2500, 6750], depth: 4800, floor: -120,
      cut: { x: 1170, y: 820 }, steps: { count: 5, run: 275, rise: 132 },
    },
  },
  basement: { height: 1850 }, // the one basement value measured (185 cm, round 2)
  stairs: {
    risers: [230, 220, 220, 220, 220, 220, 220, 225, 220, 225, 190, 210],
    treads: [
      [180, 260], [200, 260], [230, 250], [180, 275], [160, 305], [100, 360],
      [65, 380], [70, 410], [90, 400], [190, 290], [230, 290],
    ],
    outer: [[6665, 960], [6665, 3060], [5280, 3060]],
    inner: [[5870, 960], [5870, 2260], [5280, 2260]],
    // Opening measured 140 x 123; placed against the south and west walls of the upper hall.
    hatch: [[5265, 1840], [6665, 1840], [6665, 3070], [5265, 3070]],
    rail: [[[5280, 1830], [5280, 2260]]],
    // The ceiling over the lower flight slopes up to the opening: 167 down to the step at its top, 186 at its bottom.
    soffit: { top: 1670, bottom: 1860 },
  },
  // From the owner and the exterior video; all estimates.
  site: {
    // The front door faces north-north-east (owner, by compass, 2026-12-24). So the garden faces
    // south-south-west, the bath gable east-south-east and the kitchen gable west-north-west.
    entrance: 22.5,
    // From the owner's terrain video (2026-12-23), read by eye; nothing here is measured.
    // Entrance side: the gravel is nearly level (a spirit level on it reads about 1-2 %), falling
    // gently towards the house; the clear rise starts beyond the gravel, up the bank with the young
    // tree towards the outbuilding. South: the lawn climbs gently towards the hedge. North and west about level.
    rise: {
      east: [{ rise: 120, from: 0, over: 6000 }, { rise: 900, from: 5500, over: 6500 }],
      south: [{ rise: 450, from: 1500, over: 9000 }],
      north: [],
      west: [],
    },
    tilt: 12,
    flat: 700,
    surfaces: [
      // Wheel tracks and gravel in front of the entrance, from the north-east corner to the porch.
      { id: 'grus', kind: 'gravel', outline: [[-9000, -700], [3400, -700], [3400, -2600], [7400, -2600], [7400, -4300], [-9000, -5600]] },
      // Round covered pond ringed with stones, a few metres out from the kitchen gable.
      { id: 'dam', kind: 'pond', at: [-4200, 2300], radius: 1300, ring: 350 },
    ],
  },
  // Tree position, trunk and hedge distances measured (round 2); heights, crown and widths are guesses from the video.
  garden: [
    // Large deciduous tree off the south-east corner: trunk 3.45 m south of the south gable and 2.1 m
    // east of the entrance wall line (to the trunk; centre is half a trunk further). Trunk forks low.
    { id: 'tre', kind: 'tree', at: [9770 + 3450 + 325, -200 - 2100 - 325], trunk: 650, height: 13000, crown: 5000, fork: 2500 },
    // Clipped hedge in an L, its face 10 m from the house (path is the centreline). The south leg starts
    // 1.2 m east of the south-west house corner, then the hedge runs west and along the garden (west) side.
    { id: 'hekk', kind: 'hedge', path: [[X + OUT + 10000 + 500, Y + OUT - 1200], [X + OUT + 10000 + 500, Y + OUT + 10000 + 500], [500, Y + OUT + 10000 + 500]], width: 1000, height: 3000 },
    // Big shrub in front of the north gable, towards the heat pump; its stubby back reaches about 4 m.
    { id: 'busk', kind: 'bush', at: [-1900, 5000], radius: 1600, height: 4000 },
  ],
}
