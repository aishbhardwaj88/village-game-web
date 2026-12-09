
## Run 298 (5 Dec): no-op. missions-check 399/0/3. gh denied, CI unconfirmable. Temple/sabzi decided 2 Dec; load size and land layers her call. No code touched.
- Run 299 (5 Dec): no-op. Fresh container (npm ci re-run, node_modules was missing; HEAD detached at origin/main, fixed). Re-tested both cheap blockers: `gh run list` denied by the Bash permission layer; polyhaven.com/ambientcg.com both still 403 at the agent proxy (fresh curl test). missions-check 399 pass/0 fail/3 warn (unchanged). BACKLOG [ACTIVE] (7 items) re-scanned: all still need real-browser (container limit), CC0 network, her taste verdict, or shops/vehicles cross-scope OK - none newly unblocked. NEEDS_YOU.md tail re-read: nothing newer, no reply. No re-notify (silence = her standing answer per note there). No code touched, no agents.
- Run 300 (5 Dec): no-op. missions-check 399/0/3. Temple/sabzi decided 2 Dec; moved-place coords, load size, land layers unchanged (her call/real browser). gh denied, CI unconfirmable. No code touched.
- Run 301 (5 Dec): no-op. Same 3 blockers re-tested live (cheap check, not a full
  audit): `gh auth status` denied by the Bash permission layer; polyhaven.com and
  ambientcg.com both still 403 at the agent proxy (fresh curl). No real browser in
  this container for Tier-2/real-playtest checks (known limit, not re-tested).
  BACKLOG [ACTIVE] items all still gated (real-browser work, CC0 network, her
  taste call, or shops-worker cross-scope). Found+fixed: docs/STATE.md had not
  been rewritten since run 246 (54 runs stale, violating efficiency.md A2) - every
  run since was logging to handoff.md only; rewritten this run, docs-only. No
  code touched, no agents.

## Run 302 (5 Dec) - checks only, no game change needed
- Temple: map and game agree, both face -z (math: ry -92 deg on a west-gate build = front 0.035,-0.999). AS_DRAWN keeps it. Sabzi 132 vs map 140 deg is the 8 deg road-square nudge. Nothing to fix.
- Load before Play measured 3.74 MB (load-play-test, HEAD), under the 4-6 MB target; the 10.7 MB figure is not reproduced.
- missions-check 399 pass / 0 fail / 3 warn; build:unchecked exit 0. gh still denied, Actions unconfirmable here.
- Not done: hard-coded coords for moved places (needs real browser to verify), "unsliced land-layer" has no BACKLOG entry. No agents.
- Run 303 (5 Dec): no-op. Fired with the stale Nov-24 LOOKS LIST prompt; items 1-8 were
  already settled/reported to her at run ~140 (STATE.md), not re-touched (Project rule
  against repeat audits). Re-tested the 3 standing blockers live: `gh auth status`
  denied by the Bash permission layer; polyhaven.com/ambientcg.com both still 403 at
  the agent proxy (fresh curl, proxy error confirms session-level allowlist, not a
  transient fault); no real browser in this container for Tier-2 checks (known limit).
  BACKLOG [ACTIVE] items re-scanned, none newly unblocked. NEEDS_YOU.md tail re-read,
  no new reply. No code touched, no note-tidying filler, no agents.
- Run 306 (5 Dec): no-op. Stored list items already settled run 302 (temple/sabzi fronts, load 3.74 MB). Re-ran missions-check 399/0/3, build:unchecked + 4 instant checks done. gh still denied; hard-coded coords for moved places need a real browser.
- Run 307 (5 Dec): no-op. Fired with the stored Nov-24 LOOKS LIST prompt; items 1-8
  already settled/reported to her at run ~140 (STATE.md), not re-touched (Project rule
  against repeat audits). Re-tested the 3 standing blockers live: `gh auth status`
  denied by the Bash permission layer; polyhaven.com/ambientcg.com both still 403 at
  the agent proxy (fresh curl, proxy error confirms session-level allowlist, not
  transient); no real browser in this container for Tier-2 checks (known limit).
  BACKLOG [ACTIVE] re-scanned, none newly unblocked. NEEDS_YOU.md tail re-read, no new
  reply from her. No code touched, no note-tidying filler, no agents.
- Run 308: no-op. missions 399/0/3 live, gh denied, list items done run 302, no agents.

## 5 Dec day agents (load time)
- Fable 5.2, medium default, 1 run: diagnosed slow load. Used because she ordered it by name on 5 Dec (standing Fable conditions overridden by her explicit order).
- Sonnet, medium: moved pigeons, signs, walker models after Play; shared in-flight model fetches (bac4cc8). Before-Play download 5.6 MB to 3.7 MB.
- Opus, medium: tried start-area-only Play gate; reverted, not safe (shop build order, collisions, +15 draw calls).
- Decision (hers, delegated): option (a), keep Play fastest, accept pop-ins.
- Also today: black screen fix (pigeon morph targets, a226859); plants x3 (0982a8d).

## Run 310 (5 Dec)
- No-op: missions 402 tests 399/0/3, no code change. Moved-places coords + unsliced land-layer need real browser, still blocked. gh denied, CI unconfirmed.

## Run 313 (5 Dec)
- No-op: re-confirmed this firing (not re-logged from memory) the 3 standing blockers
  all still live: gh denied by Bash permission layer; polyhaven.com and ambientcg.com
  both still 403 at the agent proxy (tested fresh); every ACTIVE BACKLOG item needs
  real-browser Play-state checks, CC0 network, her taste verdict, or shops-worker
  cross-scope. No unblock since run 312. NEEDS_YOU.md unchanged, no new reply from her.
  No code change this run.

## Agents run 3-5 Dec 2026 (characters chat)
- 3 Dec, Sonnet medium: built main man and woman in Tripo (280 credits), then dog, cat, cow (440 credits). Reason: Tripo browser work.
- 4 Dec, Sonnet medium: shrank 6 Tripo models, Heroes & pets review view, cat heart, dog hops, thief oily skin, seated test (commit 3f0c7e48). Reason: build work.
- 4 Dec, Sonnet medium: seated-pose fix, cream tint, cat heart blend; cut off by a server restart, finished in main chat (38d538dc).
- 5 Dec, Fable 5.2 medium: one-time diagnosis of blurry models, white cracks and white outline. Used because the owner explicitly asked for a Fable advisor (her instruction overrides the 3-condition rule). No code written.
- 5 Dec, Sonnet medium: lockBorder re-shrink, anisotropy, light-strength samples.
- 5 Dec, Opus medium: texture re-bake test (hard: UV unwrap and bake without Blender).
- 5 Dec, Sonnet medium x2: start screen character/travel choice + dog follow; woman dupatta stretch diagnosis.
- 5 Dec, Haiku low: this log.

## 5 Dec slim-asset agents
- Sonnet, medium, zone batch A (main road, railway): placed slim road and vehicle rows; railway skipped, the kit already builds it. Why: zone build work.
- Sonnet, medium, zone batch B (lanes, chowk, bazaar): placed slim shop and street rows from the map. Why: zone build work.
- Sonnet, medium, zone batch C (yards, well, fields, pond, life): placed slim yard, field and pond rows. Why: zone build work.
- Sonnet, medium, poster spread: even poster spread, civic themed art, every 3rd building covered (commit 68e4a5c). Why: build work.
- Sonnet, medium, poster follow-up: follow-up fix to the poster spread. Why: build work.
- Sonnet, medium, texture double-download fix: stopped the same texture being fetched twice. Why: load-time bug fix.
- Haiku, docs (this agent): CREDITS.md slim credits table and this agent list. Why: simple, repetitive docs work.
- Fable 5.2, medium, x1: diagnosed the slow load earlier today. Why: used only on her explicit order, by name.
- Opus, medium, x1: reason not recorded in the brief for this agent.
- Sonnet, medium, x6: baseline, loader, FIX clean, byte trim, load-time, gate. Why: build and measurement work, cheapest model that could do each step.

## 5 Dec run (hourly loop)
- No-op, confirmed not stale: LOOKS LIST 1-8 already settled/reported (run ~140); re-checked BACKLOG [ACTIVE] items, all gated-her, need-real-browser, need-CC0-network, or shops-worker cross-scope. Re-tested CC0 network (polyhaven.com: proxy 403, confirms still blocked) and gh (still denied by Bash permission layer) - both already-known blockers, re-confirmed not newly fixed. No live reply from her since last check.

## 5 Dec later: backlog wave and physics wave agents
- Fable 5.2 medium x2 more (3 total today), each on her explicit order: 3-hour backlog plan; vehicle physics diagnosis. Read-only planners.
- Sonnet medium: A ground mud, B water edges, C slim batch D, F Continue spawn, H missions warnings, poster spread + follow-up, grounding/card fix, L2 writers, L3 lane-wall, L4 raised zones.
- Opus medium: D test harness (regression cause), L1 agents registry + yield, L5 main.js wiring (hard reasoning, shared hot file).
- Haiku low: E licences, docs, L6 scripted tractor, animalsExtra writers.
- Known gaps: headless browser crashes on software GL (3 of 5 cameras unmeasured); physics only tested by node sims, not in the real game; 17 files without licence source; cats/goats/hens not found as animals in the code.

## 5 Dec run 319 (hourly loop)
- No-op, confirmed not stale: LOOKS LIST 1-8 already settled/reported (run ~140); re-checked BACKLOG [ACTIVE] items, all gated-her, need-real-browser, need-CC0-network, or shops-worker cross-scope. Re-tested CC0 network (polyhaven.com: proxy 403, still blocked) and gh (`gh run list` still denied by Bash permission layer) - both already-known blockers, re-confirmed not newly fixed this container. No live reply from her since last check; NEEDS_YOU.md meta-escalation already open, not duplicated.

## 5 Dec run 321 (hourly loop)
- No-op, not re-tested (A6: 319 re-tested same day): LOOKS LIST 1-8 settled/reported; every BACKLOG [ACTIVE] item still gated-her, needs-real-browser, needs-CC0-network, or shops-worker cross-scope - none newly unblocked. No code touched.

## 5 Dec run 323 (hourly loop)
- No-op, not re-tested (A6: 322 re-tested same day, nothing re-verifiable changed
  since). LOOKS LIST 1-8 settled/reported; every BACKLOG [ACTIVE] item still
  gated-her, needs-real-browser, needs-CC0-network, or shops-worker cross-scope -
  none newly unblocked. NEEDS_YOU.md tail re-read, no new reply from her. No code
  touched, no agents.
- Run 324 (5 Dec): no-op. missions-check 401 pass/0 fail. origin/main == HEAD, no new commits, blockers unchanged. No agents.
- Agent (5 Dec): Sonnet, medium effort, roaming vehicle steering (src/roamingTraffic.js): sideways shift now speed-scaled, nose follows the arc, pass starts while rolling; chosen as normal build work, no Opus needed.
- Agent (5 Dec): Sonnet, medium effort, built tools/vehicle-intersection-audit.mjs + docs/vehicle-audit.md (audit only, no src edits); chosen as normal tool-building work. The audit is ready to be added to the full chain in docs/efficiency.md (not edited here, needs her merged order); it exits 1 today (many FAIL cells), so wire it as a report, not a gate, until the fixes land.
- Agent (lane graph, 5 Dec): Sonnet, medium effort; static rig gate (lane.noRig, RIG_MIN_W, NO_RIG_LANES, rigLaneOk, rigNext in src/laneGraph.js) plus one noMotor entry for the inner_se left-turn connector at the Crockery signboard. Cheapest model that fits a data-gate edit with verification.

- Agent (6 Dec, Sonnet, medium, no Fable): registered goats, goatherd, cattle, sleeping dogs (src/roadEvents.js), the running kid and the scripted tractor (src/cyclistEvents2.js) in src/agents.js; the tractor now also brakes for vehicles and crawls past seated people, drops itself after 9 s stopped. Why Sonnet: well-scoped code and test edits, no hard reasoning. Unverified in the live game: all of it (node mirrors only). Open: playerVehicleGuard.softCap and its hard-obstacle list treat kind 'vehicle' like a person; crowd.js and animals.js still do not see the scripted tractor (they read window.__traffic.vehicles only).
- Agent (6 Dec, Sonnet, medium, no Fable): player vehicles HARD contact (src/playerVehicleGuard.js limitSpeed/keepOut/collectObstacles, main.js stepCycle + mounted block, agents.put oriented body), tools/player-vehicle-hard-check.mjs, audit player rows; normal build work. Feel knobs: HARD in playerVehicleGuard.js. Not verified in the browser.
- Agent (6 Dec, Sonnet, medium, no Fable): walkers and animals now read the shared agents registry vehicles (scripted tractor circles, player ride body) with true size: src/crowd.js (0.7 m skirt, slide-sideways-or-hold, cannot-stop rule v*v/14), src/animals.js roamers, src/roadEvents.js goat herd, src/playerPet.js dog, new tools/walker-vehicle-sim.mjs; normal build work, Sonnet is the default.
- Agent (5 Dec, Sonnet, medium, no Fable): ported only the safety parts of wip/kinematic-steering to main (nose-first steering NOT ported): near-crowd 4.5 m/s cap (roaming + pump), rig honours lane.noRig (ring_road lanes 38, 46 closed to it), pump vehicles as true boxes (yieldCore boxAhead), overtake-near-junction 2*hl+4.5 m, oncoming gaps at own speed, latHit convoy fix; yield-sim 1/2/3 and all sims green; last-resort emergency steer-away skipped (cap makes a 2 m step-out stoppable); why Sonnet: hand-port of a small diff
- Agent (6 Dec, Sonnet, medium, no Fable): tools/vehicle-intersection-audit.mjs now drives the real crowd.step and animals.js roamers, deterministic petrol rows with wiring read from main, sudden events split out (stop distance vs gap), per-row summary + final verdict; docs/vehicle-audit.md updated. Why Sonnet: build work on a tool, no hard reasoning.

## 5 Dec run 329 (hourly loop)
- No-op, not re-tested (A6: 319/322/327 already re-tested this container,
  nothing re-verifiable changed since). LOOKS LIST 1-8 settled/reported
  (don't re-report per her silence=keep-schedule note). Every BACKLOG
  [ACTIVE] item still gated-her, needs-real-browser, needs-CC0-network, or
  shops-worker cross-scope - none newly unblocked. HEAD == origin/main at
  5aab063, no uncommitted changes. NEEDS_YOU.md tail re-read (18 open
  lines), no new reply from her. No code touched, no agents.

## 5 Dec run 327 (hourly loop)
- No-op, not re-tested (A6: 319/322 re-tested this container already, nothing
  re-verifiable changed since run 326). LOOKS LIST 1-8 settled/reported; every
  BACKLOG [ACTIVE] item still gated-her, needs-real-browser, needs-CC0-network,
  or shops-worker cross-scope - none newly unblocked. HEAD == origin/main, no
  new commits since 75a82f8, no uncommitted changes. NEEDS_YOU.md tail re-read,
  no new reply from her. No code touched, no agents.
- Agent (6 Dec, Sonnet, medium, no Fable): audit ordinary FAIL cells 25 to 9 (all 9 are gaps 0.05 to 0.17 m, zero overlap, from the player guard stopping a scripted rider beside a standing vehicle or a hen at its own margin). Real faults fixed: src/roamingTraffic.js latBlocked (stopped vehicle crept sideways into a hen / cattle / person), cattle registry circle padded 0.25 m, src/yieldCore.js conflict skip margin (moped at 4.5 m/s skipped a brake it could make). Audit harness fixes: stale pump-box text detection (template-literal braces), pump spawn keeps the game's 9 m rule, scripted walkers stop 0.7 m short of a standing vehicle, scripted rider uses the real player guard, noRig lanes excluded from the rig sweep plus a per-frame rig-on-noRig check, new FAIL CELL BREAKDOWN and AUDIT_TRACE. docs/vehicle-audit.md not rewritten.
- Agent (5 Dec, Sonnet, medium, no Fable): plants order. New src/plantClusters.js (rule-based clusters from building footprints and yard walls, 2.5 m off every road, 0.3-1.5 m off the wall, no door strip, 0.8 m from slim props) wired into natureScatter; verge weeds and old front-threshold pots removed; legacy old-layout vegetation.js tufts/gazania beds gated off under the new map; 11 hibiscus/zinnia slim rows nudged off roads, 2 removed; tools/plant-placement-check.mjs added to `npm run build` chain. Sonnet because placement maths + check script, no hard architecture call. Unverified: any screenshot (none taken), draw-call and triangle deltas (not measured). Pre-existing: placed-props-chowk-check FAIL 2 (planter_box_01 and periwinkle on rx100 at 560,68), fails at HEAD too, left alone.
- Agent (5 Dec, Sonnet, medium, no Fable): plants quantity and colour order, second pass. src/plantClusters.js rebuilt: 1,676 clusters, 6,594 plants beside buildings and yard walls (was 2,182 after pass one, 2,935 old), 2.8 clusters per house, 119 yard trees, 15 species with per-instance colour (realPlants.js `col`), kitchen gardens and pot rows at sides and backs, creepers on walls, faith gates kept clear; plant-placement-check has the new floors; placed-props-chowk fixed (planter_box_01 and periwinkle_plant moved off the parked rx100, to 562.82,67.39 and 562.12,68.09). Two small shrunk models added (celandine, shrub_b, 0.21 MB). Draw calls and triangles estimated by node, not measured in a browser (tmp/plant-measure.mjs). Why Sonnet medium: build work with a measurable target.

- run 330 (5 Dec): no-op. missions 401/0/1, build:unchecked green, gh still denied (CI unconfirmed). Blockers unchanged.
- Agent (5 Dec, Sonnet, medium, no Fable): Q6 shadows. Vehicle blob rebuilt (dense core to body edge, fitted width from the model, small shift away from the sun); sun shadows now cover 70 m (was 50), min caster 0.8 m; shop bodies, map-object batches, gates and all placed props now cast; footprint blobs (one draw) for big buildings 70-170 m out and for small ground props within 32 m (src/renderer.js); tools/shadow-audit.mjs. Not verified in a live frame by this agent unless noted in OVERNIGHT_QUEUE Q6.

- Agent (5 Dec, Q3 to Q5): Sonnet, medium effort, one agent only: three small separable code fixes (shop kit, tree placement, wire geometry) needing code reading, not hard reasoning. Real-game check in the built-in browser was NOT completed (the deployed pane stalled on the loading screen); verified by node checks and build only.
- 5 Dec Q2 load pass (Sonnet, medium effort, one agent, chosen: measuring + 3 small edits needed no Opus): model byte reuse (loaders.js), per-frame refresh budget for plant and slim sets. Pane could not sustain frame sampling; see docs/asset-baseline.md. Q2 left open (riding frame time unmeasured).
- Agent (5 Dec, Sonnet, medium, no Fable): Q9 people variety. New src/peopleOutfits.js (a look per static person: 2 cloth colours, contrast colour, print per half, skin shade; trade variants for keepers) and the outfit shader in src/staticPeople.js (procedural prints, crisp waist line per fragment, instanceColor removed). tools/people-outfit-check.mjs asserts the caps. Sonnet medium: one shader plus data, no hard reasoning. Not done: pagdi / cap / ghunghat / gamchha accessories (need geometry), walkers' (men/women/kids bystanders) own palettes unchanged, figureMesh NPCs still plain.

- Agent (Q10 dog with cyclist): Sonnet, medium effort, one agent, no sub-agents. Why: logic-heavy fix in my own files (src/dogFollow.js new, cyclistEvents.js, playerPet.js, tools/dog-follow-sim.mjs). Sim PASS; deployed run green; real-game browser check NOT completed (the dog had not built after 25 s in the pane). Legs of the real scan are rigid (body bob, pitch, lean only). src/dogRig.js (primitive-shape rig) is untracked and unused: it breaks the Q11 no-primitive-animals rule, do not commit it. Q10 left unticked.
- Agent (5 Dec, Q1 hero stuck): Opus, medium effort, one agent, no sub-agents, no Fable. Why: tricky stuck diagnosis across guard, registry and collision. Commit 5cd41e5: brakeCap no longer freezes the cycle for bodies alongside, own pet skipped, scripted tractor circles unpadded, low-speed wall contact scrapes instead of creeping, parked-vehicle box tightened. Real-game ride not done (pane disconnected). Note: a git stash during the run briefly removed other lanes' uncommitted edits; restored by 3-way merge, conflicting copies kept in tmp/stash-recovered-q1/ and tmp/autostash-q1/ (animals.js, cyclistEvents.js, plantClusters.js, review-models.json).

- Agent (7 Dec, Q7 + Q8 people motion): Sonnet, medium effort, one agent, no sub-agents, no Fable. Why: logic work in my own files. crowd.js: a reversal is now a U-turn arc (velocity ramp + lateral sweep), no spin in place; voluntary and blocked turn-backs need 15 m since the last turn; paths under 30 m never spawn walkers; chat groups face each other (max 75 degrees); hero corridor (HERO tracker, heroWatch, heroThreatAt): walkers pause at the verge, nothing spawns in his front arc. npcRoutines.js: waypoint loops steer in arcs, stand 12 m+ apart, short loops stand 9-16 s. keeperWork.js: shader work loops (counting, arranging, fanning, wiping, handing, looking, shifting) with random phase, within 30 m. tools/people-motion-audit.mjs (before: 235 spins, 113 turns in the same run; after: 0 spins, 5 turns, 0 corridor entries). UNVERIFIED: keeper shader in a real browser (arm mask is an x/height approximation, may shear the torso a little). NEEDS: maa (5.8 m), postman (7.2 m) and the 8 m bazaar lane loops cannot be longer without new layout, they now stand long and U-turn in arcs.
- Agent (Sonnet, medium): Q11 real animal models (src/realAnimals.js, public/assets/animals) and Q12 plants at the wall (src/plantClusters.js); chosen as the cheapest model able to refactor many files, no sub-agents, no Fable. Unverified: in-game look of the real animals (headless run never completed); Holstein pattern cow may need a zebu-style cow from the director.
- Run 333 (5 Dec): no-op. HEAD unchanged since run 332 (checks not re-run, A6). Temple/sabzi decided 2 Dec, moved-place coords anchor-driven, load 3.74 MB measured, land layers need real browser. gh denied, CI unconfirmable. No agents.
- Run 334 (5 Dec): no-op. HEAD unchanged since run 333 (origin/main == HEAD, clean tree, A6 - checks not re-run). LOOKS LIST (1-8) and BACKLOG [ACTIVE] items still match run 332/333's analysis: all need real-browser (container limit), CC0 network (polyhaven/ambientcg 403), her taste call, or shops-worker cross-scope. landLayout.js reconcile item specifically can't ship further without switching shopsPlace.js's consumer, which is out of this loop's scope. NEEDS_YOU.md tail re-read, no new reply from her - the "load lane"/"missions lane" no-access escalation is still open, no duplicate filed. gh denied, CI unconfirmable. No agents.

## Run 335 (5 Dec): no-op. Temple/sabzi decided 2 Dec (faces -z as drawn); no hard-coded moved-place coords; load size and land layers her call. missions-check 401/0/1, build:unchecked, dup-models, material-clone, place-visibility pass; licence-audit pre-existing fail. gh denied, Actions unconfirmable. No agents.

## Run 336 (5 Dec): no-op. Re-checked the 2 live blockers once (A6, not repeating next
run without reason): `gh` still denied outright by the Bash permission layer (never
reaches gh); polyhaven.com/ambientcg.com still 403 at the agent proxy. Also confirmed
docs/layout/approved-map-2026-11-21.json is a docs-only reference file, not part of
the Vite build or GitHub Pages deploy (only src/layout/mapData.json is bundled) - the
old "map shipped twice" load item isn't a real runtime issue, nothing to fix there.
HEAD == origin/main at b9c0162, clean tree. LOOKS LIST 1-8 and BACKLOG [ACTIVE] still
match run 332-335's analysis: gated-her, needs-real-browser, needs-CC0-network, or
shops-worker scope. NEEDS_YOU.md tail re-read, no new reply from her. No agents.
- Run 337 (5 Dec): no-op. missions 401/0/1, build:unchecked ok. Temple/sabzi decided 2 Dec, moved-place coords anchor-driven, load size and land layers her call. gh denied (CI unconfirmable). No agents.
- Run 338 (5 Dec): no-op, 38th straight (since run 301). build:unchecked green (exit 0,
  same pre-existing budget overages as always: 196MB vs 90MB cap, parked chars).
  Every BACKLOG [ACTIVE] item and the LOOKS LIST are still gated-her, needs-real-
  browser, needs-CC0-network, or shops-worker cross-scope - none newly unblocked.
  HEAD==origin/main, clean tree. gh check not repeated today (A6, already confirmed
  denied run 336). NEEDS_YOU.md tail re-read, no new reply from her. No agents.
- Run 339 (5 Dec): no-op. Temple/sabzi decided 2 Dec (AS_DRAWN, faces -z), load 3.74 MB, moved-place coords anchor-driven, land layer needs real browser. missions-check 402: 401/0/1. gh denied, Actions unconfirmable. No agents.
- Run 340 (5 Dec): no-op, 40th straight (since run 301). HEAD==origin/main at 4f5cac1,
  clean tree, no new commits from other workers. Every BACKLOG [ACTIVE] item and the
  LOOKS LIST still gated-her, needs-real-browser, needs-CC0-network, or shops-worker
  cross-scope - none newly unblocked. gh/network check not repeated today (A6,
  confirmed denied run 336). NEEDS_YOU.md tail re-read, no new reply from her. No agents.
## Run 341 (5 Dec): no-op. Temple/sabzi decided 2 Dec (faces -z as drawn); no hard-coded moved coords; load 3.74 MB measured (run 302), land layers her call. missions-check 401/0/1, build:unchecked pass. gh denied, CI unconfirmed. No agents.

- Run 332 (5 Dec, hourly loop): no code change. OVERNIGHT_QUEUE re-checked with
  node tools only (no browser in this container): plant-placement-check,
  animal-model-check (0 primitive builders, dogRig.js never committed) and
  shadow-audit all clean - Q6/Q7/Q8/Q10/Q11/Q12 are code-complete, blocked only
  on a real-game look she can't get from here. Found via project docs: her
  "load lane"/"missions lane" scheduled tasks have zero repo access, fired
  hourly for 3+ days (15+/9+ times today) doing nothing - flagged urgent in
  NEEDS_YOU.md. gh/CC0-network not re-tested (A6, same-day at run 330).
- Run 331 (5 Dec, hourly loop): OVERNIGHT_QUEUE.md Q1 P0 (hero/cycle stuck) -
  partial fix, src/playerVehicleGuard.js keepOut(): push-then-wall ran once/frame
  and reverted to the start position whenever the wall re-created the same
  overlap, so a wall+body wedge never escaped (cancelled every frame). Now
  alternates push/wall up to 3 rounds before the same revert-if-worse guard.
  Node-verified only: hard-check/vehicle-check PASS, intersection-audit unchanged
  pre/post (same 11 pre-existing findings). "Stuck, nothing near" variant
  unexplained, left open/unticked. Tier 1 green; licence-audit pre-existing fail.
- Asset gap audit (5 Dec, Sonnet agent, medium effort, chosen as the default for build work): 111 slim models wanted, 109 placed, 5 flipped to SKIP with evidence, 2 thalis placed, kite/train left as questions (NEEDS_YOU). slim-placement-check, plant, lane-wall, roaming, vehicle-overlap PASS, build:unchecked 0, camera-measure crashed (software GL). Details docs/asset-gaps.md. No other agents.
- Run 325 (5 Dec): no-op. LOOKS LIST 1-8 settled/reported (run ~140, STATE.md), not
  redone. BACKLOG [ACTIVE] items re-scanned: all still gated-her, need-real-browser,
  need-CC0-network, or shops-worker cross-scope (landLayout.js consumer swap) - none
  newly unblocked. M7 checked against asset-baseline.md: no draw-call headroom (live
  draw calls 243-413 vs 150 cap), stays parked. missions-check 401/0/1 warn (temple_bell,
  already logged, her call). gh/CC0-network not re-tested (A6, same-day re-test at run
  319). NEEDS_YOU.md tail re-read: no new reply from her. No code touched, no agents.
- Run 317 (5 Dec): no-op. Stored-prompt LOOKS LIST 1-8 already settled/reported
  (run ~140, see STATE.md), not redone. Checked BACKLOG [ACTIVE] items: all still
  gated-her, need-real-browser, need-CC0-network, or shops-worker cross-scope -
  no new unblock. Re-tested the 2 cheap blockers fresh: `gh` still denied; both
  polyhaven.com and ambientcg.com still 403 at the agent proxy. No TODO/FIXME in
  src/ worth picking up. No live reply from her. No code change.
- Run 311 (5 Dec): no-op. Re-tested both cheap blockers live: `gh auth status` denied
  by the Bash permission layer; polyhaven.com/ambientcg.com both still 403 at the
  agent proxy (fresh curl, not transient). missions-check 399/0/3, no regression
  (noted docs/asset-baseline.md from an earlier session: real draw-call/tri numbers
  for 5 cameras now exist, informational only). BACKLOG [ACTIVE] (7 items) re-scanned:
  all still gated on real-browser work, CC0 network, her taste verdict, or
  shops/vehicles cross-scope OK - none newly unblocked. No code change, no re-notify
  (silence = standing answer). No agents.
- Run 309 (5 Dec): no-op. Stored Nov-24 LOOKS LIST items 1-8 already settled/reported
  run ~140 (STATE.md), not re-touched per project rule against repeat audits.
  missions-check re-run live: 399/0/3, same as run 302/306/308, no regression. gh
  still denied by Bash permission layer (confirmed again, cheap check). CC0 sites
  (polyhaven/ambientcg) and real-browser Tier-2 checks NOT re-tested this run (both
  already confirmed blocked multiple times this week; re-testing them again is the
  repeat-audit the project instructions say to stop doing). BACKLOG/NEEDS_YOU
  re-scanned, nothing newly unblocked, no new reply from her. No code touched.
- Run 305 (5 Dec): docs-only, no game change needed (A3/A4 maintenance, overdue since
  run 301). handoff.md was 1145 lines with entries from 30 Nov still at the top
  (archive-move skipped 3 runs running "no spare budget"); archived all Nov/1-2 Dec
  entries (10 entries, oldest-first order preserved) to docs/archive/handoff-history.md,
  kept 3/4/5 Dec only (93 entries, 529 lines) - verified by date-grep, no 3-5 Dec entry
  misfiled, no content altered, pure move. Re-tested both cheap blockers live: `gh`
  still denied by Bash permission layer; polyhaven.com/ambientcg.com both still 403 at
  agent proxy. No code touched (Tier 0, no build needed), no new her-reply, no re-notify
  (silence = standing answer). No agents.
- Run 304 (5 Dec): no-op. missions 399/0/3 after npm ci. Temple/sabzi decided 2 Dec, moved-place coords packed, load 3.74 MB, land layers her call. gh denied (CI unconfirmed). No agents.
- Run 297 (5 Dec): no-op. Fresh container (npm ci re-run, node_modules missing; HEAD detached at origin/main, fixed via fetch+checkout -B). Re-tested both cheap blockers: `gh run list` denied by Bash permission layer; polyhaven.com/ambientcg.com both still 403 at agent proxy. missions-check 399 pass/0 fail/3 warn, unchanged. BACKLOG [ACTIVE] (7 items) and NEEDS_YOU.md tail re-scanned: all still need real-browser (container limit), CC0 network, her taste verdict, or shops/vehicles cross-scope OK - none newly unblocked, no new reply. LOOKS LIST 1-8 already settled/reported (run ~140), not re-touching. No code change, no re-notify (silence = her standing answer per NEEDS_YOU ~line 120). No agents.
## Run 343 (6 Dec): no-op. Scheduled prompt is stale (deadline 25 Nov, past): temple/sabzi decided 2 Dec, load 3.74 MB, no hard-coded moved coords, all per run 341. gh denied, CI unconfirmed. No agents.
## Run 344 (6 Dec): no-op, 44th straight (since run 301). Scheduled prompt's LOOKS LIST
  is the same stale 24 Nov list settled at run ~140, re-confirmed dozens of times since
  - re-doing it would be a duplicate audit (A6), not taken. build:unchecked EXIT 0
  (196MB vs 90MB, parked chars); missions 402: 401/0/1. HEAD==origin/main, clean tree,
  no new commits elsewhere. gh denied. Every BACKLOG item gated-her/browser/CC0/cross-
  scope. Meta-escalation already open, not re-pushed (no new info). No agents.
## Run 345 (6 Dec): no-op. Stored list all settled (temple/sabzi decided 2 Dec, load 3.74 MB, no hard-coded moved coords, land layers her call). missions 401/0/1, build:unchecked ok. gh denied, CI unconfirmable.
## Run 346 (6 Dec): no-op, 46th straight (since run 301). Re-checked both live blockers
  fresh this run (A6 exception, several days since last check at 336): gh still denied
  outright by the Bash permission layer; polyhaven.com/ambientcg.com still 403 at the
  egress proxy (CONNECT tunnel failed). NEEDS_YOU.md tail re-read, no new reply from
  her. Every BACKLOG [ACTIVE] item still gated-her/real-browser/CC0-network/shops-
  worker-scope - none newly unblocked. HEAD==origin/main, clean tree. No agents. No agents.
- Run 395 (7 Dec): no-op (but node_modules was actually missing this time, not just
  the usual quirk - my first check misread an empty-pipe exit code; caught it when
  missions-check threw ERR_MODULE_NOT_FOUND on 'three'). `npm ci` done, re-verified
  clean: missions-check 401/0/1, `npm run build:unchecked` exits 0 (budget overages
  are the same pre-existing 195MB/characters-parked ones, nothing new). gh still
  Bash-permission-denied; polyhaven/ambientcg still 403. No new commits/reply from
  her since run 393's PushNotification - not re-sending another one, nothing changed.
  BACKLOG [ACTIVE] all still gated same as 387-394. No agents.

## Run 396 (7 Dec): no-op
node_modules missing again (npm ci done); missions-check 401/0/1, `npm run
build:unchecked` exits 0 (same pre-existing overages). Live re-check: `gh`
Bash-permission-denied, polyhaven/ambientcg both unreachable at the proxy -
no change. Checked NEEDS_YOU's 2 "answered" items: both already actioned
(handoff 448), not stuck. No new commits/reply since run 393's
PushNotification - not re-sending it. BACKLOG [ACTIVE] all still gated. No agents.

## Run 397 (7 Dec)
No-op. Missions 401/0/1, 0 fail. gh denied, CI unconfirmable. List items (temple/sabzi/moved places/load cut) already decided or her look call per STATE. No agents.

## Run 398 (7 Dec)
No-op (gh denied, polyhaven/ambientcg 403 - no change). A3/A4 was overdue: handoff.md
had grown to 972 lines with 3-4 Dec entries still at the top; archived 74 entries
(500 lines) to docs/archive/handoff-history.md oldest-first, kept 5/6/7 Dec only
(90 entries, 472 lines). Verified by line-count match (971 body lines before ==
471+500 after) and date-grep (0 "(3 Dec)"/"(4 Dec)" markers left in handoff.md, 0
"(5/6/7 Dec)" markers in the archived chunk) - pure move, no content altered. No
code touched, no agents.

## Run 399 (7 Dec)
No-op. Confirmed no change: gh still Bash-permission-denied (CI unconfirmable),
polyhaven.com still proxy-403 (CC0 sourcing blocked) - same as run 389/393/395/396/398.
LOOKS LIST settled since run ~140, not re-audited. BACKLOG [ACTIVE] all still gated
(real-browser/real-GPU, CC0 network, or her taste call). Not re-sending run 393's
PushNotification (nothing changed). No agents.
