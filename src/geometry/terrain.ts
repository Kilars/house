import type { House, Pt, Ramp } from '../house/types'

const smooth = (t: number) => {
  const k = Math.min(1, Math.max(0, t))
  return k * k * (3 - 2 * k)
}

/** Distance from a point to an axis-aligned rectangle (0 inside). */
const toRect = (x: number, y: number, [x0, y0]: Pt, [x1, y1]: Pt) =>
  Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1))

/** Ground height (mm) at plan point x, y. Level next to the house, porch and terrace; rising or falling away from them. */
export function groundAt(h: House, x: number, y: number): number {
  const { site, exterior: e, inner, outerWall: t } = h
  const front = inner.y + t
  const near = Math.min(
    toRect(x, y, [-t, -t], [inner.x + t, front]),
    ...(e.porch ? [toRect(x, y, [e.porch.x[0], -t - e.porch.depth - 400], [e.porch.x[1], -t])] : []),
    ...(e.platforms ?? []).map((p) => toRect(x, y, p.min, p.max)),
    toRect(x, y, [e.terrace.x[0] - e.terrace.steps.count * e.terrace.steps.run, front], [e.terrace.x[1], front + e.terrace.depth]),
    ...(h.wings ?? []).map((w) => toRect(x, y, w.min, w.max)),
  )
  const away = smooth((near - site.flat) / 2500)
  if (away === 0) return e.ground
  const side = (d: number, ramps: Ramp[]) => ramps.reduce((sum, r) => sum + r.rise * smooth((d - r.from) / r.over), 0)
  // Where two sides rise together (a corner), take the higher and only a little of the other,
  // so the top stays even instead of piling up.
  const blend = (a: number, b: number) => Math.max(a, b) + 0.25 * Math.min(a, b)
  const lift =
    blend(side(-t - y, site.rise.east) + side(y - front, site.rise.west),
      side(-t - x, site.rise.north) + side(x - inner.x - t, site.rise.south)) -
    (site.tilt * (y - inner.y / 2)) / 1000
  return e.ground + away * lift
}
