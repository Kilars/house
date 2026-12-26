// The house is described in millimetres.
// Plan axes: x runs north -> south, y runs east (entrance) -> west (garden).
// The origin is the inside corner of the outer walls, north-east.
// Heights are relative to the floor of the storey.

export type Pt = [number, number]
export type StoreyId = '1' | '2'

/** Where a value comes from. Estimates are read from video and replaced when measured. */
export type Source = 'measured' | 'estimated' | 'proposed'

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
  /** Height and sill. Measured unless marked. */
  heightSource?: Source
  /** Doors: which end of the opening the hinge is at, and which side of the wall it opens to. */
  hinge?: 'start' | 'end'
  swing?: 1 | -1
  /** Doorway where the door itself has been taken off. */
  leaf?: false
  frame?: 'white' | 'grey'
  /** A new opening in a load-bearing wall (all walls count as load-bearing): needs a beam. */
  beam?: true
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
  /** Proposals: the wing this wall belongs to. Upstairs its top follows the roof of that wing. */
  wing?: string
}

/** Something solid standing in a room, such as the chimney. */
export interface Solid {
  id: string
  storey: StoreyId
  name: string
  min: Pt
  max: Pt
  /** Only when it stops below the ceiling. */
  height?: number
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
  /** Where its name goes on the plans, when the middle is taken (stairs, a corner). */
  label?: Pt
  floor: 'laminate' | 'tile' | 'pine' | 'bath' | 'dark'
}

/** An electrical cabinet on a wall. The room and wall are from the notebook, the exact place and size are estimated. */
export interface Service {
  id: 'sikringsskap' | 'inntak'
  storey: StoreyId
  name: string
  /** The wall it hangs on. */
  wall: string
  /** It needs an outer wall, because the supply comes in there. */
  outer?: true
  min: Pt
  max: Pt
  /** Underside and top above the floor. */
  base: number
  top: number
}

export interface Item {
  id: string
  storey: StoreyId
  name: string
  kind: 'box' | 'table' | 'chair' | 'bed' | 'sofa' | 'round'
  min: Pt
  max: Pt
  /** Top and, for wall-hung items, underside above the floor. */
  height: number
  base?: number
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
  /** Left out when a proposal builds a wing in its place. */
  dormer?: { x: [number, number]; eave: number }
  chimney?: { min: Pt; max: Pt; top: number }
  /** The steps are cut into the porch floor, inside the opening. Left out when a proposal builds in its place. */
  porch?: {
    x: [number, number]; depth: number; floor: number; eave: number; ridge: number
    opening: [number, number]; steps: { depth: number; run: number; rise: number }
  }
  /** `cut` is taken off the north-west corner; the stairs leave at a right angle to that edge. */
  terrace: {
    x: [number, number]; depth: number; floor: number
    cut: { x: number; y: number }; steps: { count: number; run: number; rise: number }
    /** The privacy screen towards the bath gable; false when a wing stands there. */
    screen?: false
  }
  /** Proposals: windows in the main roof, as they lie on the plan. */
  roofWindows?: { id: string; x: [number, number]; y: [number, number] }[]
  /** Proposals: landings, outdoor steps and canopies. */
  platforms?: Platform[]
}

/** A flat box outdoors: from the ground up to `top`, or only `thick` when it hangs free (open steps, a canopy). */
export interface Platform {
  min: Pt
  max: Pt
  top: number
  thick?: number
  kind: 'deck' | 'step' | 'canopy'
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
  /** Fuse box and power intake, where they are today. In a proposal `mustMove` says if they can stay. */
  services: Service[]
  rooms: Room[]
  items: Item[]
  exterior: Exterior
  stairs: Stairs
  /** Clear height of the basement, and what a variant does to reach it. */
  basement: { height: number; change?: string }
  /** Proposals: the part built on to the south, from the inside face of the old gable to the new one. */
  extension?: Extension
  /** Proposals: a new stair down to the basement, drawn on the ground-floor plan. */
  basementStair?: BasementStair
  /** Proposals: a beam in the ceiling where a load-bearing wall was taken out. */
  beams?: Beam[]
  /** Proposals: wings built on to any side, each with its own roof. Their walls are in `walls`. */
  wings?: Wing[]
  /** Trees and shrubs around the house, standing on the ground. */
  garden: Plant[]
  site: Site
}

/**
 * A wing: `min`/`max` are the outer faces of its walls on the plan, one of them flush with an outer wall of the house.
 * Roof heights are above the ground floor, at the top of the structure. 'pent' falls towards `falls`; 'gable' has its
 * ridge along `ridge`; 'flat' can carry a roof terrace (`deck`).
 */
export interface Wing {
  id: string
  min: Pt
  max: Pt
  /** One storey unless said otherwise. */
  storeys?: StoreyId[]
  roof:
    | { kind: 'pent'; falls: 'x-' | 'x+' | 'y-' | 'y+'; low: number; high: number }
    | { kind: 'gable'; ridge: 'x' | 'y'; eave: number; pitch: number }
    | { kind: 'flat'; top: number; deck?: true }
}

export interface Beam {
  storey: StoreyId
  a: Pt
  b: Pt
}

export interface Extension {
  /** Inside faces of the old and the new gable (plan x). */
  from: number
  to: number
  /** Storeys it has. Without '2' its roof is a terrace (or a sedum roof) and the old upper gable stays an outer wall. */
  storeys: StoreyId[]
  roof?: 'terrace' | 'sedum'
}

export interface BasementStair {
  /** Footprint, plan mm. */
  outline: Pt[]
  /** Unit vector pointing down the stair. */
  down: Pt
  steps: number
  /** Outdoors, in a pit beside the house; otherwise inside, under the main stair. */
  outside: boolean
  label: string
  /** Where the label goes, when the default (beyond the top end) would sit on something. */
  labelAt?: Pt
}

/** The ground around the house. Heights are added to `exterior.ground`, in mm. */
export interface Site {
  /** Compass bearing the front door faces, looking out (degrees). The plan's north/south names are the model's own. */
  entrance: number
  /** How the ground rises away from each outer wall: ramps that add up, each starting some distance out. */
  rise: Record<'north' | 'south' | 'east' | 'west', Ramp[]>
  /** Fall across the whole lawn towards the west, in mm per m. */
  tilt: number
  /** The ground is level this close to the house, porch and terrace. */
  flat: number
  surfaces: Surface[]
}

/** A rise of `rise` mm, starting `from` mm out from the wall and eased in over `over` mm. */
export interface Ramp {
  rise: number
  from: number
  over: number
}

export type Surface =
  | { id: string; kind: 'gravel'; outline: Pt[] }
  /** Covered pond with a ring of stones. */
  | { id: string; kind: 'pond'; at: Pt; radius: number; ring: number }

/** Positions in plan mm (outside the walls is negative or beyond `inner`). Bare winter shapes. */
export type Plant =
  | { id: string; kind: 'tree'; at: Pt; trunk: number; height: number; crown: number; fork: number }
  | { id: string; kind: 'bush'; at: Pt; radius: number; height: number }
  | { id: string; kind: 'hedge'; path: Pt[]; width: number; height: number }

export interface Stairs {
  risers: number[]
  /** Tread depth at the inner and outer edge, bottom to top. */
  treads: [number, number][]
  outer: Pt[]
  inner: Pt[]
  hatch: Pt[]
  /** Railings around the opening upstairs, as polylines. */
  rail?: Pt[][]
  /** Sloped ceiling under the edge of the opening: measured clearance down to the step below, at its top and bottom end. */
  soffit?: { top: number; bottom: number }
  /** Plan x of the section through the stairs; by default the middle of the first flight. */
  cut?: number
}
