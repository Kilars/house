---
name: plan-review
description: Review and improve the floor-plan proposals (forslag) in this house model against architecture and room-flow principles (Alexander's A Pattern Language, Susanka, Ching, Neufert, TEK17, NS 3940), from the 2D plans alone: the best room assignment and structure for a given plan. Use when the owner asks to check, critique or adjust a proposal or a new design idea, to compare alternatives (stair positions, extensions, room swaps), or before adding a new forslag to src/house/variants/.
---

# Plan review

A repeatable way to judge a proposal by design principles rather than by taste, and to change it where it fails.
The principles, checklist and key dimensions are in `references/principles.md` (with sources and how sure each item is).
Read it before the first review in a session.

## The house, for orientation
- The front door faces NNE (`site.entrance`), so the garden side faces SSW (sun most of the day), the bath gable ESE
  (morning) and the kitchen gable WNW (evening). The owner values evening sun highly and morning sun little.
- Use `src/geometry/orientation.ts` for any direction named to people. Code side names (north/south/east/west) are the model's own.
- Must-haves for every proposal are in `02-processed/wishes.md`; decisions in `docs/DECISIONS.md`.

## Input: the 2D plan, nothing else
The question is always: **given this plan, what is the best room assignment and structure?** (owner, 2026-12-24)
Read each storey as a flat drawing: outline, walls, doors, windows with their compass direction, fixed points
(front door, stair, chimney, pipes) and the floor lost under the slope (hatched on the plan).

    node scripts/plan-facts.mjs <id ...|all>     # rooms, areas, windows by direction, neighbours, doors from the entrance
    node scripts/views.mjs <dir> '#/plan/1?forslag=<id>' '#/plan/2?forslag=<id>'   # the two plans, to look at

Leave 3D, roofs, facades and byggeskikk out of the review: they pull the plan away from how the rooms work. The 3D view
is opened only at the end, to check that the model is drawn right. The stair limits below are the one exception.

## Procedure

1. **Read the plan as cells.** For each storey list the cells the walls give: area, usable width, windows by direction,
   neighbours, doors from the entrance (or from the top of the stair), and distance to the pipes. Ignore today's room names.
2. **Assign the rooms.** Put the uses into the cells, hardest first:
   - fixed: hall at the front door, kitchen on its pipes, baths on a stack, stair;
   - daily life (dining, living) in the cells with SSW and WNW light, next to the kitchen and the terrace, as dead ends;
   - quiet rooms (bedroom, office) in dead-end cells away from the living room, ESE or NNE light is fine;
   - service (laundry, store, wardrobe) in cells without windows, or facing NNE.
   Try at least two other assignments (swap two uses, or turn one room round) and keep the best. Write down the runner-up.
3. **Fix the structure.** Only then move walls: take out or add a wall, move a door to a corner, shift the stair, resize the
   extension, where the assignment needs it. Every wall that goes needs a beam; say so.
4. **Walk the plan** as a person: front door to kitchen, living room, terrace, WC, up to a bedroom and the bath. Note every
   crossing of a sitting area, room reached only through another, dead end, long corridor and door clash.
5. **Score it against the checklist** in `references/principles.md` (leave out the sections on the extension's shape). The hard limits:
   - stair: ≥ 0.85 m clear floor at the top and the bottom (a wall there makes it useless; Forslag C once had 29 cm),
     width ≥ 0.80 m (winders ≥ 0.90 m), going ≥ 0.25 m, 2R + G = 620 ± 20 mm, headroom ≥ 2.0 m, ≥ 0.3 m from a door to the run;
   - doors: ≥ 0.76 m free inside, ≥ 0.86 m entrance; passages ≥ 0.9 m;
   - usable floor under a slope: the 1.9 m line + 0.6 m (NS 3940);
   - wet rooms on or next to a soil stack;
   - daylight: glass about 10 % of the floor in rooms for long stays.
6. **Rank the problems** by how much they hurt daily life, then cost, and fix the worst. Every change names its principle.
7. **Change the proposal** in `src/house/variants/` (and its `changes` text, in Norwegian), keep new things `proposed`, mark
   new openings in old walls with `beam`, and rerun the checks in AGENTS.md. Look at the plans again, then once at the 3D.
8. **Report** per proposal, short, in Norwegian: the assignment chosen and why, the runner-up, what is left open.

Proposals are grouped by where the extension stands (`GROUPS` in `src/house/variants/index.ts`). Inside a group the footprint
is about the same, and the variants differ in the stair and the key rooms.

## Output format for a review
```
Forslag X – <title>
Romplassering: … (hvorfor) · nest best: …
Problem: … → endret: … (principle / rule)
Åpent: …
```
