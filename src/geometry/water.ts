import type { House, Pt, StoreyId } from '../house/types'

/** Fixtures that need water and a drain, by the names in furniture.ts. */
const NEEDS_WATER = /^(Oppvaskbenk|Badekar|Vaskemaskin|Servant|WC|Dusj)$/

export interface WaterPoint { id: string; name: string; at: Pt }

/**
 * Where water and drains are needed today: the middle of each fixture, placed from the interior video. Not for proposals,
 * which draw only part of their fixtures. The pipes between them are not known.
 */
export function waterPoints(h: House, storey: StoreyId): WaterPoint[] {
  if (h.extension || h.wings?.length) return []
  return h.items.filter((i) => i.storey === storey && NEEDS_WATER.test(i.name)).map((i) => ({
    id: i.id, name: i.name === 'Oppvaskbenk' ? 'Oppvask' : i.name, at: [(i.min[0] + i.max[0]) / 2, (i.min[1] + i.max[1]) / 2],
  }))
}

/** The measured box in the corner of the hall, right under the upstairs toilet: most likely its waste pipe. */
export const pipeBox = (h: House, storey: StoreyId) => h.solids.find((s) => s.id === 'kasse-gang' && s.storey === storey)
