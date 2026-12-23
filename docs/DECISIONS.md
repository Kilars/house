# Decisions (2026-12-21)

Goal: model the house as it is today, to scale. Later: try out new designs and share with an architect.

## Decided
- Hosting: public GitHub Pages. Everything committed is public, so no address, names or identifiable photos in the repo.
- Editing: designs are described to Claude, who edits the house data. No in-browser editor for now.
- Accuracy target: 1-2 cm.
- Sources: laser measurements for all rooms, plus video inside and outside. No approved drawings exist; do not pursue.
- House: two storeys with sloped ceilings. Basement (height approx. 172 cm) and attic exist but are not measured.
- Language: Norwegian site, English code and data keys.
- Interior toggle: default is empty rooms, wall to wall.

## Architecture
- One set of house data (mm) in `src/house/` drives plans, 3D and areas.
- Walls are the source. Rooms are found from the walls.
- Notebook measurements are kept separately and used as tests, within 2 cm.
- Openings are tagged measured or estimated, for width and for placement.
- Vite, React, TypeScript, three.js (react-three-fiber), SVG plans. View state is in the URL.
- 3D look: simple model with real colours. Interior: main furniture, simplified, off by default.
- Basement and attic are not modelled as rooms until measured.

- All walls are treated as load-bearing (owner's assumption, 2026-12-23). Variants that remove or open a wall mark it and assume a beam.

## Later
- More proposals, and IFC, sections and facades for an architect.

## Variants (2026-12-23)
- Proposals live in `src/house/variants.ts` as changes on top of `asis.ts`, chosen from the hamburger menu («Huset i dag», «Forslag A», …), `?forslag=a` in the URL.
- Every proposal has all the must-haves in `02-processed/wishes.md` (gentler stairs, higher and dry basement, extension south, bigger kitchen, bigger upstairs bathroom, stove in the spisestue removed). They differ in how.
- The chimney stays: it serves the stove in the TV-stue.
- New openings in old walls are marked `beam`. New things are `proposed`, never shown as measured.
- A: stairs with a landing in today's bathroom, new bathroom in the extension, kitchen opened to the spisestue, basement dug down.
- B: straight stairs and the kitchen in a deeper extension, new side door, house lifted.
- Exports: DXF and PDF 1:50 of the plans are done, also for each proposal.

## Phases
1. Raw files in `01-raw/` (gitignored), parsed to text in `02-processed/`.
2. Architecture and build.
3. Deploy.
