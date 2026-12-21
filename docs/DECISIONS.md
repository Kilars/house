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

## Later
- Variants: new designs stored as changes on top of `asis.ts`, not as copies.
- Exports for an architect: IFC, DXF, PDF 1:100, sections and facades.

## Phases
1. Raw files in `01-raw/` (gitignored), parsed to text in `02-processed/`.
2. Architecture and build.
3. Deploy.
