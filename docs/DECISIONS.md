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

- All walls are treated as load-bearing (owner's assumption, 2026-12-23). Variants that remove or open a wall mark it and assume a beam. A wall taken out entirely is drawn as a dashed beam line (`House.beams`); so far only the one between the upstairs toilet and the office, at the owner's request, so the bath is one room.

## Later
- More proposals, and IFC, sections and facades for an architect.

## Variants (2026-12-23)
- Proposals live in `src/house/variants/` as changes on top of `asis.ts`, chosen from the hamburger menu («Huset i dag», «Bad A», …), `?forslag=a` in the URL.
- Every proposal has all the must-haves in `02-processed/wishes.md` (gentler stairs, higher and dry basement, extension south, bigger kitchen, bigger upstairs bathroom, stove in the spisestue removed). They differ in how.
- The chimney stays: it serves the stove in the TV-stue.
- New openings in old walls are marked `beam`. New things are `proposed`, never shown as measured.
- Second round (owner feedback, see `02-processed/wishes.md`): the proposals are one integrated plan, not one wish each. Shared core:
  the front door stays and a straight stair (14 × 187, going 250) starts 1.6 m inside it, running through the TV-stue wall up into
  the loftstue; kitchen and downstairs bath stay where their pipes are; the upstairs bath is the toilet plus the office over the
  downstairs bath; the extension holds only dry rooms. Ideas and sources in `02-processed/inspiration.md`.
- A: two-storey extension 3.0 m, basement dug down, stair to the basement inside under the main stair.
- B (first version, dropped 2026-12-24): one-storey extension 3.6 m on the bath gable with a roof terrace, then a sedum roof. The owner
  disliked the flat roof and values evening sun over morning sun.
- Orientation (2026-12-24): the owner read the front door at NNE by compass. So the garden faces SSW (the sunny side), the bath
  gable ESE (morning), the kitchen gable WNW (evening). `site.entrance` = 22.5°; the north arrows, the 3D sun (215°, 35° up),
  the section labels and the proposal texts follow it. Code keeps the old side names.
- Third round, C–E (2026-12-24): a low one-storey wing (`House.wings`, walls named `wing-…`) on the sunny sides, after byggeskikk
  guides: lower and narrower than the house, set back from the corners, a link for a bigger wing, a lean-to on a long side.
  C: lean-to garden room on the garden side (SSW), terrace moved in front of the spisestue. D: gabled wing off the bath gable
  (ESE) through a set-back glazed link, bedroom and office. E: lean-to kitchen wing off the kitchen gable (WNW, evening sun);
  the spisestue becomes an office; the big shrub goes and the pond moves. All keep the shared core and dig the basement.
  (Dropped in the fifth round; `House.wings` stays in the model for later use.)
- `House.extension` marks the new part (green on the plans and the 3D cladding, layer TILBYGG in the exports);
  without storey 2 the upper floor and the roof stop at the old gable. `House.basementStair` draws the new way down.
- Rejected for the stair: in the extension (far from the front door); an L or U in the hall (blocks the doors to the stue and
  the loftstue, or arrives under the slope). The stair in today's bath was first rejected, then taken up as B on the owner's
  idea (below): it works once the baths move into a two-storey extension.
- Fourth round (2026-12-24): proposals are reviewed with the project skill `.claude/skills/plan-review` (checklist from TEK17,
  NS 3940, Alexander, Susanka, Ching; sources in its `references/principles.md`).
  (The first round with the skill made a stair-in-bath B with a lean-to bath wing and an axis to the terrace; the owner
  rejected the lean-to roof, the axis, D, and the kitchen wing in E.)
- Fifth round (2026-12-24, owner): keep A; B and C put the stair in today's bath with a plain two-storey extension on the
  bath gable (same roof and pitch), so B (L: 6 treads, 3 winders, 4 treads, 1.0 m wide) and C (U: 6 treads, landing at the
  gable, 6 treads back) can be compared. Both: bath over bath in the extension (new stack), office upstairs in the extension,
  the upstairs toilet becomes a laundry and store, the hall gets its floor back, basement stair under the main stair.
  C, D and E as wings are dropped. `Stairs.cut` places the section; headroom is checked tread by tread for any stair shape.
- D (2026-12-24, owner): the first stair-in-bath B again (straight stair after a 1.2 m landing open to the hall, arriving in
  the loftstue, void with roof window over the landing), now with the plain two-storey extension: bath about 15 m² through
  the old gable on both storeys (bath over bath), office upstairs in the extension, laundry in the old toilet. No axis.
  Every proposal change is reviewed with the plan-review skill (owner).
- Sixth round (2026-12-24, owner): the menu has one section per place to build; inside a section the footprint is about the same
  and the proposals differ in the stair and the key rooms. The first four are now «Bad A–D» (ids `a`–`d`, so old links work). New:
  - Hage (beside the terrace): A narrow, two storeys, stair in the hall; B the same with the stair in the bath and the bedroom
    in the wing; C wide and low, office behind the stair.
  - Vinkel (other L and T shapes): A Bad B carried round the corner, living room round a sunny court; B Bad C with a ground-floor
    bedroom; C the dormer grown into a two-storey wing; D a low wing with a roof terrace from the dormer.
  - Kjøkken (evening sun): A two storeys, bedroom out, office with roof windows in the middle room; B dining room with a
    roof terrace from the bedroom; C evening room with a roof terrace that also has a stair to the garden, office under the dormer.
  - Inngang (in place of the porch): A the stair in the bay; B the upstairs bath in the bay.
  Four stairs cover them all: the hall stair (`HALL_STAIR`), the straight stair in the bath without an extension there
  (`BATH_STAIR`, two baths of about 5 m²), and the L and U from Bad B and C.
- Roof terraces are back only where the owner asked for them: away from the bath gable, in the sun of the afternoon and evening.
- Rejected in that round: a wing in front of the spisestue (takes the evening sun from the terrace); the upstairs bath in the
  middle room of Kjøkken A (new pipes through the spisestue); the whole kitchen moved into the wing in Kjøkken B (pipes 3–4 m).
- Review input (2026-12-24, owner): the plan review reads the 2D plans only and asks for the best room assignment and structure.
  `src/geometry/planfacts.ts` gives a plan as text; tests check daylight, reachable rooms and clear floor at both ends of the stair.
  That last one found that the U-stair in Bad C ended 29 cm from the laundry wall. It now has 8 + 4 treads instead of 6 + 6,
  which leaves 0.9 m.
- Start view (2026-12-24, owner): 3D opens on the ground floor, from above the corner between the entrance side and the bath
  gable. Switching view, floor or proposal keeps the floor and the camera.
- Seventh round (2026-12-26, owner): size rules and a cull. Every extension reaches 5 m out (at least 4), is at least 4 m wide and has
  two storeys (tested). Kept: Bad A–D, Hage C, Vinkel A, Kjøkken A, Inngang A–B. Dropped as too small, too low or not wanted: Hage A–B,
  Vinkel B–D, Kjøkken B–C, and with them roof terraces, low wings and the straight bath stair without an extension. Letters are not reused.
  - The entrance bay is excepted: an idea to combine with a bigger extension, not to build alone.
  - The wings of Hage C and Vinkel A have the house's pitch and ridge height (`levelEave`).
  - The big tree may go; it is removed where the bath gable is extended, since the walls pass about 2 m from the trunk.
  - The extra depth became rooms: in Bad A two bedrooms upstairs with their own doors and one below; in Bad B–D a main bedroom with a wardrobe
    upstairs, today's main bedroom as the office, and a small room behind the ground-floor bath. Runner-up: a 19 m² office.
  - The owner has judged exteriors only so far. Stairs and rooms are the next round.
- Sikringsskap and strøminntak (2026-12-26, owner) are `House.services`, on every plan, in 3D and in the exports (layer EL_ANSLATT). The walls
  come from the notebook (S page 08, HS page 04), the exact places are estimates. `mustMove` works out whether a proposal can leave them.
- Water (2026-12-26, owner: add the obvious ones, leave the rest open): Teknisk and the exports (layer VANN_ANSLATT) mark the fixtures of today's
  house and the pipe box in the hall. What the basement video shows without a place is text only, never a guessed symbol. See `open-questions.md`.
- Exports: DXF and PDF 1:50 of the plans are done, also for each proposal.

## Phases
1. Raw files in `01-raw/` (gitignored), parsed to text in `02-processed/`.
2. Architecture and build.
3. Deploy.
