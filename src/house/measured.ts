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

/**
 * Round 2 form (02-processed/measurements.md): each opening's start along its wall, worked out as
 * corner + distance to the frame (minus the width when measured from the far end), with height and sill.
 * The comment gives the corner the distance was taken from.
 */
export const measuredOpenings: Record<string, { start: number; height?: number; sill?: number }> = {
  D1: { start: 3830 + 850, height: 1950 }, // Gang NW
  D2: { start: 3060 - 1350 - 830, height: 1940 }, // Gang NW
  D3: { start: 6370 - 540 - 850, height: 1900 }, // Gang SE, from the face of the box in the corner
  D4: { start: 3060 - 2140 - 750, height: 1960 }, // Gang, far (west) end of the bathroom wall
  D5: { start: 7190 - 1560 - 840, height: 1950 }, // Spisestue, west end of the wall to TV-stue
  D6: { start: 1130, height: 1940 }, // Kjøkken NW
  'D-terrasse': { start: 3920 + 1020 }, // TV-stue NW
  D7: { start: 3835 + 570, height: 1950 }, // Gang 2 NW
  D8: { start: 3070 - 1340 - 830, height: 1760 }, // Gang 2 NW
  D10: { start: 7190 - 1580 - 730, height: 1950 }, // Loftstue NW
  D11: { start: 9570 - 1040 - 820, height: 1950 }, // Loftstue, south end of the wall to Kontor
  'V-kjokken': { start: 3480 - 660 - 1770, height: 1155, sill: 800 }, // Kjøkken NW
  'V-spisestue': { start: 3770 - 980 - 1770, height: 1155, sill: 770 }, // Spisestue SW
  'V-tvstue': { start: 3920 + 3140, height: 1155, sill: 780 }, // TV-stue NW
  'V-bad': { start: 9510 - 820 - 1360, height: 1155, sill: 780 }, // Bad SE
  'V-gjesterom': { start: 1020, height: 1150, sill: 780 }, // Gjesterom NE
  'V-hovedsoverom': { start: 7190 - 1080 - 1770, height: 1150, sill: 790 }, // Hovedsoverom NW
  'V-kontor': { start: 3080 - 400 - 1770, height: 1160, sill: 730 }, // Kontor, west end of the gable
  'V-loftstue': { start: 3190 + 1300, height: 1150, sill: 700 }, // Loftstue SE
  'V-ark': { start: 3820 + 480, height: 1550, sill: 460 }, // Loftstue NW
}

/** Wall between D7 and D11 in the loftstue, measured on its own: a check on both placements. */
export const measuredWallD7D11 = 2450
