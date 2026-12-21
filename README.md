# House

A to-scale model of a house as it stands today, in plan and 3D. Made for trying out renovation ideas and sharing them with an architect.

## Run

```
npm install
npm run dev      # local site
npm test         # checks the model against the notebook measurements
npm run build
npm run shots    # screenshots of the built site (needs Chrome)
```

Pushing to `main` tests, builds and publishes to GitHub Pages.

## How it works

```
src/house/     the house as data, in mm: walls, openings, rooms, stairs, furniture
src/geometry/  turns the data into rooms, areas and 3D shapes. No React.
src/views/     draws the plan (SVG, simple and technical) and the 3D model (three.js)
test/          model against measurements, openings, stairs, furniture
```

Rooms are not stored as rectangles. They are found from the walls, so moving or removing a wall updates rooms, areas, plan and 3D together.

## Measured or estimated

`02-processed/` holds the transcribed measurements. Room sizes, ceiling heights, door widths and stairs are measured. Opening placement, window heights, wall thickness and the exterior are estimated from video. To replace an estimate, fill in `02-processed/open-questions.md` and update `src/house/asis.ts`.

Agents: see `AGENTS.md`.

Original photos and video stay in `01-raw/`, which is not in git.
