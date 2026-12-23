import type { House } from '../house/types'

// The plan's side names in code (north, south, east, west) are the model's own, kept from the start.
// The real compass comes from `site.entrance`: the bearing the front door faces, looking out.
// On the plan, -y points out of the front door, +x towards the bath gable; compass bearings turn
// the same way as the plan does on screen (x right, y down), clockwise.

const RAD = Math.PI / 180

/** Compass bearing (degrees) of a direction on the plan. */
export function bearingOf(h: House, dx: number, dy: number): number {
  return (((h.site.entrance + Math.atan2(dx, -dy) / RAD) % 360) + 360) % 360
}

/** Unit direction on the plan for a compass bearing. */
export function planDir(h: House, bearing: number): [number, number] {
  const a = (bearing - h.site.entrance) * RAD
  return [Math.sin(a), -Math.cos(a)]
}

/** Screen angle (degrees, SVG rotate) that turns an arrow drawn pointing to -x so it points north. */
export function northRotation(h: House): number {
  const [x, y] = planDir(h, 0)
  return Math.atan2(y, x) / RAD - 180
}

const SHORT = ['N', 'NNØ', 'NØ', 'ØNØ', 'Ø', 'ØSØ', 'SØ', 'SSØ', 'S', 'SSV', 'SV', 'VSV', 'V', 'VNV', 'NV', 'NNV']
const LONG = [
  'nord', 'nord-nordøst', 'nordøst', 'øst-nordøst', 'øst', 'øst-sørøst', 'sørøst', 'sør-sørøst',
  'sør', 'sør-sørvest', 'sørvest', 'vest-sørvest', 'vest', 'vest-nordvest', 'nordvest', 'nord-nordvest',
]
const index = (deg: number) => Math.round((((deg % 360) + 360) % 360) / 22.5) % 16

/** 'NNØ' etc. */
export const compassShort = (deg: number) => SHORT[index(deg)]
/** 'nord-nordøst' etc. */
export const compassLong = (deg: number) => LONG[index(deg)]

/** Which way each side of the house faces. */
export function facing(h: House) {
  return {
    entrance: bearingOf(h, 0, -1),
    garden: bearingOf(h, 0, 1),
    /** The gable at large x: the bath gable, where proposals A and B build on. */
    bathGable: bearingOf(h, 1, 0),
    kitchenGable: bearingOf(h, -1, 0),
  }
}
