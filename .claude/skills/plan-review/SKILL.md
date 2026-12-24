---
name: plan-review
description: Review and improve the floor-plan proposals (forslag) in this house model against architecture and room-flow principles (Alexander's A Pattern Language, Susanka, Ching, Neufert, TEK17, NS 3940, byggeskikk guides). Use when the owner asks to check, critique or adjust a proposal or a new design idea, to compare alternatives (stair positions, extensions, room swaps), or before adding a new forslag to src/house/variants.ts.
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

## Procedure

1. **Collect the facts** for each proposal, from the code, not from memory:
   - rooms and areas per storey (`findRooms`), door and window positions, the stair (`treads`, section headroom),
     wings/extension, which walls are removed or opened (beam);
   - screenshots of both plans (`node scripts/views.mjs <dir> '#/plan/1?forslag=x' '#/plan/2?forslag=x'`), and 3D if the
     outside changes. Look at them.
2. **Walk the plan** as a person would: arrive at the front door, go to the kitchen, the living room, the terrace, the WC,
   up the stair to a bedroom and the bath. Note every crossing of a sitting area, dead end, long corridor, door clash,
   and where the eye lands on entry.
3. **Score it against the checklist** in `references/principles.md`, section by section (entrance, circulation, zoning,
   kitchen, living, bedrooms, wet rooms, stair, daylight and sun, outdoors, storage, upstairs under the slope,
   extension, lifetime use). For each item write pass / fail / not applicable, with the number where there is one.
   The hard limits to check every time:
   - stair: width ≥ 0.80 m (winders ≥ 0.90 m), going ≥ 0.25 m, 2R + G = 620 ± 20 mm, headroom ≥ 2.0 m, ≥ 0.3 m from a door to the run;
   - doors: ≥ 0.76 m free inside, ≥ 0.86 m entrance; passages ≥ 0.9 m;
   - usable floor under a slope: the 1.9 m line + 0.6 m (NS 3940);
   - wet rooms on or next to the soil stack; upstairs bath over a wet room or kitchen if possible;
   - daylight: glass ≥ 0.07 × floor area / LT (about 10 %) in rooms for long stays.
4. **Rank the problems** by how much they hurt daily life, then cost: circulation through rooms and a poor entrance first,
   then sun and outdoor connection, then room sizes and storage, then details.
5. **Try alternatives where a principle is broken**, not for variety's sake: another stair turn or position, swapping two
   rooms, moving a door to a corner, borrowing light, shifting the extension. Keep what works in the existing house
   (plumbing stack, front door, chimney) unless moving it clearly pays. Every change must name the principle it serves.
6. **Change the proposal** in `src/house/variants.ts` (and its `changes` text, in Norwegian), keep new things
   `proposed`, mark new openings in old walls with `beam`, and rerun the checks in AGENTS.md. Look at the screenshots again.
7. **Report** per proposal: what was found, what was changed and why (principle + pattern number or rule), what is left
   open. Keep it short; the owner reads Norwegian.

## Output format for a review
```
Forslag X – <title>
Bra: … (principle)
Problem: … → endret: … (principle / rule)
Åpent: …
```
