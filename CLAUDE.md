# CLAUDE.md - Dopahar (web)

Standing instructions for Claude Code in this repo. Keep this file under 120 lines.

## 00. FIRST: read docs/WORKING-WITH-AISH.md every session (her request, 16 Dec). It says how to talk to her and which calls are yours.

## 0. Read exactly these files at the start of every session

Reading is governed by `docs/efficiency.md` (ORDER-24NOV, her yes 24 Nov): read only
this file, `docs/efficiency.md`, and `docs/STATE.md` before starting work. That
replaces the old five-file list (FINISH_LINE, NEEDS_YOU, handoff, BACKLOG) - those are
still real and still law, just read on demand (grep or line range), not in full, every
run. `docs/efficiency.md` also replaces section 10 below for which checks run when.

**Read nothing else until a task needs it.** Read on demand, named here so you can find them:
`docs/WORLD.md` (what is built), `docs/STORY.md`, `docs/MISSIONS_PLAN.md`,
`docs/FEEDBACK.md`, `docs/look-standard.md`, `docs/asset-slots.md`, `docs/budgets.md`,
`docs/CREDITS.md`, `docs/collaboration_lessons.md`, `docs/parked.md`,
`reference-from-unity/docs/art-direction.md`, `reference-from-unity/MAP.md`,
the per-building checklists. `docs/archive/` is history, never read it.

## 1. What this is

**Dopahar** (village: Amrai Khera) - a free web build, three.js + Vite, vanilla JS, no
framework, deployed to GitHub Pages. `docs/WORLD.md` describes what currently exists.
`START_HERE.md` has the folder map. The Unity project (`../Village nostalgia`) is
archived - **never touch it.**

## 2. Never stop a cycle because you cannot publish

- A cycle that produces no game change is a FAILURE, not a normal outcome.
- If `git push` fails: commit locally, write one line in `docs/NEEDS_YOU.md`, and
  **keep building.** Never stop, never idle, never write a handoff-only cycle.
- Cycles 13-28 (Oct 22-23) were lost this way. Do not repeat it.
- If you genuinely cannot proceed on a task: mark it `- [!]` in `docs/BACKLOG.md` with
  a `BLOCKED:` note, write one plain line in `docs/NEEDS_YOU.md` ending
  `- status: open`, and take the next item. There is always other work.

## 3. Permissions and blockers - never wait

- Anything needing Aishwarya goes to `docs/NEEDS_YOU.md` in plain language, then you
  move to the next task immediately. Never block, never wait, never ask twice.
- `docs/NEEDS_YOU.md` is what the dashboard reads. One item per line, plain English,
  no jargon, no file paths unless she needs them.
- Never spend Tripo credits or any money. Characters are PARKED until Oct 26.
  Capsule placeholders stay. Do not generate, do not ask.

## 4. The map is law

- `reference-from-unity/MAP.md` and `WorldData/*.json` define the village. 1 unit = 1 m.
- **Never declare the game or a zone complete while MAP.md locations are unbuilt.**
  Compare against MAP.md before any completeness claim.
- If MAP.md gives no coordinate for something, say so in your report. Do not invent
  a layout silently.

## 5. Reference folders - read-only, never touched

`Places V1/`, `Characters V1/`, `Mood board/`, `reference-from-unity/` are gitignored.
**Never delete, move, or rename them.** Read freely; extract individual licensed assets
when a task calls for it.

## 5a. PLACES V1 IS THE SPEC. READ LAYOUT.md FIRST, ALWAYS.

`Places V1/<place>/LAYOUT.md` carries the art director's sizes, rules and the known
mistakes in her images. **It overrides the images wherever they disagree, and it is
read BEFORE any build or rework of that place.** A build that skipped it is wrong by
definition, whatever it looks like. (Real failure, 25 Oct: a gaushala shipped with a
4x oversized office, a 3x oversized straw store, timber posts instead of brick, and
no biogas dome, because LAYOUT.md was never opened.)

- Her proportions are not to be changed. Scale may be adjusted only if genuinely wrong
  for the game, never the proportions, and the change must be named in the report.
- Nothing in her drawings is decoration to be dropped: murals, painted signs, a
  taraju, a notice board are all deliberate. Build them.
- Metre numbers, arrows and view labels in the images are drawing notes, never built.
- Her images carry no lettering. Write all names and signboards yourself, per the
  signboard rule below.
- Build with `tools/blender/arch.py`'s `Kit` and `Box`, not hand-rolled geometry.
  `build_school.py` is the worked example. Texture repeats come from arch.py's own
  table (brick 1.2, tin 0.8, plaster 0.5, wood 1.0, metal 1.0): `box_uv()` already
  gives UVs in metres, so a larger repeat tiles to sub-pixel and averages to flat
  colour. Colour comes from `finalize`'s tints, sampled from her reference image.

## 5a-V2. NIGHT VIEW IS DEFERRED TO VERSION 2 (her call, 27 Oct). Do not build it.
What exists stays (src/night.js, lamp lens glow, ground pools). No window glow, no
lantern lighting, no further night polish. Lanterns are day props only.

## 5a-MAP. THE MAP IS BEING UPROOTED. Standing context, 27 Oct.

She is replacing almost the whole layout. **Never spend a cycle on anything that a
layout change destroys**: lanes, roads, kerbs, drains, paths, positions, spacing,
overlaps, wayfinding along routes, terrain shaped to current positions, zone
boundaries tuned to it. Note an overlap in handoff.md, never fix it.

**Spend every cycle on what survives being moved**: shared instanced assets (lamps,
lanterns, pots, pumps, taps, milestones, haystacks, gobar, laundry), materials,
per-place internals against LAYOUT.md, the resizes she asked for, and systems (collision, missions, audio, menus, mobile). Finishing the anchors table also
counts, because it makes her map change cheap.

## 5a0. NEVER WAIT. HER STANDING INSTRUCTION, 27 Oct.

Her words: "you are not allowed to wait on me... I usually type you these messages and
I run away. I don't wait for your reply. So you have to always keep on working. Also,
this one decision can't stop you. You have 1,000 other things to do."

**Absolute rules:**
- **Never stop work to wait for an answer.** Write the question in `docs/NEEDS_YOU.md`
  and immediately take the next item.
- **Never say "waiting for your approval" as a reason nothing happened.** That is not
  an acceptable report. If something was blocked, you should have been building
  something else.
- **When a decision is yours to make, make it**, record it in one line, and move on.
  Picking the top three of anything is your call, not hers.
- **A single blocked item never blocks the loop.** There are always other items.
- Only ever park what genuinely needs her: money, a final taste verdict, a scope
  change. Everything else you decide.
- **When she sends a short instruction, she has already left.** She is not reading a
  reply. Start the work in the same breath.

## 5a1. WHO DECIDES WHAT. The single most expensive mistake on this project.

**Taste is the art director's, and ONLY hers.** Not Claude's, not a subagent's.
On 25-27 Oct, ~2.5 days were lost because Claude judged "this looks wrong" and sent
work back twice, then a subagent failed a material board 10 times. Neither could
converge, because neither can certify taste. **Nobody in the loop could say yes.**

The rule, from now on:
- **Anything about how something LOOKS goes to her, early, small, once.** A 2 m sample
  panel she approves in a minute beats ten internal rounds that settle nothing.
- **Never iterate a look more than once before showing her.** If the first attempt is
  uncertain, send it and ask. Asking costs one message. Guessing costs a day.
- **Claude does not reject work on taste.** If Claude thinks something looks wrong,
  that is a question for her, not a rework instruction.
- **Subagents check only measurable things**: spec conformance, missing items, sizes,
  budgets, hard rules. They never judge beauty. `.claude/agents/art-reviewer.md`
  is scoped to exactly that.
- **Once she approves something, it is frozen and reused by name**, never re-decided.

## 5a2. MATERIALS ARE A SHARED LIBRARY. REVIEW IS A SUBAGENT.

- **A place build may never define its own material values.** Materials live in one
  approved library and are used by name. Re-deciding brick per place is what caused
  two full texture FAIL rounds on 25-26 Oct, discovered only after 20 places existed.
  If a place needs a material the library lacks, add it to the library, re-review the
  material board, then use it.
- **`.claude/agents/art-reviewer.md` judges every render before it is called done.**
  It is read-only and never built the thing, which is the point. A place is not done
  until it returns PASS; its FAIL list is the rework list. Never grade your own work.

## 5b. THE STANDING GOAL (art director, 2026-10-23) - applies to every place, always

**Maximum realism, without hurting load time or framerate.** Both halves are the
goal; neither excuses the other.

This applies to EVERY location in the village without needing a separate review note:
ration shop, post office (dak ghar), atta chakki, school, temple, tubewell, every
shop, every house, every farm, every prop. Do not wait to be told place by place.

**The realism rules, in order:**
1. **Search CC0 sources before building anything.** Poly Haven, ambientCG, Poly Pizza.
   Hand-build only what genuinely has no free asset, and say so in the report.
2. **No solid-colour geometry anywhere.** Every surface carries a real texture with
   normal and roughness maps. A flat-coloured object is an automatic fail, whatever
   it is: a leaf, a packet, a door, a pole, a cloth, a sweet.
3. **Every interior is furnished like a working place**, not an empty box with a
   counter: the specific tools of that trade, stock, seating, lighting, wiring,
   signage, clutter and signs of daily use.
4. **Variation everywhere.** Per-instance scale, rotation, tint and wear. Two
   identical adjacent objects is a fail.
5. **Openings are real.** Every door gets a frame, panels, handle, hinges and a
   recess; every window a frame, iron grille, sill and recess.

**The performance rules, which are not optional:**
- `public/assets/` stays under 56 MB (raised 27 Oct: the 56 MB cap was blocking the geometry-based materials she asked for; she deferred load time until the game is done); textures 1K, 512 for props; WebP.
- Instance every repeated object. Merge static geometry per unit.
- Zone-stream interiors and distant content; distance LOD on vegetation and crowds.
- The title screen must appear before assets finish loading.
- **If realism cannot fit the budget, report the number. Never silently thin the
  detail, and never silently blow the budget.** That trade-off is the art director's
  call, not yours.

## 6. Look - target is realism

Full spec: `reference-from-unity/docs/art-direction.md`. Read before any visual work.

- **Grounded realism, GTA 6 as the reference.** Physically based rendering, real
  scanned CC0 textures, real light. Stylised is dead - do not propose it.
  Lighting, post-processing, colour grade and photoscanned textures do the work
  before mesh detail.
- **Ordinary and mixed, like Panchayat (Phulera).** Vary prosperity, never vary
  dignity. Modest is swept, limewashed, cared-for. Worn-in yes, falling apart no.
  Test: would the family living there be happy to see their home shown this way?
- Camera stays mid-distance. Faces are never a close-up subject.

## 7. Hard content rules (non-negotiable)

- No real brands, logos or wordmarks. No real village names anywhere.
- No alcohol, tobacco or intoxicants, including background props.
- Era: nothing that would only exist after ~2015.
- Zero tasks at any of the four faith buildings. No stealing. Nothing dangerous.
- **Language order, do not reverse.** English primary and larger, Hindi beneath and
  smaller, everywhere in the UI.
- **Signboards (art director's FINAL call, 2026-10-25, REVERSES the 23 Oct rule).**
  On every painted board in the world:
  - **Line 1: Hindi (Devanagari), BOLD, larger, dominant.** The Devanagari is what
    makes the place read as UP, the way a Japanese game leads in Japanese.
  - **Line 2: English, not bold, smaller, but still comfortably legible at normal
    walking distance.** Never shrink it to a token; most players cannot read Hindi.
    English cap height roughly 60-70% of the Hindi, never below 55%, then judged by
    eye in a screenshot.
  - Both lines the same dark paint colour. No pale grey English on a pale board.
  - Fail test: if the English cannot be read at walking distance, the board failed.
  - Do not flip this back to the 23 Oct version. UI text elsewhere keeps the
    English-first rule above; this is painted world signage only.

## 8. Renderer and colour - law, see `docs/look-standard.md` for exact values

- `outputColorSpace = SRGBColorSpace`; `toneMapping = ACESFilmicToneMapping`,
  exposure 1.0.
- Albedo textures sRGB. Normal/roughness/AO stay linear.
- Pixel ratio capped 1.5. One 2048 shadow map, `PCFShadowMap`.
- One `EffectPass`: vignette, subtle noise, warm grade, bloom on non-touch only.
  **No `ToneMappingEffect` in the composer** - it washes the image out.
- Sky is a shader gradient dome. Amrai Khera is flat farmland, no hills.
  The HDRI feeds `scene.environment` only, **never** `scene.background`.

## 9. Assets, licences, budgets

- CC0 first, CC BY second (credit in `docs/CREDITS.md`), NC never, unknown never.
  Poly Haven and ambientCG are the default sources.
- `public/assets/` under 56 MB (raised 27 Oct: the 56 MB cap was blocking the geometry-based materials she asked for; she deferred load time until the game is done), any model under 5 MB, textures 1K max (512 props).
  Runtime: under 400k triangles, under 150 draw calls (aim 120 per zone).
- Shrink every new model: `node tools/shrink.js <in> <out.glb> [triangleBudget]`.
- Run `npm run check-budget` before every commit touching `public/assets`.

### Choosing textures (tech lead's call, 2026-10-23)

- **Poly Haven first.** Its sets are photoscanned and include real normal, roughness
  and displacement maps. ambientCG second. Kenney only for UI, never for surfaces.
- **Always download the highest resolution available, then downscale to 1K yourself.**
  A 1K downscale of a 4K scan looks far better than a native 1K file.
- A set is only usable if it has a normal map AND a roughness map. Colour-only
  textures read as flat paint and must not be used on any surface.
- Prefer one shared trim sheet for frames, plinths and bands over per-object textures:
  better quality per megabyte and fewer draw calls.
- Vary tiling scale per surface so repetition is not visible at playing distance.
  Check this in the screenshot, not in theory.

### Loading time (hard rules, this is a browser game)

- Total `public/assets/` stays under 56 MB (raised 27 Oct: the 56 MB cap was blocking the geometry-based materials she asked for; she deferred load time until the game is done). Non-negotiable.
- Textures: 1K maximum, 512 for props, WebP. Compress the five largest textures to
  KTX2 if the total creeps over budget.
- **Nothing in the opening frame may wait on a download.** The title screen must appear
  before assets finish loading.
- Reuse materials across objects. One plaster material for every wall, one tile
  material for every roof. Never a unique texture set per building.
- Instance everything repeated: trees, crops, background houses, props, animals.
- If a quality improvement pushes the budget over, the fix is better reuse, not a
  smaller texture. Report it rather than silently dropping resolution.

### Realism comes in this order, do not skip ahead

1. Lighting and HDRI environment
2. Material response: correct normal and roughness maps
3. Texture resolution where the camera actually gets close
4. Mesh detail, last

A scene with great lighting and plain geometry reads as real. A detailed mesh with flat
textures reads as a toy. Spend effort in that order.

## 10. Verify before reporting

Which checks run for which change is governed by `docs/efficiency.md`'s verification
tiers (ORDER-24NOV, her yes 24 Nov) - read that, not a fixed list here. In short: low
risk gets the fast chain (`npm run build:unchecked` + the four instant checks), risky
changes (movement/collision/vehicles/materials/loaders/main.js boot/config/>8 files)
get the full `npm run build` + `node tools/regression-check.js`, and the full chain
also runs every 6th run regardless. A failing check is never loosened or skipped to
get a commit through. "It built" is never evidence on its own - look at what a
screenshot check shows when one runs.

**One screenshot of one moment proves nothing about anything that changes over time**
(accumulating rotation, a follow spring, a collision response). Check across a real
span of play when a visual check runs at all.

## 11. You may not grade your own work

- `docs/FINISH_LINE.md` is written by the art director. **You may tick a box only with
  a named screenshot as proof. Never reword, downgrade or cut an item.**
- If an item is impossible, write the question in `docs/NEEDS_YOU.md` and continue.
- `docs/ART_REVIEW.md` holds the art director's PASS/FIX/FAIL verdicts. Read it every
  cycle, rework FAIL then FIX first, append "Reworked" lines, **never edit a verdict.**

## 12. Scratch files and git

- Never `rm` anything. One-off scripts go in `tmp/` (gitignored) and stay there.
- Commit on `main` with clear messages, push after every visible improvement (hourly
  at least), then confirm the GitHub Actions run goes green for that commit.
- Never touch `../Village nostalgia` or the reference folders.

## 13. End every reply with this exact line (plain text, never in a code box: her rule 8 Dec, code boxes are only for things she pastes; any test ask = a clickable game link with bullets of what to test)

```
LINK: <url or 'not yet'>. YOU: <exactly what I must do, or 'nothing'>. NEXT: <what I will do next>.
```

## NO STANDALONE SHRINES. Her order, 7 Nov. Permanent.
She does not want the small field shrines, roadside shrines or shrines under trees
(the little plinth-with-dome-and-flag kind). Never place one again, anywhere, including
as long-walk fillers. The temple, the Jain mandir, the masjid and the gurudwara are
PLACES and stay. The small shrine inside the temple compound is part of the temple and
stays. Anything else shrine-shaped standing on its own: remove on sight.
This includes mazars and majars (the roadside one under the johad neem and the domed one by
the dairy were both removed 7 Nov on her order). Never place one again.
