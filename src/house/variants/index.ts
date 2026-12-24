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
  { id: 'bad', name: 'Tilbygg bad', text: 'På badegavlen, i to etasjer med samme tak som huset.', variants: BAD },
  { id: 'hage', name: 'Tilbygg hage', text: 'En fløy ut i hagen, ved siden av terrassen.', variants: HAGE },
  { id: 'vinkel', name: 'Tilbygg vinkel', text: 'Andre L- og T-former rundt terrassen.', variants: VINKEL },
  { id: 'kjokken', name: 'Tilbygg kjøkken', text: 'På kjøkkengavlen, mot kveldssola. To har takterrasse.', variants: KJOKKEN },
  { id: 'inngang', name: 'Tilbygg inngang', text: 'Over inngangen, i stedet for bislaget. Hagesida er urørt.', variants: INNGANG },
]

export const VARIANTS: Variant[] = GROUPS.flatMap((g) => g.variants)
export const variantById = (id?: string) => VARIANTS.find((v) => v.id === id)
export const groupOf = (v: Variant) => GROUPS.find((g) => g.variants.includes(v))!
export const VARIANT_NOTES = COMMON
