import { asIs } from './asis'
import { furniture } from './furniture'
import type { House } from './types'

export const house: House = { ...asIs, items: furniture }
