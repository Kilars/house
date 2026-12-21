// The house is described in millimetres.
// Plan axes: x runs north -> south, y runs east (entrance) -> west (garden).
// The origin is the inside corner of the outer walls, north-east.
// Heights are relative to the floor of the storey.

export type Pt = [number, number]
export type StoreyId = '1' | '2'

/** Where a value comes from. Estimates are read from video and replaced when measured. */
export type Source = 'measured' | 'estimated'

export interface Opening {
  id: string
  type: 'door' | 'window'
  /** Distance from wall start (a) to the opening, along the wall. */
  at: number
  width: number
  sill: number
  height: number
  widthSource: Source
  placeSource: Source
  /** Doors: which end of the opening the hinge is at, and which side of the wall it opens to. */
  hinge?: 'start' | 'end'
  swing?: 1 | -1
  frame?: 'white' | 'grey'
}

/** Straight wall along its centre line. Side +1 is to the right when walking a -> b on the drawing. */
export interface Wall {
  id: string
  storey: StoreyId
  a: Pt
  b: Pt
  thickness: number
  openings: Opening[]
  /** Set for outer walls: the side that faces outdoors. */
  outside?: 1 | -1
  /** Upper floor: 'roof' follows the sloped ceiling, 'flat' goes to full height. */
  top: 'roof' | 'flat'
}

/** Something solid standing in a room, such as the chimney. */
export interface Solid {
  id: string
  storey: StoreyId
  name: string
  min: Pt
  max: Pt
}

export interface Slope {
  side: 'east' | 'west'
  /** Height at the low wall, and horizontal distance until the ceiling is flat. */
  low: number
  run: number
  /** Limits the slope to a part of the room (loftstue, beside the dormer). */
  x?: [number, number]
}

/** A room is found from the walls around `seed`. Only facts the walls can't give are stored. */
export interface Room {
  id: string
  storey: StoreyId
  name: string
  seed: Pt
  height: number
  slopes: Slope[]
  floor: 'laminate' | 'tile' | 'pine' | 'bath' | 'dark'
}

export interface Item {
  id: string
  storey: StoreyId
  name: string
  kind: 'box' | 'table' | 'chair' | 'bed' | 'sofa' | 'round'
  min: Pt
  max: Pt
  height: number
  color: string
  /** Direction the back of a chair, sofa or bed points. */
  back?: 'n' | 's' | 'e' | 'w'
}

export interface Exterior {
  /** Heights relative to the ground floor. */
  ground: number
  claddingBottom: number
  upperFloor: number
  /** Structural roof: height above the sloped ceiling, and overhangs. */
  roofBuildUp: number
  pitch: number
  eaves: number
  gables: number
  dormer: { x: [number, number]; eave: number }
  chimney: { min: Pt; max: Pt; top: number }
  porch: { x: [number, number]; depth: number; floor: number; eave: number; ridge: number }
  terrace: { x: [number, number]; depth: number; floor: number }
}

export interface House {
  /** Inside faces of the outer walls. */
  inner: { x: number; y: number }
  outerWall: number
  storeyHeight: Record<StoreyId, number>
  /** Sloped ceiling of the whole upper floor. */
  ceiling: { low: number; flat: number; tan: number }
  walls: Wall[]
  solids: Solid[]
  rooms: Room[]
  items: Item[]
  exterior: Exterior
  stairs: Stairs
}

export interface Stairs {
  risers: number[]
  /** Tread depth at the inner and outer edge, bottom to top. */
  treads: [number, number][]
  outer: Pt[]
  inner: Pt[]
  hatch: Pt[]
}
