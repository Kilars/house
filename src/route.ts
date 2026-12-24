import { useSyncExternalStore } from 'react'
import type { StoreyId } from './house/types'

/** The whole view state lives in the URL, so any view can be shared as a link. */
export interface Route {
  view: '3d' | 'plan' | 'snitt'
  /** 'all' shows the complete house, only in 3D. The ground floor unless the URL says otherwise. */
  storey: StoreyId | 'all'
  room?: string
  interior: boolean
  /** Plan drawn as a technical drawing instead of the friendly default. */
  technical: boolean
  /** A proposal (forslag) instead of the house as it stands. */
  variant?: string
}

export function parse(hash: string): Route {
  const [path, query] = hash.replace(/^#\/?/, '').split('?')
  const [view, storey, room] = path.split('/')
  const isPlan = view === 'plan'
  return {
    view: isPlan ? 'plan' : view === 'snitt' ? 'snitt' : '3d',
    storey: storey === '2' ? '2' : storey === 'all' && !isPlan ? 'all' : '1',
    room: isPlan && room ? room : undefined,
    interior: new URLSearchParams(query).has('interior'),
    technical: new URLSearchParams(query).has('teknisk'),
    variant: new URLSearchParams(query).get('forslag') ?? undefined,
  }
}

export function href(r: Route): string {
  const forslag = r.variant ? `forslag=${r.variant}` : ''
  // The section shows both floors, but keeps the chosen one for the way back.
  if (r.view === 'snitt') return `#/snitt/${r.storey}${forslag ? `?${forslag}` : ''}`
  const storey = r.view === 'plan' && r.storey === 'all' ? '1' : r.storey
  const room = r.view === 'plan' && r.room ? `/${r.room}` : ''
  const query = [forslag, r.interior && 'interior', r.view === 'plan' && r.technical && 'teknisk'].filter(Boolean).join('&')
  return `#/${r.view}/${storey}${room}${query ? `?${query}` : ''}`
}

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

export function useRoute(): [Route, (change: Partial<Route>) => void] {
  const route = parse(useSyncExternalStore(subscribe, () => window.location.hash))
  return [route, (change) => { window.location.hash = href({ ...route, ...change }) }]
}
