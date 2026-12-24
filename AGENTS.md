# Working on this repo

A to-scale model of a house as it stands today: plan (SVG) and 3D (three.js), published at https://kilars.github.io/house/. The owner asks for changes in plain words and looks at the result. There is no editor in the page.

## Rules
- **The repo is public.** No address, house number, people's names or photos. The house number is visible in the exterior video, so never copy it anywhere. `01-raw/` (photos, video) is gitignored and is never committed or published.
- The site's language is Norwegian (bokmål). Code, data keys and comments are in English.
- All data is in mm. Every value is measured or estimated. Mark estimates (`widthSource: 'estimated'`, or a comment in `asis.ts`) and add the measurement you want to `02-processed/open-questions.md`. Don't present a guess as measured.
- Accuracy target is 1–2 cm. Notebook measurements are tests (±20 mm); don't loosen them to make a change pass.
- Decisions already made are in `docs/DECISIONS.md`. Read it before changing the architecture.

## Where things are
```
src/house/types.ts      the data model
src/house/asis.ts       the house as it stands: walls, openings, rooms, stairs, exterior, garden, site
src/house/furniture.ts  furniture, checked against the interior video
src/house/variants/     proposals (forslag) as changes on top of asis.ts, in one section per place to build (`GROUPS` in index.ts,
                        one file each); core.ts has the shared stairs, build.ts the helpers. Chosen in the menu, ?forslag=hage-a in the URL.
                        Review or change them with the skill in .claude/skills/plan-review.
src/geometry/           pure functions: rooms from walls, areas, 3D shapes, stairs, terrain (groundAt). No React.
src/views/PlanNice.tsx  default plan ("Enkel"): floors in their material, sizes on labels
src/views/Plan.tsx      technical plan ("Teknisk", ?teknisk): dimension lines, door swings
src/views/SectionView.tsx  section through the stairs (#/snitt), from src/geometry/section.ts
src/views/House3D.tsx   3D view; plants.ts builds the trees, bush and hedge
src/route.ts            all view state is in the URL hash, e.g. #/plan/2/loftstue?interior
02-processed/           transcribed measurements, video notes, open questions
```

Plan axes: x runs north→south (0..9570), y runs east (entrance)→west (garden) (0..7190). These side names are the model's own and are kept in code; the real compass is `site.entrance` (the front door faces NNE), and `src/geometry/orientation.ts` turns plan directions into bearings and Norwegian names. Use it for any direction shown to people. The origin is the inside north-east corner and outer walls are 200 thick. In three.js, world x = plan x, y is up, z = plan y, units m (`M` = 0.001). Rooms are not stored: they are found from the walls around a seed point.

## Checks before you push
```
npx tsc --noEmit
npm test                                   # vitest
npm run build
node scripts/shots.mjs <dir>               # screenshots of every main view; exits 1 on page errors
node scripts/plan-facts.mjs hage-a          # a proposal's rooms, areas, daylight and doors as text (or `all`)
node scripts/views.mjs <dir> '#/3d/all@orbit' '#/plan/1'   # chosen views; @orbit also saves 3 rotated shots
npx vite preview --port 4197 & node scripts/click.mjs http://localhost:4197/   # 3D clicks open the right rooms
```
Look at the screenshots, not only the exit code. The scripts use the system Chrome through playwright-core with software WebGL. Stop any preview server you start.

The 3D canvas renders on demand (`frameloop="demand"`) and draws the shadow map once per view. Anything that animates must call `invalidate()`.
It opens on the ground floor from `startView` (above the corner between the entrance side and the bath gable). Changing floor or
proposal keeps the camera where the visitor left it.

## Publishing
Pushing to `main` runs tests, builds and deploys to GitHub Pages (`.github/workflows`). Commit with the repo's local git identity, which uses a GitHub noreply address. Work straight on `main` unless asked otherwise.
