// Notebook values in mm (02-processed/measurements.md), used only to check the model.
// x = north-south, y = east-west.
export const measuredRooms: Record<string, { x: number; y: number }> = {
  'gang-1': { x: 2840, y: 3060 },
  bad: { x: 2630, y: 2940 },
  kjokken: { x: 3710, y: 3480 },
  spisestue: { x: 3770, y: 3590 },
  'tv-stue': { x: 5650, y: 3980 },
  'gang-2': { x: 2830, y: 3070 },
  toalett: { x: 2120, y: 1700 },
  gjesterom: { x: 3720, y: 3460 },
  hovedsoverom: { x: 3700, y: 3500 },
  kontor: { x: 2790, y: 3080 },
  loftstue: { x: 5750, y: 4000 },
}

export const measuredDoors: Record<string, number> = {
  D1: 830, D2: 830, D3: 850, D4: 750, D5: 840, D6: 840, D7: 850, D8: 830, D9: 700, D10: 730, D11: 820,
}

/** From step 8 to the ceiling of the upper hall. */
export const measuredStep8ToCeiling = 3180
