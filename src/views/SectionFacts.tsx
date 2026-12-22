import { useMemo } from 'react'
import { m } from '../format'
import { BASEMENT_HEIGHT, UPPER_FLOOR, section } from '../geometry/section'
import type { House } from '../house/types'

/** Side panel for the section: heights, and what is measured and what is not. */
export function SectionFacts({ house: h }: { house: House }) {
  const s = useMemo(() => section(h), [h])
  const ground = -h.exterior.ground
  return (
    <section className="facts">
      <h2>Snitt gjennom trappen</h2>
      <p className="note">Sett mot sør: inngangen til venstre, hagen til høyre.</p>
      <dl>
        {s.rooms.map((r) => (
          <div key={`${r.id}${r.y0}`}><dt>Takhøyde {r.name}</dt><dd>{m(r.height)}</dd></div>
        ))}
        <div><dt>Fri høyde over trappen</dt>{s.headroom.measured ? <dd>{m(s.headroom.clear)}</dd> : <dd className="est">ca. {m(s.headroom.clear)}</dd>}</div>
        <div><dt>Mønehøyde over terreng</dt><dd className="est">ca. {m(s.levels.ridge + ground)}</dd></div>
        <div><dt>Takfot over terreng</dt><dd className="est">ca. {m(s.levels.eave + ground)}</dd></div>
      </dl>
      <p className="note">
        Takhøyder, trinnhøyder, trappeåpningen og avstanden mellom etasjene er målt. Kjelleren er målt til {m(BASEMENT_HEIGHT)} høy.
        Etasjeskiller ({m(UPPER_FLOOR)}), tak, terreng, bislag og terrasse er anslått. Fri høyde over trappen er målt under
        skråtaket ved kanten av trappeåpningen (167 cm, 186 cm i nedre ende).
      </p>
    </section>
  )
}
