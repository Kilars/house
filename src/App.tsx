import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { cm, m2 } from './format'
import { findRooms, type RoomShape } from './geometry/rooms'
import { house } from './house'
import type { House, StoreyId } from './house/types'
import { GROUPS, groupOf, VARIANT_NOTES, variantById, type Variant } from './house/variants'
import { downloadDxf, downloadPdf } from './export'
import { useRoute } from './route'
import { Plan, roomOpenings } from './views/Plan'
import { PlanNice } from './views/PlanNice'
import { SectionFacts } from './views/SectionFacts'
import { SectionView } from './views/SectionView'

const House3D = lazy(() => import('./views/House3D'))

const STOREYS: { id: StoreyId; name: string }[] = [{ id: '2', name: '2. etasje' }, { id: '1', name: '1. etasje' }]

function Choice<T extends string>(props: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="choice" role="group" aria-label={props.label}>
      {props.options.map(([id, name]) => (
        <button key={id} type="button" aria-pressed={props.value === id} onClick={() => props.onChange(id)}>{name}</button>
      ))}
    </div>
  )
}

/** The hamburger menu: the house as it stands, or one of the proposals, in a section for each place to build on. */
function VariantMenu({ current, onPick }: { current?: Variant; onPick: (id?: string) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false) }
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', close)
    return () => { window.removeEventListener('pointerdown', close); window.removeEventListener('keydown', close) }
  }, [open])
  const pick = (id?: string) => { setOpen(false); onPick(id) }
  return (
    <div className="menu" ref={ref}>
      <button type="button" className="menu-button" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}>
        <span className="burger" aria-hidden="true" />
        <span className="menu-title">{current ? <>{current.name} <small>{current.title}</small></> : 'Huset i dag'}</span>
      </button>
      {open && (
        <div className="menu-list">
          <button type="button" aria-current={!current} onClick={() => pick()}>
            <b>Huset i dag</b>
            <span>Slik huset står, oppmålt.</span>
          </button>
          {GROUPS.map((g) => (
            <section key={g.id} aria-labelledby={`menu-${g.id}`}>
              <h2 id={`menu-${g.id}`}>{g.name}</h2>
              <p>{g.text}</p>
              <ul>
                {g.variants.map((v) => (
                  <li key={v.id}>
                    <button
                      type="button" aria-current={current?.id === v.id} onClick={() => pick(v.id)}
                      ref={(el) => { if (el && current?.id === v.id) el.scrollIntoView({ block: 'nearest' }) }}
                    >
                      <b>{v.name.split(' ').at(-1)}</b>
                      <span>{v.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}

function VariantFacts({ v, onPick }: { v: Variant; onPick: (id: string) => void }) {
  const group = groupOf(v)
  return (
    <section className="facts variant">
      <div className="siblings" role="group" aria-label={`Løsninger i ${group.name}`}>
        <span>{group.name}</span>
        {group.variants.map((o) => (
          <button key={o.id} type="button" aria-pressed={o === v} title={o.title} onClick={() => onPick(o.id)}>{o.name.split(' ').at(-1)}</button>
        ))}
      </div>
      <h2>{v.name}: {v.title}</h2>
      <p>{v.summary}</p>
      <ul className="changes">{v.changes.map((c) => <li key={c}>{c}</li>)}</ul>
      <p className="note">{VARIANT_NOTES.join(' ')}</p>
    </section>
  )
}

function RoomFacts({ s, house, sketch }: { s: RoomShape; house: House; sketch: boolean }) {
  const openings = roomOpenings(house, s)
  const name = (id: string, type: string) => (type === 'window' ? 'Vindu' : id === 'D-terrasse' ? 'Terrassedør' : `Dør ${id}`)
  return (
    <section className="facts">
      <h2>{s.room.name}</h2>
      <dl>
        <div><dt>Gulvareal</dt><dd>{m2(s.area)}</dd></div>
        {s.room.slopes.length > 0 && <div><dt>Med minst 190 cm høyde</dt><dd>{m2(s.tallArea)}</dd></div>}
        <div><dt>Største mål</dt><dd>{cm(s.bounds.width)} × {cm(s.bounds.depth)} cm</dd></div>
        <div><dt>Takhøyde</dt><dd>{cm(s.room.height)} cm</dd></div>
        {s.room.slopes.map((sl) => (
          <div key={sl.side}><dt>Skråtak, laveste høyde</dt><dd>{cm(sl.low)} cm</dd></div>
        ))}
      </dl>
      <h3>Dører og vinduer</h3>
      <ul>
        {openings.map(({ o }) => (
          <li key={o.id}>
            <span>{name(o.id, o.type)}</span>
            <span className={o.widthSource === 'estimated' ? 'est' : ''}>{cm(o.width)} cm bred{o.widthSource === 'estimated' ? '*' : ''}{o.beam ? ' · bjelke' : ''}</span>
          </li>
        ))}
      </ul>
      <p className="note">
        {sketch
          ? 'Skisse. Nye rom, dører og vinduer er forslag. «Bjelke» betyr ny åpning i, eller uttatt, bærende vegg.'
          : 'Romstørrelse, takhøyde, bredder og plassering av dører og vinduer er målt. Det som er merket *, er anslått.'}
      </p>
    </section>
  )
}

const PlanView = ({ technical, ...props }: { technical: boolean } & Parameters<typeof Plan>[0]) =>
  technical ? <Plan {...props} /> : <PlanNice {...props} />

export function App() {
  const [route, go] = useRoute()
  const [hovered, setHovered] = useState<string>()
  const variant = variantById(route.variant)
  const h = variant?.house ?? house
  const shapes = useMemo(() => ({ '1': findRooms(h, '1'), '2': findRooms(h, '2') }), [h])
  const all = useMemo(() => [...shapes['1'], ...shapes['2']], [shapes])
  const planStorey: StoreyId = route.storey === 'all' ? '1' : route.storey
  const room = route.room ? shapes[planStorey].find((s) => s.room.id === route.room) : undefined
  const openRoom = (s: RoomShape) => { setHovered(undefined); go({ view: 'plan', storey: s.room.storey, room: s.room.id }) }

  return (
    <div className="app">
      <header>
        <h1><VariantMenu current={variant} onPick={(id) => go({ variant: id, room: undefined })} /></h1>
        <Choice
          label="Visning" value={route.view} options={[['3d', '3D'], ['plan', 'Plan'], ['snitt', 'Snitt']]}
          onChange={(view) => go({ view, room: undefined })}
        />
        {route.view === '3d'
          ? (
            <Choice
              label="Etasje" value={route.storey} options={[['all', 'Hele huset'], ['2', '2. etasje'], ['1', '1. etasje']]}
              onChange={(storey) => go({ storey })}
            />
          )
          : route.view === 'plan' && (
            <Choice
              label="Etasje" value={planStorey} options={[['2', '2. etasje'], ['1', '1. etasje']]}
              onChange={(storey) => go({ storey, room: undefined })}
            />
          )}
        {route.view === 'plan' && (
          <Choice
            label="Tegning" value={route.technical ? 'teknisk' : 'enkel'} options={[['enkel', 'Enkel'], ['teknisk', 'Teknisk']]}
            onChange={(v) => go({ technical: v === 'teknisk' })}
          />
        )}
        {route.view !== 'snitt' && !variant && <label className="switch">
          <input type="checkbox" checked={route.interior} onChange={(e) => go({ interior: e.target.checked })} />
          <span aria-hidden="true" />
          Interiør
        </label>}
        <div className="download" role="group" aria-label="Last ned plantegning">
          <span>Last ned plan</span>
          <button type="button" onClick={() => downloadDxf(h, variant)} title="Begge etasjer i mm, for AutoCAD, ArchiCAD, Revit og andre tegneprogram">DXF</button>
          <button type="button" onClick={() => void downloadPdf(h, variant)} title="Begge etasjer på A3 i målestokk 1:50, klar til utskrift">PDF</button>
        </div>
      </header>

      <main>
        {route.view === '3d'
          ? (
            <Suspense fallback={<p className="loading">Laster 3D-modellen …</p>}>
              <House3D
                key={variant?.id ?? 'asis'} house={h} shapes={all} storey={route.storey} interior={route.interior}
                hovered={hovered} onHover={setHovered} onPick={openRoom} onLiftRoof={() => go({ storey: '2' })}
              />
              <p className="hint">Dra for å se rundt. Klikk på et rom for å åpne plantegningen.</p>
            </Suspense>
          )
          : route.view === 'snitt' ? <SectionView house={h} />
          : (
            <>
            <PlanView
              technical={route.technical} house={h} storey={planStorey} shapes={shapes[planStorey]} room={room} interior={route.interior}
              hovered={hovered} onHover={setHovered} onPick={(id) => go({ room: id === route.room ? undefined : id })}
            />
            {!room && (
              <p className="legend">
                {variant && <span><i className="new" />tilbygg</span>}
                {variant && <span><b className="beam">bjelke</b> ny åpning i / uttatt bærende vegg</span>}
                {route.technical && !variant && <span><i className="dot" />vann og avløp, fra video</span>}
                <span><b className="star">*</b> anslått, ikke målt</span>
                <span>Mål er innvendige · veggtykkelse antatt</span>
              </p>
            )}
            </>
          )}
      </main>

      <aside>
        {route.view === 'snitt' && <SectionFacts house={h} sketch={!!variant} />}
        {route.view !== 'snitt' && variant && !room && <VariantFacts v={variant} onPick={(id) => go({ variant: id, room: undefined })} />}
        {route.view !== 'snitt' && room && (
          <>
            <button type="button" className="back" onClick={() => go({ room: undefined })}>← Hele {planStorey}. etasje</button>
            <RoomFacts s={room} house={h} sketch={!!variant} />
          </>
        )}
        <nav aria-label="Rom">
          {STOREYS.map(({ id, name }) => (
            <section key={id}>
              <h2>{name}<span>{m2(shapes[id].reduce((t, s) => t + s.area, 0))}</span></h2>
              <ul>
                {shapes[id].map((s) => (
                  <li key={s.room.id}>
                    <button
                      type="button" aria-current={route.room === s.room.id} className={hovered === s.room.id ? 'on' : ''}
                      onPointerEnter={() => setHovered(s.room.id)} onPointerLeave={() => setHovered(undefined)} onClick={() => openRoom(s)}
                    >
                      <span>{s.room.name}</span><span>{m2(s.area)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>
        {!variant && <p className="note">
          Kjeller og loft er ikke oppmålt. Kjelleren er {cm(house.basement.height)} cm høy. Dører og vinduer er målt, unntatt de som er merket *. Utvendige mål, tak, terrasse og bislag er anslått fra video. Rørkassen i gangen rommer trolig avløpet fra toalettet oppe. I kjelleren er det sett varmtvannsbereder, rør og et stort sort rør under taket, men ikke hvor. Vanninntak, stoppekran og hvor avløpet går ut, er ikke registrert.
        </p>}
      </aside>
    </div>
  )
}
