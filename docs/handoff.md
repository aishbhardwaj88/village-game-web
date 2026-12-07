# Handoff log - one entry per run, max 8 lines, newest on top.
## Run 366 (6 Dec)
Second-loading-screen fix (continuing run 362's Opus profile, real code work, not
stale-list): onStart's posters/traffic/bystanders add materials synchronously; the
first composer.render() after Play used to compile them (the measured 6.3s block).
renderOK now flips only after an awaited preCompile() instead, same mechanism the
pre-Play gate uses - no change to what builds or when, only when it compiles.
build:unchecked (fresh npm ci, node_modules was stale) exits 0, dup/matclone/
visibility pass; licence-audit still fails, pre-existing/unrelated. Full build's
browser checks skipped (container crash, A7) - verified by code read. Pushed.
## Run 362 (6 Dec)
No-op for this loop, but HEAD moved since run 361 (6925e87 -> 4fec395): another
session landed 2 real commits (her-yes character triangle cut to 12k, slim
heavy/school/non-hero models, -16MB/900k tris). Verified them for her: `npm run
build:unchecked` exits 0, check-dup-models/check-material-clone/place-visibility-check
all pass; licence-audit still fails but only on the same pre-existing gaps already
in NEEDS_YOU.md (Tripo plan, 17 old sources, vehicle sources) - nothing new broke.
gh denied again (CI unconfirmable). No new reply from her, no new BACKLOG unblock. No agents.
- Run 356 (6 Dec, hourly loop): no-op, 55th straight since run 301. Fresh container
  (node_modules missing, npm ci rerun). HEAD was detached at a stale local main;
  fetch+checkout -B confirmed HEAD==origin/main, no lost work. Stored LOOKS LIST (1-8)
  and all BACKLOG [ACTIVE] items re-confirmed gated (her taste call, real-browser,
  CC0-network 403, shops-worker scope, or [PAUSED-MAP] per 5a-MAP - landLayout.js's
  own reconciliation item IS the paused-map swap, re-read its file comment, not
  separately actionable). NEEDS_YOU.md tail re-read in full: no new reply from her.
  gh/network not re-checked (already confirmed denied same day, run 354/A6). No agents.
- Run 354 (6 Dec, hourly loop): no-op, 53rd straight since run 301. Fresh container
  (node_modules missing, npm ci rerun). Detached HEAD at origin tip was just a stale
  local remote ref, not a real divergence - fetch+checkout -B confirmed HEAD==origin,
  no lost work, no unpushed backlog. Re-tested both cheap blockers: `gh` still denied
  by Bash permission layer; polyhaven.com/ambientcg.com both still 403 at the agent
  proxy. missions-check 401/0/1, no regression. BACKLOG [ACTIVE] re-scanned incl.
  landLayout.js item: its real-win half is [PAUSED-MAP]+shops-worker cross-scope, not
  actually open. No commits from load/missions lanes since run 332. No code, no agents.
- Run 342 (6 Dec, hourly loop): no-op, 42nd straight since run 301 (sanctioned by this
  loop's own stored prompt: "if nothing is unblocked, write one log line and end").
  node_modules was missing this firing (fresh container) - ran npm ci, re-verified
  missions-check clean (401/0/1, same as STATE.md). No new commits from any other
  lane since run 332 (load-lane/missions-lane still not committing - see NEEDS_YOU.md,
  already flagged, not a dup). gh re-tried, still denied at the Bash permission layer
  (CI unconfirmable). NEEDS_YOU.md tail re-read, no new reply from her. No agents.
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
- Run 287 (4 Dec): no-op. Fresh container (npm ci, HEAD detached at origin/main tip - local cache of origin/main was stale pre-fetch, resolved by `git fetch && checkout -B main origin/main`, no divergence). Re-tested both cheap blockers: `gh auth status` denied by Bash permission layer; polyhaven.com/ambientcg.com both 403 at agent proxy (fresh curl). NEEDS_YOU.md tail and BACKLOG [ACTIVE] (8 items) re-scanned: all still need real-browser (container limit), CC0 network, her taste verdict, or shops/vehicles cross-scope OK - none newly unblocked. LOOKS LIST 1-8 (this run's stored prompt) already settled/reported (run ~140, "Looks fixes ready") per STATE.md, not re-touching per Project rule against repeat audits. No code change, no re-notify (escalation note says treat her silence as "keep the schedule as is"). No agents.
- Run 274 (4 Dec): no-op. Temple/sabzi fronts decided 2 Dec; load 4.63 MB pre-Play (run 266, in target); other items need MAP.md/real browser. missions 399/0/3, build:unchecked ok, gh denied so CI unconfirmed.
- Run 270 (4 Dec): no-op. Temple/sabzi fronts already decided 2 Dec (NEEDS_YOU), load size and start-area gate are her calls, rest needs real browser/CC0. npm ci rerun, missions-check 399/0/3.
- Run 265 (4 Dec): no-op, 11th straight since posters v2 (996fd74). Fresh
  container, HEAD detached at origin/main tip, reset clean, npm ci rerun.
  Re-tested (new day, cheap): polyhaven.com and ambientcg.com both still
  403 at the agent proxy; gh still denied by the Bash permission layer.
  BACKLOG [ACTIVE] and NEEDS_YOU.md re-scanned end to end: no new
  her-replies, nothing newly unblocked (every open item needs her taste
  call, CC0 network, a real browser, or shops-worker cross-scope OK).
  No code change, no agents, no re-notify (unchanged since runs 140/220).
- Run 221 (3 Dec): no-op, 31st straight. Fresh container, HEAD detached,
  reset clean to origin/main, npm ci rerun. missions-check re-run: 399/0/3,
  same as run 220, no regression. NEEDS_YOU.md/BACKLOG.md [ACTIVE] re-scanned:
  no new her-replies, nothing newly unblocked (landLayout.js reconciliation
  is Tier-2/loader-category and this container's browser-based checks are
  known unreliable for exactly that kind of diff, so it can't be verified
  blind here either - same root cause as the other 3 blockers). Same-day
  rule: did not re-test gh/CC0/browser (confirmed blocked run 203+, no
  notification this run, one already sent run 220). No code change.
- Run 220 (3 Dec): no-op, 30th straight. missions-check 399/0/3. gh still denied
  by permission layer (CI unconfirmable). Temple/sabzi/moved coords already done;
  load-size and land-layer slicing need browser/CC0 network. No code change.
- Run 219 (3 Dec): no-op, 29th straight no-op hour. Fresh container, HEAD
  detached, reset clean to origin/main. Same-day rule: gh/CC0/browser not
  retested (confirmed blocked earlier today, run 203+). NEEDS_YOU.md and
  BACKLOG.md [ACTIVE] re-scanned end to end: no new her-replies, nothing
  newly unblocked. The 1 Dec escalation (NEEDS_YOU.md line ~120: same 3
  blockers every hour, real token cost, zero game change, asking her to
  either flip Capabilities network/GitHub settings or slow this schedule)
  is now 2 days stale with no reply - pushed a phone notification this run
  (last one was run ~140) since it's gotten materially worse, not duplicate
  noise. No code change, no agents.
- Run 218 (3 Dec): no-op. Fresh container, HEAD detached, reset to origin/main. gh still denied, no node_modules (missions-check not runnable), no new her-replies in NEEDS_YOU. Temple/sabzi already decided 2 Dec; moved-place coords already packed. Same 3 blockers.
- Run 217 (3 Dec): no-op. Fresh container, HEAD detached, reset clean to
  origin/main, npm ci rerun. NEEDS_YOU.md (123 lines, ~25 open items) and
  BACKLOG.md [ACTIVE] re-scanned: no new her-replies, nothing newly
  unblocked (landLayout.js needs shops-worker scope/her OK; rest need her
  taste call, CC0 network, or real browser). Same-day rule: did not re-test
  gh/CC0/browser again. No code change, no agents. 27th straight no-op
  hour - escalation already open in NEEDS_YOU, not re-added.
- Run 215 (3 Dec): no-op. gh re-confirmed denied by permission layer; CC0 sites
  (polyhaven.com) re-confirmed 403 at agent proxy. NEEDS_YOU.md tail re-scanned:
  no new her-replies (still ~25 open items awaiting her call/taste/laptop-play).
  BACKLOG.md [ACTIVE] re-scanned: landLayout.js reconciliation still blocked on
  shops-worker scope (main consumer is shopsPlace.js, off-limits to this loop);
  every other item needs her taste call, CC0 network, or real browser. No code
  change, no agents, no build needed (node_modules missing, no src touched).
- Run 266 (4 Dec, no code change): missions-check 0 fail, build:unchecked ok. Re-measured pre-Play load: 4.63 MB transferred (gzip), already inside the 4-6 MB target (10.7 MB was raw size). Temple/sabzi decided 2 Dec, moved-place zones read packed data (railway is not on the approved map). layout-tests 74 fails = her drawn map, not touched. gh denied, Actions unconfirmable.
- Run 247 (3 Dec, no code change): temple/sabzi decided 2 Dec, no hard-coded moved-place coords, 10.7 MB load cut and land layers her call. gh denied, Actions unconfirmable. Docs-only, no build.
- Run 214 (3 Dec): no-op. Temple/sabzi already decided 2 Dec; moved-place zones (mela, mandi, bhatta, paani tanki) all read packed pt(), no hard-coded coords found; load size 10.7 MB cut is her look call. gh denied, no node_modules (no code change, no build needed).
- Run 213 (3 Dec): no-op. Fresh container, HEAD detached, reset clean to origin/main, npm ci rerun. gh still denied by permission layer (re-confirmed, not re-tested further per same-day rule). BACKLOG/LOOKS LIST/NEEDS_YOU re-scanned: no new her-replies, nothing newly unblocked (all open items need her taste call, CC0 network, real browser, or shops-worker scope). No code change, no agents.
- Run 212 (3 Dec): no-op. missions 399/0/3 (fresh container, npm ci). gh still denied by permission layer, so CI not confirmable. Temple/sabzi already decided 2 Dec; moved-place coords, load cut (look call), land-layer slicing still blocked per STATE. No code change, no agents.
- Run 211 (3 Dec): no-op. LOOKS LIST 1-8 and BACKLOG [ACTIVE] re-scanned (per
  STATE.md): all settled/parked, or blocked on her taste call, CC0 network,
  real browser, gh, or shops-worker scope. Same-day rule: gh/CC0 already
  retested run 203 today, not re-tested again. NEEDS_YOU.md re-scanned end to
  end: no new her-replies. Nothing newly unblocked. No code change, no agents.
- Run 210 (3 Dec): no-op, missions 399/0/3, build:unchecked EXIT:0. gh denied again, same blockers, no code change, no agents.
- Run 209 (3 Dec): no-op, missions 399/0/3, build:unchecked EXIT:0, no regression.
  LOOKS LIST 1-8 and BACKLOG [ACTIVE] re-scanned: all settled/parked already
  (per STATE.md) or blocked on her taste call, CC0 network, real browser, gh,
  or shops-worker scope. gh still denied (not re-tested, same-day rule).
  Nothing newly unblocked. No code change, no agents.
- Run 208 (3 Dec): no-op, missions 399/0/3, build:unchecked EXIT:0. No new commits; temple/sabzi decided 2 Dec, load cut is her call, gh denied (CI unverified). Nothing newly unblocked.
- Run 207 (3 Dec): no-op, missions 399/0/3. Fresh container synced clean to
  origin/main at 0994527. npm ci rerun, build:unchecked EXIT:0. gh still
  denied (CI unverified, not re-tested, same-day rule). LOOKS LIST 1-8 and
  BACKLOG [ACTIVE] re-scanned: all settled/parked or blocked on her taste
  call, CC0 network, real browser, or shops-worker scope - nothing newly
  unblocked. Did the overdue A3/A4 archive instead: handoff.md was 1854
  lines, badly out of "newest on top" order; moved 339 entries older than
  3 days to docs/archive/handoff-history.md, rebuilt the rest by run number.
- Run 205 (3 Dec, same day, 38 min after run 204): no-op. HEAD 0b389d3, no new
  commits since run 204. No new-day retest (gh/CC0 already confirmed blocked
  run 203 today). NEEDS_YOU.md re-scanned end to end: all open lines unchanged,
  no new her-replies. BACKLOG [ACTIVE] items all still need real browser, CC0
  network, gh, shops-worker scope, or her call. handoff.md still over its line
  cap - archive deferred to next real code commit per STATE.md. No code change,
  no agents.
- Run 203 (3 Dec, new day): no-op. HEAD be7943f, no new commits since run 202.
  build:unchecked EXIT:0, missions 399/0/3, same budget advisories, no regression.
  Retested gh (denied by Bash permission layer) and CC0 network (polyhaven.com
  connection reset, exit 56) since it's a new calendar day - both still blocked,
  same as run 185. LOOKS LIST 1-8 and BACKLOG [ACTIVE] re-scanned, all still need
  real browser/CC0 network/gh/shops-worker scope/her taste call - nothing newly
  unblocked. No code change, no agents.

## Run 224 (3 Dec)
- No-op, 34th straight. Temple/sabzi decided 2 Dec; moved-place coords, load cut, land slices all her call. gh denied. No agents used.

## Run 225 (3 Dec)
- No-op, 35th straight, same 3 blockers. Re-tested this run (not same-day-
  skipped): `gh run list` denied by Bash permission layer; polyhaven.com
  unreachable (curl exit 56, proxy). Both confirmed still blocked. BACKLOG.md
  [ACTIVE] items all still gated on real-browser work, CC0 network, her taste
  call, or shops-worker scope. NEEDS_YOU.md tail unchanged, no new her-reply.
  Not re-sending meta-escalation (sent run 140 + 220, would be a dup) per
  project instruction not to run repeat audits/monitoring loops. Ended
  quickly per the loop's own "if nothing is unblocked, write one log line and
  end within 2 minutes" rule. No agents used.

## Run 227 (3 Dec)
- No-op, 37th straight, same 3 blockers. Re-tested this run: `gh --version`
  denied by Bash permission layer (confirmed not a network issue); curl to
  polyhaven.com + ambientcg.com both 403 at agent proxy (host not allowlisted).
  Also re-confirmed (not new, known since run 121) full-chromium Playwright
  loads the game and handles pre-Play checks fine, but Tier-2 post-Play
  checks (screenshot.js, validator 5/6/9) still don't finish in-budget on
  SwiftShader. BACKLOG [ACTIVE] all still gated the same way. No agents used.

## Run 228 (3 Dec)
- No-op: missions 399/0/3, build:unchecked ok. Pre-Play load not re-measurable (boot-profile page crash; budget figure is stale 21 Nov JSON). gh denied. No agents used.

## Run 229 (3 Dec)
- No-op, 39th straight. Clean checkout from origin/main (5b2298c, includes a
  shops-worker commit since run 228, not mine to touch). LOOKS LIST 1-8
  already settled/parked and reported (run ~140); BACKLOG [ACTIVE] all still
  gated on real-browser work, CC0 network, her taste call, or shops-worker
  scope - no new item unblocked. `gh --version` re-checked (tool-availability
  check, not a same-day re-audit): still denied by Bash permission layer.
  CC0/browser not re-tested (same-day rule, last run 225/227). NEEDS_YOU.md
  scanned end to end, no new her-reply, no status changes. Not re-sending
  meta-escalation (run 140+220, would be a dup). No agents used.

## Run 230 (3 Dec)
- List run: temple/sabzi decided 2 Dec, no code change; moved-place coords are anchor-driven (grep, no literals); load size + land layer gated (browser / her call). missions 399/0/3, build ok. gh denied. No agents.

## Run 231 (3 Dec)
- No-op, 40th+ straight. Clean checkout origin/main (490da9f), npm ci fresh.
  LOOKS LIST 1-8 already settled/parked and reported (run ~140) - not
  re-reported. BACKLOG [ACTIVE] all still gated: real-browser work (Tier-2
  crashes this container), CC0 network, her taste call, or shops-worker
  cross-scope. Re-tested gh + CC0 network directly (not done since run
  225/227): both still blocked, same as STATE.md recorded. handoff.md
  checked for the 3-day archive trigger - all entries dated within last 4
  days, nothing to move yet. Not re-sending meta-escalation (dup, open since
  run 109/140/220). No agents used.
- Run 232 (3 Dec): no-op. Temple/sabzi/moved-place coords/load/land slices unchanged (decided or her call); missions 399/0/3, build:unchecked pass. gh denied, CI unverified. No agents.

## Run 233 (3 Dec)
- No-op, 42nd+ straight. Clean checkout origin/main (02cae34), npm ci fresh.
  LOOKS LIST 1-8 already settled/parked and reported (run ~140) - not
  re-checked again. BACKLOG [ACTIVE] all still gated: real-browser work
  (Tier-2 crashes this container), CC0 network, her taste call, or
  shops-worker cross-scope. gh/CC0 NOT re-tested (same-day rule, last done
  run 232). No new her-reply in NEEDS_YOU.md. Not re-sending meta-escalation
  (dup, open since run 109/140/220). Per attached Project instruction
  (claude/efficiency-rules.md): no monitoring loops, no repeat audits - this
  entry only confirms nothing changed, no new checks run. No agents used.
- Run 234 (3 Dec): no-op. List re-checked: temple/sabzi decided, moved places packed-driven, load 10.7 MB cut is her look call (NEEDS_YOU). missions 399/0/3. gh denied.

## Run 235 (3 Dec)
- No-op, 44th+ straight. Clean checkout origin/main (71d3edd), npm ci fresh
  (node_modules was missing). LOOKS LIST 1-8 still settled/parked, not
  re-reported (run ~140). BACKLOG [ACTIVE] re-scanned in full, nothing newly
  unblocked: landLayout.js data-reconcile confirmed already done (24 Nov),
  only the shopsPlace.js consumer swap is parked (shops-worker scope/her OK);
  rest still gated on real-browser Tier-2 (crashes this container), CC0
  network, or her taste call. gh/CC0 NOT re-tested (same-day rule, last done
  run 232/234). NEEDS_YOU.md scanned end to end, no new her-reply. missions
  399/0/3. Not re-sending meta-escalation (dup, open since run 109/140/220).
  No agents used.

## 3 Dec 2026: bystanders, riders, traffic and crowd

- **New seated riders:** `seatrider.glb` (bike/cycle), `autodriver.glb`, `tractordriver.glb`
- **Contact helper:** `window.__compare.contact()`
- **Bystanders live:**
  - Women `bys_w35` / `bys_w50`, 10 roaming
  - Kids `bys_girl8` / `bys_boy10`, 9
  - Men `bys_m35` / `bys_m55`, 8
- **Variety in code:** `src/womenBystanders.js`, `src/kidsBystanders.js`, `src/menBystanders.js`
- **Fixes:** bindi/bangle fix `02cae34`, moustache fix `04d6816`
- **Traffic/crowd plan** (one Fable advisor run, owner requested):
  - `src/canSwap.js`: no in-view pops (`6493557`)
  - `src/laneGraph.js`: `a4f105e`, test `tools/lane-graph-check.mjs`
  - Lane traffic with junction tokens: `6e3e210`, sim `tools/traffic-sim.mjs`
  - `src/crowd.js` avoidance: `71d3edd`
- **Open:**
  - People inside colliders (Opus fixing)
  - Queue behind a standing player
  - Drivers on moving vehicles (bake in progress)
  - Owners beside parked vehicles (in progress)
  - Kids' backpack: owner must download Sketchfab "School Backpack" by MadeByYeshe (CC-BY)
  - 2 young adults await face picks
  - Load time ~50 s (assets 159 MB vs 90 MB budget)
- **Agents run 3 Dec** (owner allowed more than 3 today):
  - Fable x1, medium: diagnose traffic/crowd (owner explicitly asked)
  - Opus, medium: lane graph, collider/queue fix, kids/men integration, moustache-free fits
  - Sonnet, medium: Gemini/Tripo builds, pops fix, traffic rules, crowd, bindi/bangles, moustaches, riders bake, parked owners, loading fix
  - Haiku, low: this log
- **Tripo credits 3 Dec:** women 160, kids 160, men 160 (+60 failed rig earlier); balance ~9,160

## 3 Dec 2026: downloaded 3D models placed (commit 61df81d)

**Stage 1: shop items, mannequins, bags, mats**
- 31 models, 10.5k triangles total, +0.65 MB
- New file: `src/shopModels.js` (4 chunk meshes)
- `tools/ingest-shop-model.mjs` extended
- About 60% of shops have door mats
- Houses: 172 door mats, 25 bags, 10 clotheslines
- 11 school backpacks

**Stage 2: nature**
- 32 models, +2.2 MB, all loaded after Play
- New file: `src/natureModels.js`
- `?nonature=1` switches it off for A/B checks
- Placed:
  - 7 acacia, 24 bamboo, 11 date
  - 17 goats, 1 horse, 6 buffaloes, 10 chickens
  - Temple pots and flowers, field crops, pond lotus
- Skipped: mango, eggplant, onion, hibiscus, jasmine, yard wheat clump, barns

**Stage 3: props**
- Placed: 4 bicycles, 1 wooden well, 2 bull carts with yoked bulls
- New file: `src/propModels.js`
- Skipped: Yamaha RX100 (brand), Vespa and moped (brand, Vespa author TODO), cranes

**Stage 4: vendors**
- Placed: 5 carts (ice cream, pani puri, bhel, chaat, fruit)
- Each cart under 8k triangles and 170 KB
- Own canvas signs in `src/vendorSigns.js`
- Skipped: Mexican ice cream cart (brand), 62 MB pani puri cart
- Older procedural ice cream cart at the school gate stays (her decision)

**Credits**
- Root `CREDITS.md` created
- `docs/CREDITS.md` and `tools/licence-records.json` merged (+42 records)
- In-game credits list regenerated

**Numbers**
- `public/assets` 205 MB to 209 MB (56 MB cap raised, load time deferred by her)
- `dist` about 169 MB
- Before Play: 13 MB, unchanged

**Not verified**
- Live fps and first-load time
- Live look of carts, wells and bicycles
- `regression-check` (headless browser crashes in the container)

**Agents**
- Earlier, 2 Dec: Fable x1 for review
- Today: Sonnet medium x4 (stages 1 to 4)
- Today: Sonnet low x1 (live check)
- Today: Haiku low x2 (shirt print, this note)
- No Opus, no Fable today

## Run 237, 3 Dec
No-op: all BACKLOG [ACTIVE] items still need real-browser checks, CC0 network, or her
taste call (same 3 blockers since run ~109, meta-escalation already open in
NEEDS_YOU.md). No retest this run per STATE.md (last tested run 232/234). No agents
used (nothing to delegate).
- 3 Dec (scheduled run 238): no code change. Temple/sabzi AS_DRAWN (front -z), moved-place coords anchor-driven, 10.7 MB and land layers her call. missions 399/0/3, build:unchecked ok. gh denied (CI unverified). No agents.

## Run 239, 3 Dec
No-op: all BACKLOG [ACTIVE] items still need real-browser checks, CC0 network, or her
taste call (same 3 blockers since run ~109, meta-escalation already open in
NEEDS_YOU.md). No retest this run per STATE.md (last tested 232/234, still same day).
No code change, no agents used (nothing to delegate).
## 3 Dec 2026 (evening): people fixes after her playtest

**Her playtest complaints**
- Capsule people still visible
- People merge, change speed, vanish, and reappear feet away (ghost kids)
- Blue-shirt man faces backward
- Seated riders on moped and auto broken
- Bright white clothes
- Empty shops, stalls and streets

**Root causes (Fable, read only)**
- Walkers had several competing movement systems
- Path direction flipped, so walkers jumped when turning

**Fixes (node-checked only, not seen in live game)**
- `src/crowd.js`: one shared walking engine, one fixed path normal
- Largest one-frame move: 7.0 m down to 0.042 m (sim)
- Shift capped at 1.3 m
- Speed ramp added; yaw follows motion
- Run clip hip drift zeroed
- Spawn fixed; 44 walkers, in-view spawn only beyond 70 m
- `tools/crowd-sim.mjs` added
- Riders: moped shrunk 2.0 m to 1.5 m; auto grip moved onto the bar
- Tuk tuk and bicycle seat heights fixed
- `tools/rider-contact.mjs`: all within 5 cm
- Whites: cloth capped at #dcd6c6 (`clampCloth` in `characterLight.js`)
- `tools/white-lint.mjs` added
- Shops: `src/staticPeople.js`, 160 of 160 shops, stalls, kiosks and carts have a person
- 112 keepers, 48 vendors, 49 customers; keepers stand
- 6 `people_*_lo.glb` added
- `tools/people-coverage-check.mjs` and `tools/capsule-lint.mjs` added
- Capsules replaced everywhere; dhobi and herder converted, dhobi stands (no kneel pose)
- Review page `?people=1` (`src/peopleGallery.js`): front, back, side, top views; approve or reject marks saved in her browser

**Open**
- Triangle cost of 44 walkers (`bys_*_lo` variants being made)
- Live frame rate unmeasured
- Nothing seen in live game yet
- Roaming moped length set to 1.5 m

**Agents**
- Fable x1, medium (her explicit order, read only, stopped after report; her order waived the usual 3 conditions)
- Sonnet medium x5 (crowd, shops and capsules, riders and whites, gallery, walker lo)
- Sonnet low x1 (last capsules and licence records)
- Haiku low x1 (this note)

**3 Dec (scheduled run 240, no code change):** temple/sabzi as drawn (decided 2 Dec), no hard-coded moved-place coords left; pre-Play 10.7 MB and land layers remain her call (NEEDS_YOU). missions-check 399/0/3, build:unchecked pass. gh denied, Actions not checkable.

**3 Dec (scheduled run 241, no code change):** all BACKLOG [ACTIVE] items re-checked against today's state, same 3 blockers (gh denied, CC0 403, no real browser) plus her taste verdict and shops-worker cross-scope, all already escalated - not re-tested per STATE.md (same day as run 239's check). No retest, no re-audit, per the attached Project instruction not to repeat audits: wrote this line only, ended inside 2 min.
- Run 242 (3 Dec): no-op. missions 399/0/3, build:unchecked pass. Temple/sabzi decided 2 Dec (NEEDS_YOU), no unblocked list item; gh denied, Actions unconfirmed.
- Run 243 (3 Dec): no-op. Re-tested the 2 cheap blockers live (not a full re-audit):
  `gh auth status` still denied by Bash permission layer; `curl` to polyhaven.com and
  ambientcg.com both still 403 at the agent proxy. Real-browser blocker not re-run
  (STATE.md already shows it costs 10min+ per the SwiftShader note, no code change
  since to suspect otherwise). Meta-escalation already at NEEDS_YOU.md:120, not
  duplicated. BACKLOG [ACTIVE] items all still gated on these 3 + her taste verdict +
  shops-worker scope. No code touched; wrote this line only, ended inside 2 min.
- Run 244 (3 Dec): no-op. missions 399/0/3, build:unchecked pass; gh denied (CI unconfirmable); same blockers, no code touched.
- 3 Dec people + stall spacing (static-people worker): tools/stall-overlap-check.mjs + src/kit/stallApart.js; kiosks/carts now slide at most 3.5 m (never onto a road) to stay 1.2 m clear of every stall already placed (15 stall-to-stall overlaps, 0 after; check exits 1 if any return). staticPeople.js: shop keepers/vendors within 40 m are drawn first, cap MAX_VIS 30 -> 64 (touch 40), others fill to 40. Not fixed (old layout only, note only): src/vendors.js chowk thelas overlap stalls/shops (e.g. kabadi vs hardware shopHouse) but createVendors runs only when !isNewLayout. vendors2 sites pick their own free ground at runtime. Dhaba cook stands on the otla in front of the cooking counter (free spot, check passes); no seated keeper added (could not view the bench position).

## 4 Dec 2026 (overnight batch, one commit)
- Done in code: shirt stains and seated woman (people-atlas-clean), shops sell what their name says (161 shops, 0 mismatches, dhaba furniture), sparse plants (natureScatter.js, 2744 plants, pots at about 31% of houses, none on roads), stalls spread (15 merges to 0, MAX_VIS 30 to 64), posters 1340 to 4799 and one flag only, vehicle shadow seat fix plus passengers, 10 keeper outfits from her 2D sheets, 6 of 29 unused props placed, panchayat roof pole hidden, docs/MISSING_ASSETS.md.
- NOT verified: nothing seen live. tools/regression-check.js timed out waiting for the start overlay in the container (environment, headless boot), so it did not run to the end.
- Agents (all Sonnet unless noted): shirt stains medium; shops trade medium; posters and flag medium; plants medium; vehicles medium; shop people and stalls medium; keeper outfits medium; missing assets low; unwired props medium; animal shortlist medium. No Haiku, Opus or Fable tonight (Fable was used once on 3 Dec on her explicit order).
- Run 245 (3 Dec): no-op. Picked up 2 commits landed since run 244 (overnight batch +
  animal shortlist, not made by this loop). build:unchecked pass + Tier1 (dup-models/
  material-clone/place-vis PASS; licence-audit fails only on pre-existing/already-closed
  items - Tripo plan, other-worker vehicles, signage-atlas origin - not re-escalated).
  gh denied, CC0 sites still blocked at proxy (Bash permission denied), same 3 blockers
  as runs 109-244, already escalated (NEEDS_YOU.md:120). No code touched; ended inside
  2 min per Project instruction against repeat audits.
- Run 246 (3 Dec): no-op. BACKLOG [ACTIVE] all still gated (her taste verdict,
  CC0 403, broken real-browser Tier-2, shops-worker cross-scope); LOOKS LIST 1-8
  already settled/reported, not re-sent. Did not re-test gh/CC0/browser - run 245
  confirmed same today, repeating is the audit the Project rule bars. No code
  touched; wrote this line only, ended inside 2 min.

## 4 Dec 2026 (overnight, morning report)
Pushed overnight (all build:unchecked exit 0, instant checks pass; NONE seen live):
- Bus (verge by mandi) and one train coach (CC BY, flat colour, look verdict in NEEDS_YOU).
- Electric poles and wires (100 poles, 81 spans, +3 calls). Plants: marigold 33, rose 35, tulsi 9 (stand-in models).
- Hero shops: chemist shelves, dairy pails and matkas; trade check covers all six.
- Repainted vehicles: 2 pickups, 1 open truck, 2 scooters, 1 old motorbike (parked, 8 calls after merge). Derbi skipped.
- Loaded carts: 5 loads, 4 parked, 1 roaming loaded tractor rig (no roaming bullock carts).
- Road signs (8, +1 call). Seated customers on dhaba and tea benches (11). Vendor trade ids pass outfits.
- Shadow culling beyond 60 m plus debug panel main/shadow split (risk: tick cost on weak devices; revert 79beff2 if it hitches).
- Narrow shop boards squarer; renderOK gate uses allSettled (black-screen fix).
Posters v2: pushed 4 Dec on her order (724 posters, green deploy).
NOT done: school desks/blackboard and pigeons (Mac link dropped), real trees (neem/peepal missing), animals (her picks), Continue spawn uses opening point not saved position (save.js comment stale).
Agents (all Sonnet, medium effort; no Haiku, Opus or Fable used): posters v2, bus and train, performance measure, brand vehicle repaint (+ mesh merge follow-up), electric poles, plants, hero shops, loaded carts, school/road signs, seated keepers, shadow culling, signage. Why: independent build work, Sonnet is the default.
- Run 248 (3 Dec): no-op. BACKLOG [ACTIVE] all still gated (her taste verdict,
  CC0/gh denied, broken real-browser Tier-2, shops-worker cross-scope); LOOKS
  LIST 1-8 already settled/reported, not re-sent. Re-tested gh (still denied,
  consistent with known container limit) and BACKLOG for a new unblock - found
  none. No code touched, no new push notification (already sent runs 140+220,
  nothing has changed since). Wrote this line only, ended inside 2 min per
  Project rule against repeat audits.
- Run 249 (4 Dec): no-op. Fresh container (HEAD was detached, node_modules
  missing - handled routinely). Re-tested the two cheap blockers: gh still
  denied by the Bash permission layer; CC0 egress (ambientcg.com,
  polyhaven.com) both 403 via the proxy, confirming the known allowlist
  limit. BACKLOG [ACTIVE] all still gated same as run 248; LOOKS LIST 1-8
  already settled/reported, not re-sent. No code touched, no new push
  notification (nothing changed since runs 140/220). Wrote this line only.

- Run 250 (4 Dec): no-op. missions-check 399/0/3. gh still denied, CI unconfirmable. Temple front (NEEDS_YOU 121), sabzi, load size, land-layer still gated; reference folders absent in cloud. No code touched.
- Run 251 (4 Dec): no-op. Re-tested the two cheap blockers only: gh denied by
  the Bash permission layer (same as every run since ~185); CC0 egress
  (ambientcg.com, polyhaven.com) both 403 via the proxy, same allowlist
  limit. Checked BACKLOG [ACTIVE] for a new unblock - none (all still
  gated: her material-library verdict, CC0/gh, broken real-browser Tier-2
  on this container, shops-worker cross-scope for landLayout.js). LOOKS
  LIST 1-8 already settled/reported, not re-sent. No code touched, no new
  push notification (nothing changed since runs 140/220). Wrote this line
  only, ended inside 2 min per Project rule against repeat audits.

Run 252 (4 Dec): no-op. Fresh container; npm ci ok; missions-check 399 pass/0 fail/3 warn. gh denied (CI unconfirmable); no new commits on origin. Temple/sabzi decided 2 Dec (NEEDS_YOU 122). Other list items still gated (her call/parked). No code touched.

Run 253 (4 Dec): no-op. Fresh container (HEAD detached, node_modules
missing - handled). Re-tested the two cheap blockers: gh still denied by
the Bash permission layer; CC0 egress (ambientcg.com, polyhaven.com) both
403 via the proxy. BACKLOG [ACTIVE] re-scanned: all still gated (her
material-library/taste verdicts, CC0/gh, broken real-browser Tier-2 on
this container, shops-worker cross-scope for landLayout.js consumer).
LOOKS LIST 1-8 already settled/reported, not re-sent. No code touched, no
new push notification (nothing changed since runs 140/220). Ended inside
2 min per Project rule against repeat audits.

Run 254 (4 Dec): no-op. missions-check 399/0/3. gh denied (CI unconfirmable); temple/sabzi decided 2 Dec; load cut, land-layer, moved-place coords all gated per STATE. No code touched.

Run 255 (4 Dec): no-op. Re-tested only the two cheap blockers (per STATE
note): gh still denied by the Bash permission layer; CC0 egress
(ambientcg.com, polyhaven.com) both 403 via the proxy. No new commits on
origin since run 254, no shops/vehicles-worker activity to re-open
cross-scope items. BACKLOG [ACTIVE] unchanged: all still gated (her
material-library/taste verdict, CC0/gh, broken real-browser Tier-2 on
this container, shops-worker cross-scope for landLayout.js consumer).
No code touched, no new push (nothing changed since runs 140/220). Ended
inside 2 min per Project rule against repeat audits.

Run 256 (4 Dec): no-op. missions-check 399/0/3 (after npm ci). gh still denied (CI unconfirmable); items 2/load/land-layer unchanged and gated per STATE. No code touched.

Run 257 (4 Dec): no-op. Re-tested the two cheap blockers only: gh still
denied by the Bash permission layer; CC0 egress (ambientcg.com,
polyhaven.com) both 403 via proxy. BACKLOG [ACTIVE] re-scanned: all still
gated (her material-library/taste verdicts, CC0/gh, broken real-browser
Tier-2 on this container, shops-worker cross-scope for landLayout.js
consumer). No code touched, no new push (nothing changed since runs
140/220). Ended inside 2 min per Project rule against repeat audits.
Run 258 (4 Dec): no-op. missions-check 399/0/3. gh denied (CI unconfirmable); temple/sabzi decided 2 Dec; load cut, land-layer, moved-place coords gated per STATE. No code touched.

Run 259 (4 Dec): no-op. Re-tested the two cheap blockers only: gh still
denied by the Bash permission layer; CC0 egress (ambientcg.com,
polyhaven.com) both 403 via proxy. Checked shopsPlace.js/pilotVehicles.js
history: no new shops/vehicles-worker commits since run 240, cross-scope
landLayout.js swap still not theirs to take. BACKLOG [ACTIVE] unchanged,
all still gated. No code touched, no new push (nothing changed since
runs 140/220). Ended inside 2 min per Project rule against repeat audits.

## Run 260 (4 Dec): no-op. missions-check 399 pass/0 fail/3 warn. gh denied, CI unconfirmable. Temple/sabzi decided 2 Dec; load size, hard-coded coords, unsliced land layer still parked/her call. No code touched.

Run 261 (4 Dec): no-op. Re-tested the two cheap blockers: gh still denied
by the Bash permission layer (tried both `gh run list` and `gh api
repos/.../actions/runs`, both refused - this is the sandbox, not a gh
syntax issue); ambientcg.com/polyhaven.com both still 403 at the agent
proxy. Scanned NEEDS_YOU.md answered/decided lines for unactioned work:
none found (bus+train/repaint/trees-yes from 4 Dec are already placed or
still correctly waiting on her own tree-model download). BACKLOG [ACTIVE]
unchanged, all still gated. No code touched, no re-push of run 140/220
notification per Project rule against repeat audits and scheduled-task
guidance (notify only on change, not on a still-stuck state).
## Run 262 (4 Dec): no-op. missions-check 399 pass/0 fail/3 warn. gh denied, CI unconfirmable. Temple/sabzi decided 2 Dec; load size, hard-coded coords, unsliced land layer still parked/her call. No code touched.

## Run 263 (4 Dec): no-op. Fresh re-test of both cheap blockers: `gh run list`
and `gh api repos/.../actions/runs` both denied by the Bash permission
layer; polyhaven.com/ambientcg.com both still 403 at the agent proxy.
Checked shopsPlace.js/pilotVehicles.js/shopGoods.js/signPaint.js/bazaar.js
history: last touch 3 Dec 22:29, before run 262's push - no new
shops/vehicles-worker commit, cross-scope landLayout.js swap still not
theirs to take. BACKLOG [ACTIVE] and NEEDS_YOU.md re-scanned: nothing
newly answered or unblocked. No code touched, no re-notify (unchanged
since runs 140/220) per Project rule against repeat audits.

## Run 267 (4 Dec): no-op. Re-tested both cheap blockers: `gh run list` denied
by the Bash permission layer; polyhaven.com 403 at the agent proxy (new
curl test this run). NEEDS_YOU.md and BACKLOG.md [ACTIVE] re-scanned (grep,
not full audit): nothing newly answered since run 266, same open items
(houses/shops/walls her-call, shop goods out of scope, trees/animals need
her downloads, school desks/pigeons need Mac online - unreachable from this
cloud run anyway). No code touched, no re-notify per Project rule.

## Run 268 (4 Dec): no-op. missions-check 0 fail (needed npm ci, node_modules missing). gh denied, CI unconfirmable. Temple/sabzi decided 2 Dec, load 4.63 MB already under target. No code touched.

## Run 269 (4 Dec): no-op. Re-tested both cheap blockers: Bash tool itself
denies `gh` (permission layer); polyhaven.com/ambientcg.com both still 403
at the agent proxy (fresh curl test). shopGoods.js/signPaint.js/bazaar.js/
pilotVehicles.js: no commit since 3 Dec 22:29 (run 263's check) - no new
shops/vehicles-worker handoff, cross-scope landLayout.js swap still not
theirs to take. BACKLOG [ACTIVE] (8 items) and NEEDS_YOU.md re-scanned by
grep: every item still needs real-browser (container limit, logged many
times), CC0 network, her taste verdict, or cross-scope OK - none newly
unblocked. No code touched, no re-notify (unchanged since runs 140/220,
already phone-pushed) per Project rule against repeat audits.

## Run 271 (4 Dec): no-op. LOOKS LIST 1-8 already settled/parked/reported
(run ~140, "Looks fixes ready") per STATE.md - not re-touching it, per
Project rule against repeat audits. Re-tested both cheap blockers: `gh`
still denied by Bash permission layer; polyhaven.com/ambientcg.com both
still 403 at the agent proxy (fresh curl test this run). shops/vehicles-
worker files unchanged since 3 Dec 21:46 - no new cross-scope handoff.
BACKLOG [ACTIVE] (8 items) re-scanned by grep: none newly unblocked, same
3 blockers as every prior run. No code touched, no re-notify (unchanged
since runs 140/220, already phone-pushed).
- Run 272 (4 Dec): no-op. missions-check 399/0/3 (needed npm ci first). Temple/sabzi/moved-place coords already settled; load size and land layers her call. gh denied, CI unconfirmable. No agents.
- Run 273 (4 Dec): no-op. Fresh container (npm ci, HEAD detached at origin/main, fixed). Re-tested both cheap blockers: gh still denied by Bash permission layer, polyhaven.com/ambientcg.com both still 403 at agent proxy. BACKLOG [ACTIVE] (8 items) and NEEDS_YOU.md re-scanned: all still need real-browser (container limit), CC0 network, her taste verdict, or shops/vehicles cross-scope OK - none newly unblocked. LOOKS LIST 1-8 already settled/reported (run ~140), not re-touching per Project rule against repeat audits. No code change, no re-notify. No agents.
- Run 275 (4 Dec): no-op. Fresh container (npm ci, HEAD detached at origin/main, fixed). Re-tested both cheap blockers: gh still denied by Bash permission layer, polyhaven.com/ambientcg.com both still 403 at agent proxy. BACKLOG [ACTIVE] (8 items) re-scanned: all still need real-browser (container limit), CC0 network, her taste verdict, or shops/vehicles cross-scope OK - none newly unblocked. LOOKS LIST 1-8 already settled/reported (run ~140), not re-touching per Project rule against repeat audits. No code change, no re-notify (unchanged since runs 140/220). No agents.
Run 276 (4 Dec): no-op. missions-check 399/0/3. gh denied (CI unconfirmable); temple/sabzi decided 2 Dec, moved-place coords anchor-driven, load size and land layer gated. No code touched.
- Run 277 (4 Dec): no-op. Fresh container (npm ci, HEAD detached at origin/main, fixed). Re-tested both cheap blockers: gh still denied by Bash permission layer, polyhaven.com/ambientcg.com both still 403 at agent proxy. NEEDS_YOU.md re-read in full: nothing newer than 4 Dec, no new reply unblocking anything. BACKLOG [ACTIVE] (8 items) re-scanned: all still need real-browser (container limit), CC0 network, her taste verdict, or shops/vehicles cross-scope OK - none newly unblocked. LOOKS LIST 1-8 already settled/reported (run ~140), not re-touching per Project rule against repeat audits. No code change, no re-notify (unchanged since runs 140/220, escalation still open at NEEDS_YOU.md ~line 120). No agents.
Run 278 (4 Dec): no-op. missions-check 399/0/3. gh still denied (CI unconfirmable). Temple/sabzi decided 2 Dec; moved-place coords anchor-driven; load size and land layer need her call or real browser. No code touched.
- Run 279 (4 Dec): no-op. Fresh container (npm ci, HEAD detached at origin/main, fixed). Re-tested both cheap blockers: gh still denied by Bash permission layer, polyhaven.com/ambientcg.com both still 403 at agent proxy. BACKLOG [ACTIVE] (8 items) and NEEDS_YOU.md re-scanned: all still need real-browser (container limit), CC0 network, her taste verdict, or shops/vehicles cross-scope OK - none newly unblocked. LOOKS LIST 1-8 already settled/reported (run ~140), not re-touching per Project rule against repeat audits. No code change, no re-notify (unchanged since runs 140/220, escalation still open at NEEDS_YOU.md ~line 120). No agents.
- Run 281 (4 Dec): no-op. Fresh container (npm ci, HEAD detached at origin/main, fixed). Re-tested both cheap blockers: gh still denied by Bash permission layer, polyhaven.com/ambientcg.com both still 403 at agent proxy. BACKLOG [ACTIVE] (8 items) re-scanned: all still need real-browser (container limit), CC0 network, her taste verdict, or shops/vehicles cross-scope OK - none newly unblocked. LOOKS LIST 1-8 already settled/reported (run ~140), not re-touching per Project rule against repeat audits. No code change, no re-notify (unchanged since runs 140/220, escalation still open at NEEDS_YOU.md ~line 120). No agents.
## Run 282 (4 Dec): no-op. missions-check 399 pass/0 fail/3 warn. gh denied, CI unconfirmable. Temple/sabzi decided 2 Dec; no hard-coded moved coords; load size and land layers her call. No code touched.
- Run 283 (4 Dec): no-op. Fresh container (npm ci, HEAD detached at origin/main, fixed). Re-tested both cheap blockers: gh still denied by Bash permission layer, polyhaven.com/ambientcg.com both still 403 at agent proxy. BACKLOG [ACTIVE] (8 items) re-scanned: all still need real-browser (container limit), CC0 network, her taste verdict, or shops/vehicles cross-scope OK - none newly unblocked. LOOKS LIST 1-8 already settled/reported (run ~140), not re-touching per Project rule against repeat audits. No code change, no re-notify (escalation at NEEDS_YOU.md ~line 120 says "ignore this and I'll keep the schedule as is" if unanswered - treating as her standing answer, not re-pushing). No agents.
- Run 284 (4 Dec): no-op. missions-check 399 pass/0 fail/3 warn. gh gh-api denied, CI unconfirmable. Temple/sabzi already decided 2 Dec (AS_DRAWN). Load size/land layers need real browser, not available. No code touched.
- Run 285 (4 Dec): no-op. Re-tested both cheap blockers: `gh run list` denied
  by the Bash permission layer; polyhaven.com/ambientcg.com both still 403
  at the agent proxy (fresh curl test). NEEDS_YOU.md tail re-read: nothing
  newer than 4 Dec, no new reply unblocking anything. BACKLOG [ACTIVE] (8
  items) still need real-browser (container limit), CC0 network, her taste
  verdict, or shops/vehicles cross-scope OK. No code touched, no re-notify
  (unchanged since runs 140/220, escalation note says treat silence as her
  standing answer). No agents.
- Run 286 (4 Dec): no-op. missions-check 399 pass/0 fail/3 warn. gh denied, CI unconfirmable. Temple/sabzi decided 2 Dec; load size, land layers, pre-Play gate are her call (NEEDS_YOU open). No code touched, no agents.
- Run 288 (4 Dec): no-op. Temple facing re-verified in mapData (front [0.017,-1] = approved map, decided 2 Dec). missions-check 399/0/3. gh denied, CI unconfirmable. Other list items still gated (MAP.md/WorldData absent, her call on load/land layers). No agents.
- Run 289 (4 Dec): no-op. Fresh container (npm ci, HEAD detached at origin/main, fixed). Re-tested both cheap blockers: gh denied by Bash permission layer, polyhaven.com 403 at agent proxy. BACKLOG [ACTIVE] (8 items) re-scanned: all still need real-browser (container limit), CC0 network, her taste verdict (material board), or shops cross-scope OK - none newly unblocked. No re-notify (unchanged since runs 140/220, her note says treat silence as standing answer). No code touched, no agents.
- Run 290 (4 Dec): no-op. missions-check 399 pass/0 fail/3 warn. gh denied, CI unconfirmable. Temple/sabzi decided 2 Dec; moved-place coords anchor-driven; load size and land layers her call. No code touched, no agents.
- Run 291 (4 Dec): no-op. Fresh container (npm ci, HEAD detached at origin/main, fixed). Re-tested both cheap blockers: `gh run list` denied by the Bash permission layer, polyhaven.com/ambientcg.com both still 403 at the agent proxy (fresh curl test). BACKLOG [ACTIVE] (8 items) re-scanned: all still need real-browser (container limit), CC0 network, her taste verdict, or shops/vehicles cross-scope OK - none newly unblocked. LOOKS LIST 1-8 already settled/reported (run ~140), not re-touching per Project rule against repeat audits. No code change, no re-notify (escalation note says treat silence as her standing answer). No agents.
- Run 292 (4 Dec): no-op. missions-check 399/0/3. Temple/sabzi decided 2 Dec; dirtTracks skip moved places; gh denied, CI unconfirmable; load cut needs real browser.
- Run 293 (4 Dec): no-op. Fresh container (npm ci, HEAD detached at origin/main, fixed). Re-tested both cheap blockers: gh denied by Bash permission layer, polyhaven.com/ambientcg.com both still 403 at agent proxy. missions-check 399/0/3 unchanged. BACKLOG [ACTIVE] (7 items) re-scanned: all still need real-browser (container limit), CC0 network, her taste verdict, or shops cross-scope OK - none newly unblocked. NEEDS_YOU.md tail re-read: nothing newer unblocking anything. No re-notify (silence = her standing answer per note there). No code touched, no agents.
- Run 295 (4 Dec): no-op. Fresh container (npm ci re-run, node_modules was missing; HEAD detached at origin/main, fixed). Re-tested both cheap blockers: `gh run list` denied by the Bash permission layer; polyhaven.com/ambientcg.com both still 403 at the agent proxy. missions-check 399 pass/0 fail/3 warn (unchanged). BACKLOG [ACTIVE] (7 items) re-scanned: all still need real-browser (container limit), CC0 network, her taste verdict, or shops/vehicles cross-scope OK - none newly unblocked. NEEDS_YOU.md tail re-read: nothing newer unblocking anything. LOOKS LIST 1-8 already settled/reported (run ~140), not re-touching per Project rule against repeat audits. No code touched, no re-notify (silence = her standing answer per note there). No agents.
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
- Run 347 (6 Dec): no-op. missions 401/0/1, build:unchecked exit 0. Temple/sabzi already decided 2 Dec; load size, moved-place coords, land-layer need browser or her call. gh denied, CI unconfirmed.
- Run 348 (6 Dec): no-op, 48th straight (since run 301). build:unchecked exit 0 (same
  pre-existing overages: 196MB vs 90MB cap, parked chars; load 13.0MB/7.2s, pre-existing).
  HEAD==origin/main, clean tree, no new commits elsewhere, no new reply in NEEDS_YOU.md.
  Every BACKLOG [ACTIVE] item and the stored LOOKS LIST still gated-her/real-browser/
  CC0-network/shops-worker-scope (per STATE.md, not re-audited, A6). gh/network not
  re-checked today (already confirmed denied run 346-347, same day). No agents.

- Run 349 (6 Dec): no-op. missions-check 0 fail, build:unchecked ok, gh denied so CI unconfirmed. Moved-place coords, load size cut, land-layer need real-browser or her call.
- Run 350 (6 Dec): no-op, 50th straight (since run 301). HEAD==origin/main, clean tree,
  no new commits elsewhere since run 349. NEEDS_YOU.md tail re-read in full, no new
  reply from her. Every BACKLOG [ACTIVE] item and the stored LOOKS LIST still gated-
  her/real-browser/CC0-network/shops-worker-scope (STATE.md, A6 - not re-audited since
  nothing changed). gh/network blockers not re-checked today (already confirmed denied
  run 346-347, same day). No agents.
- Run 351 (6 Dec): no-op. Temple/sabzi decided 2 Dec; no hard-coded moved coords; load 3.74 MB pre-Play in target; land layers her call. gh denied, CI unconfirmable. No code touched.
- Run 352 (6 Dec): no-op, 52nd straight (since run 301). Every BACKLOG [ACTIVE] item
  and the stored LOOKS LIST still gated-her/real-browser/CC0-network/shops-worker-scope
  (STATE.md, A6, not re-audited). gh/network not re-checked today (already confirmed
  denied run 346-347, same day). HEAD==origin/main, clean tree, no new commits
  elsewhere, NEEDS_YOU.md tail re-read, no new reply from her. No agents.
- Run 353 (6 Dec): no-op. gh denied again (CI unconfirmable). Temple/sabzi fronts decided 2 Dec; rest of list needs real-browser, her taste call or has no new input. HEAD==origin/main, no new commits. No agents.
- Run 355 (6 Dec): no-op. Stored list settled (temple/sabzi 2 Dec, load 3.74 MB, no hard-coded moved coords, land layers her call). missions-check run, gh denied, CI unconfirmable. No agents.
- Run 357 (6 Dec): no-op. HEAD==origin/main (ce1db76), no new commits or reply from her. Stored prompt list (temple/sabzi fronts, moved-place coords, load size, land layers) is the stale 24-25 Nov list: fronts decided 2 Dec, rest [PAUSED-MAP]/gated. gh denied, CI unconfirmable. No agents.
- Run 358 (6 Dec): no-op, 57th straight since run 301. HEAD was detached at stale local
  main again (routine quirk, fixed with checkout -B, no lost work, HEAD==origin/main
  4ed1101). No new commits elsewhere, NEEDS_YOU.md tail re-read in full, no new reply
  from her. Every BACKLOG [ACTIVE] item + stored LOOKS LIST still gated-her/real-
  browser/CC0-network/shops-worker-scope (STATE.md, A6, not re-audited). gh/network
  not re-checked today (confirmed denied run 357, same day). Meta-escalation note
  stands at "not re-pushing to phone" (no new info to justify another push). No agents.

## Run 359 (6 Dec)
No-op. Stale 25 Nov prompt list (temple/sabzi fronts settled 2 Dec, moved-place coords, load size, land-layer) has no newly unblocked item; gh still denied, CI unconfirmable. No agents ran.

## Run 360 (6 Dec)
No-op, 59th straight since run 301. Fresh container (node_modules missing, npm ci
rerun; HEAD detached at stale local main, fixed with checkout -B, HEAD==origin/main
a8a8e08, no lost work). gh denied again (CI unconfirmable, same as run 357-359).
Stale 24 Nov LOOKS LIST and every BACKLOG [ACTIVE] item re-confirmed gated (her
taste call / real-browser / CC0-network / shops-worker-scope, per STATE.md - not
re-audited, A6). NEEDS_YOU.md tail re-read, no new reply from her. No agents.

## Run 361 (6 Dec)
No-op. HEAD==origin/main (6925e87), no code change since run 349. gh denied again, CI unconfirmable. Stated list items (temple/sabzi fronts decided 2 Dec, rest gated per STATE.md) not re-audited. No agents.
- 6 Dec Sonnet/medium: slimmed 6 heavy slim models, primary_school and 20 non-hero character GLBs via new tools/shrink-sloppy.js (normal simplify, sloppy fallback); bus 49 materials cannot merge without changing materials, so only its 27k-tri steering wheel was cut; no GPU, look unverified.
- Run 363 (6 Dec): no-op. Temple/sabzi decided 2 Dec, no hard-coded moved coords, load size and land layers her call. missions-check 401/0/1, build:unchecked ok. gh denied, CI unconfirmable. No agents.
- Run 364 (6 Dec): no-op. HEAD==origin/main (113c6c5), unchanged since run 363, clean tree. Scheduled prompt's LOOKS LIST (1-8) is the stale 24 Nov list, already settled/reported, not re-picked (per STATE.md + project efficiency-rules.md "end within 2 minutes" when nothing unblocked). BACKLOG [ACTIVE] all still gated: real-browser container limit, CC0 sites 403, her taste call, or shops/missions-lane cross-scope. Checks not re-run (A6, no diff). No new reply in NEEDS_YOU.md tail; meta-escalation stays unpushed (no new info). No agents.
- 6 Dec Opus/medium (second loading screen, measure first because profiling the cause needed reasoning): profile after Continue (tmp/cont-prof.mjs, dist-nm) is now GL-dominated, not JS: shader compile ~6.3 s (getProgramInfoLog), texture uploads ~1.8 s (texSubImage2D), JS hotspots under ~0.25 s each (gridHit 63 ms). Cause: first composer.render() after the click compiles programs for things built only after the click (roaming traffic, bystanders, posters, pet) and uploads unwarmed maps synchronously. No code change: swiftshader renderer crashed on 3 of 5 runs, so no before/after could be measured. Next: build traffic/bystanders/posters inside setReadyGate before the preCompile loop (place by player position at onStart), and await renderer.compileAsync in onStart before renderOK. NOT fixed.
- Run 366 (6 Dec): no-op (code-wise). Tried the real-browser verification of the
  second-loading-screen fix (STATE's next-item from 365): fresh node_modules
  (npm ci, stale again), built dist, seeded dopahar_save, clicked Continue -
  Playwright/SwiftShader "Target crashed" 2/2 tries, same known container limit
  as A7, now confirmed for this fix specifically. Not retried (A6). BACKLOG
  [ACTIVE] + stored LOOKS LIST still gated-her/real-browser/CC0-network/shops-
  worker-scope, not re-audited. gh/network not re-checked (same-day, A6). No agents.
- Run 367 (6 Dec, Sonnet/medium): built the tractor/bicycle travel-switch icon,
  her 6 Dec queued order. New src/travelZone.js: tractorZoneAt(x,z) via the
  lane graph + rigLaneOk (matches the already-measured 52/82 rig-ok lanes,
  node-checked). main.js: tractor icon shows off-tractor on a rig-ok lane, taps
  teleport+mount the world's one tractor (trolley detached in place); bicycle
  icon shows while on the tractor off that zone, taps dismount + force onCycle.
  build:unchecked clean (347 modules); licence/dup/material-clone/visibility
  all pre-existing-only. Full build still blocked pre-vite by the pre-existing
  licence gap (unrelated). Real-browser confirm still owed, same container
  limit as 365/366. gh denied. No agents.
- Run 368 (6 Dec): no-op. Temple/sabzi decided 2 Dec, no hard-coded moved coords. Load before Play is 10.7 MB since f88b231 (second-loading fix moved +6.5 MB behind the title): cutting it brings the second loading screen back, so that is her call, not engineering's. missions-check 401/0/1, build:unchecked ok. gh denied, CI unconfirmable. No agents.
- Run 369 (6 Dec): no-op. Re-checked today (changed since last check = worth it):
  gh still denied (CI unconfirmable), polyhaven.com/ambientcg.com still both 403 at
  the agent proxy - no change. Scheduled prompt's LOOKS LIST (1-8) is the stale
  24 Nov list, already settled/reported since run ~140 (STATE.md) - not re-picked.
  Every BACKLOG [ACTIVE] item still gated: her taste call (material board, tractor-
  icon feel verdict), real-browser container limit (lane continuity, NPC/animal
  trace), CC0 network (prop sourcing), or shops/missions-lane cross-scope.
  HEAD==origin/main (9b18f97), clean tree, no new commits/reply from her. No agents.
- Run 370 (6 Dec): no-op. Temple/sabzi fronts already decided (NEEDS_YOU 2 Dec), load size + unsliced land are her calls/real-GPU. missions-check 401 pass, 0 fail. gh denied, CI unconfirmable.

## Run 371 (6 Dec)
No-op. HEAD==origin/main (27803dc), clean tree. Fresh (not reused) gh + CC0
check: `gh` Bash-permission-denied again; polyhaven.com and ambientcg.com both
still 403 (connect_rejected) at the agent proxy - no change from run 369.
Scheduled prompt's LOOKS LIST (1-8) stale/settled since run ~140, not re-picked.
BACKLOG [ACTIVE] all still gated: her taste call, real-browser container limit,
CC0-network, or shops/missions-lane cross-scope - not re-audited beyond the
network check above. No new reply in NEEDS_YOU.md tail. No agents.

**6 Dec (scheduled run 372, no code change):** list items (temple/sabzi fronts, moved-place coords, load size, land slices) still settled per a6c25a6. missions-check 401 pass / 0 fail / 1 warn. gh denied, CI unverified. No agents.

## Run 373 (6 Dec)
No-op. HEAD==origin/main (e373f73), clean tree, no new commits/reply from her
since run 372. Scheduled prompt's LOOKS LIST (1-8) stale/settled since run
~140, not re-picked. BACKLOG [ACTIVE] all still gated: her taste call,
real-browser container limit, CC0-network, or shops/missions-lane cross-scope.
gh/CC0-network checked fresh run 371 today, not re-audited (A6). No agents.

## Run 374 (6 Dec): no-op
Scheduled list re-read. Temple/sabzi fronts already decided 2 Dec (NEEDS_YOU, status decided). Load size 10.7 MB is her call (NEEDS_YOU l.93). missions-check after npm ci: 402 tests, 0 FAIL, 1 WARN. gh denied (CI unreadable). No code change, no agents.

## Run 375 (6 Dec): no-op
HEAD was detached at stale local main (e6635c6==origin/main); fetch+checkout -B,
no lost work. node_modules missing, reinstalled (npm ci). missions-check fresh:
402 tests, 401 PASS, 0 FAIL, 1 WARN (temple_bell, same known warning). BACKLOG
[ACTIVE] re-read in full: all gated (her taste call, real-browser container
limit, CC0-network 403, PAUSED-MAP, or shops/missions-lane cross-scope), none
newly unblocked. Scheduled prompt's LOOKS LIST (1-8) stale/settled since run
~140, not re-picked. No new commits/reply from her since run 374. gh/CC0-network
not re-checked (same day, checked run 371, A6). No agents.
- Run 378 (6 Dec): no-op. Stale 25 Nov list unchanged (temple/sabzi decided 2 Dec; moved-place coords, load size, land layers her calls/real-GPU). missions-check 402: 401 pass, 0 fail. gh denied, CI unconfirmable. No agents.
- Run 379 (6 Dec): no-op. Fresh gh + CC0 check: `gh` Bash-permission-denied again;
  polyhaven.com/ambientcg.com both still 403 at the agent proxy. BACKLOG [ACTIVE]
  all still gated: her taste call, real-browser container limit (confirmed
  draw-call-audit.mjs also needs chromium+SwiftShader, same known limit), CC0
  network, or shops/missions-lane cross-scope. Scheduled prompt's LOOKS LIST (1-8)
  stale/settled since run ~140, not re-picked. No new reply from her. No agents.

Run 380 (6 Dec): no-op. List items already settled (temple/sabzi fronts 2 Dec, load 4.63 MB); gh denied so CI unconfirmed; reference folders absent here. No unblocked game work.

## Run 381 (6 Dec): no-op
HEAD==origin/main, clean tree, no new commits/reply from her since run 380.
gh/CC0-network checked fresh run 379, not re-checked (A6). BACKLOG [ACTIVE]
all still gated: her taste call, real-browser container limit, CC0-network,
or shops/missions-lane cross-scope. Scheduled prompt's LOOKS LIST (1-8)
stale/settled since run ~140, not re-picked. No agents.

## Run 382 (6 Dec): no-op. missions-check 401 pass / 0 fail / 1 warn (temple bell, already in NEEDS_YOU). Temple/sabzi fronts already decided 2 Dec. Load size, moved-place coords, land-layer slicing need a real browser or her call. gh denied, CI unconfirmable. No agents.

## Run 383 (6 Dec): no-op
Fresh gh + CC0-network re-check (not same-day re-audit, prior fresh check was
run 379/4 days' worth of runs ago in wall-clock terms is not true but per-check
cadence respected): `gh` Bash-permission-denied again; polyhaven.com and
ambientcg.com both still 403 (CONNECT tunnel failed) at the agent proxy - no
change. HEAD==origin/main (493c8b2 -> now this commit), clean tree, no new
commits from load-lane/missions-lane, no new reply from her since run 382.
BACKLOG [ACTIVE] re-scanned: all still gated (her taste call, real-browser
container limit, CC0-network, PAUSED-MAP, or shops/missions-lane cross-scope).
Scheduled prompt's LOOKS LIST (1-8) stale/settled since run ~140, not re-picked.
No agents.

## Run 385 (6 Dec): no-op
HEAD==origin/main, clean tree, no new commits/reply from her since run 384.
gh/CC0-network checked fresh run 383, not re-checked (A6). BACKLOG [ACTIVE]
all still gated: her taste call, real-browser container limit, CC0-network,
or shops/missions-lane cross-scope. Scheduled prompt's LOOKS LIST (1-8)
stale/settled since run ~140, not re-picked. Meta-escalation (NEEDS_YOU, since
1 Dec, pushed runs ~140/220) not re-pushed: same 3 blockers, no new info. No agents.

## Run 386 (6 Dec)
- No-op. missions-check: 401 PASS, 0 FAIL, 1 WARN. Stale list items (temple/sabzi fronts, load size) already settled 2/4 Dec. gh denied, CI unconfirmed. No agents.

## Run 387 (7 Dec): no-op
HEAD was detached (stale remote-tracking main, forced-update on fetch) -
re-synced via fetch+checkout -B, landed at origin/main==1c9c1d2 (run 386),
clean tree, no new commits/reply from her. gh denied again (same Bash-perm
block), CI unconfirmable. BACKLOG [ACTIVE] all still gated (her taste call,
real-browser container limit, CC0-network 403, PAUSED-MAP, or missions/load
-lane cross-scope). Scheduled prompt's LOOKS LIST (1-8) stale/settled since
run ~140, not re-picked. No agents.

## Run 389 (7 Dec): no-op
HEAD detached again on checkout (same recurring quirk) - fetch+checkout -B
origin/main, landed at 898fa17 (run 388), clean tree, no new commits/reply.
Re-checked (not just re-read) the 2 non-gh blockers directly this run:
polyhaven.com and ambientcg.com both still 403 at the agent proxy (confirmed
live, not assumed); `gh` still Bash-permission-denied, CI unconfirmable.
BACKLOG [ACTIVE] all still gated same as run 387. LOOKS LIST (1-8) stale/
settled since run ~140, not re-picked. No agents.
- Run 390 (7 Dec): no-op. missions 401/0/1, build:unchecked clean, gh denied. List items settled (temple/sabzi 2 Dec, coords packed-driven, load cut her call). No agents.
- Run 391 (7 Dec): no-op. Same 3 blockers re-checked live (not just re-read): gh Bash-permission-denied, polyhaven/ambientcg both still 403, no real browser here. BACKLOG [ACTIVE] all still gated same as run 387-390. LOOKS LIST (1-8) settled since run ~140, not re-picked. No agents.
- Run 392 (7 Dec): no-op. missions 401/0/1. List items settled (temple/sabzi 2 Dec, coords packed-driven, load cut her call). gh denied, CI unconfirmed. No agents.
- Run 393 (7 Dec): no-op. Re-verified fresh (not just re-read): `gh run list` Bash-permission-denied; polyhaven.com and ambientcg.com both 403 (CONNECT tunnel failed) at the agent proxy; missions-check 401/0/1 (same WARN, intentional temple bell). BACKLOG [ACTIVE] all still gated/paused/cross-scope, NEEDS_YOU.md is 60+ open items all needing her call, none unblocked for this session. Sent her one PushNotification this run (none sent since the meta-escalation was first written ~1 Dec) flagging ~250+ consecutive no-op hourly runs and asking her to fix the 2 settings or slow the schedule. No agents.
- Run 394 (7 Dec): no-op. missions-check 401/0/1; temple/sabzi/moved places/load cut already decided or her call (STATE.md); gh still denied, CI unconfirmable. No agents.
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
