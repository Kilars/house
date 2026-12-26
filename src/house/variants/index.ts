import { mustMove } from '../../geometry/services'
import { BAD } from './bad'
import { COMMON, type Variant } from './build'
import { HAGE } from './hage'
import { INNGANG } from './inngang'
import { KJOKKEN } from './kjokken'
import { VINKEL } from './vinkel'

export type { Variant }

/** A place to build on. Inside a group the proposals share the footprint and differ in the stair and the key rooms. */
export interface Group {
  id: string
  name: string
  text: string
  variants: Variant[]
}

export const GROUPS: Group[] = [
  { id: 'bad', name: 'Tilbygg bad', text: 'På badegavlen, 5 m ut i to etasjer med samme tak som huset.', variants: BAD },
  { id: 'hage', name: 'Tilbygg hage', text: 'En bred fløy 5 m ut i hagen, i to etasjer, ved siden av terrassen.', variants: HAGE },
  { id: 'vinkel', name: 'Tilbygg vinkel', text: 'Rundt hjørnet: badegavlen og hagen, i to etasjer rundt terrassen.', variants: VINKEL },
  { id: 'kjokken', name: 'Tilbygg kjøkken', text: 'På kjøkkengavlen, mot kveldssola og låven.', variants: KJOKKEN },
  { id: 'inngang', name: 'Tilbygg inngang', text: 'Over inngangen, i stedet for bislaget. Lite, og tenkt sammen med et større tilbygg.', variants: INNGANG },
]

/** What happens to the fuse box and the power intake, worked out from the plan. */
function power({ house }: Variant): string {
  const [stay, move]: string[][] = [[], []]
  for (const s of house.services) {
    const why = mustMove(house, s)
    if (why) move.push(`${s.name.toLowerCase()}et må flyttes (${why})`)
    else stay.push(`${s.name.toLowerCase()}et kan bli der det er`)
  }
  return `Strøm: ${[...move, ...stay].join(', og ')}.${move.length ? ' Ny plass avklares med elektriker og nettselskap.' : ''}`
}
for (const v of GROUPS.flatMap((g) => g.variants)) v.changes.push(power(v))

export const VARIANTS: Variant[] = GROUPS.flatMap((g) => g.variants)
export const variantById = (id?: string) => VARIANTS.find((v) => v.id === id)
export const groupOf = (v: Variant) => GROUPS.find((g) => g.variants.includes(v))!
export const VARIANT_NOTES = COMMON
