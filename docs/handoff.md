# Handoff log - one entry per run, max 8 lines, newest on top.
## Run 446 (8 Dec): no-op. Fresh container (npm ci), HEAD unchanged at 6be14b6 (origin/
main, clean). No code change this run so no check re-run (A5). BACKLOG [ACTIVE]
re-read: still all gated (her taste, real-browser/GPU, CC0 network, PAUSED-MAP,
shops-worker scope) - same as runs 437/443/444/445, nothing newly unblocked. gh still
Bash-denied (auto-mode). This firing's LOOKS LIST matches the list settled ~run 140
verbatim - condensed STATE.md to stop re-deriving that each run. No code change, no
agents.
## Run 437 (8 Dec): no-op. Fresh container (npm ci). HEAD 95da7fd (synced past 436's
d643ff9). missions-check 401/0/1 green, same as runs 431-436. Checked BACKLOG.md in
full: every [ACTIVE] item is gated (real-browser/GPU container limit, CC0-site proxy-
403, or her taste/look verdict) or [PAUSED-MAP]/[GATED-HER]. NEEDS_YOU 8 Dec her-list
confirmed already fully committed (run 434). No item newly unblocked. gh still Bash-
denied (auto-mode), polyhaven/ambientcg not re-checked (unchanged 30+ runs, A6). No
code change, no agents (nothing small-and-in-scope to delegate).
## Run 435 (8 Dec): no-op, but closed a stale flagged item. STATE's "two canals may
coexist live" (src/canal.js CANAL_DX=786 vs kit/landCanal.js X=824) was already false:
canal.js's buildCanal() has `if (isNewLayout()) return group;` (fixed 24 Nov, predates
this loop's tracking) - under the default new layout only landCanal.js's canal builds,
old one is a no-op. Verified by code read, no fix needed; removed from STATE's open
list so it stops getting re-flagged. missions-check 401/0/1 (temple bell, unchanged);
build:unchecked clean, same pre-existing advisories (194.8MB/90MB, parked chars/atlas).
BACKLOG [ACTIVE] still all gated (her taste/real-GPU/CC0-network/PAUSED-MAP). No agents.
## Run 434 (8 Dec): no-op. Fresh container (npm ci, vite missing before that). Verified
her 8 Dec her-list (9 items: banana tree/dog 2x/posters/water tower/pots/earthen
pots/gas cylinder/signage wipe/cycle-stuck) is all committed by prior agent runs
(dd8eef3/046202d/8d93d2e/056db90/d6c1132/360e552/8da8561) - the NEEDS_YOU line is
awaiting her verdict, not undone work. Scheduled-task LOOKS LIST (1-8) still
settled per STATE, not re-picked. missions-check 401/0/1 (temple bell, unchanged);
build:unchecked clean, same pre-existing advisories. BACKLOG [ACTIVE] still all
gated. Same HEAD as 433 before this commit. No code change, no agents.
## Run 431 (8 Dec): no-op. Fresh container (npm ci), fixed detached HEAD (routine,
no diff, origin/main==HEAD already). missions-check 401 pass/0 fail/1 warn (temple
bell, open, unchanged); build:unchecked clean, same pre-existing advisories
(parked characters, signage-atlas 3072px, 195MB/90MB). BUG_BASH: 23/25
FIXED-UNSEEN, row 9 (signboard line) is shops-worker scope (signPaint.js), row 10
(cycle freeze) still needs her exact lane - sweep tool still times out >110s here
(A6, not re-run). BACKLOG [ACTIVE] all still gated (her taste/real-browser-GPU/CC0
network/PAUSED-MAP). No code change, no agents.
## Run 429 (8 Dec): no-op. Same HEAD as run 428 (d2ef42b) - no other session pushed
in between, so nothing newly unblocked: BACKLOG [ACTIVE] still all gated (her
taste / real-browser-GPU / CC0 network / PAUSED-MAP), BUG_BASH #9/#10 still need
her screenshot/exact lane, scheduled-task LOOKS LIST still settled per STATE. Per
A6, did not re-run gh/polyhaven/missions-check (unchanged 30+ runs, nothing
plausibly changed). No code change, no agents.
## Run 427 (7 Dec): docs-only, no code change. Scheduled-task LOOKS LIST (1-8, 24 Nov)
still stale/settled; checked every BACKLOG [ACTIVE] item fresh (not from memory) - all
still gated (her taste, real-browser/GPU, CC0 network reconfirmed 403, PAUSED-MAP).
Closed one real open question instead: BUG_BASH row 21's residue ("29 live climbs
remain near canal bridge ramps, unchecked") re-tested against the CURRENT
src/playerVehicleGuard.js (its 5-7 Dec MAX_Y=0.12 rewrite, not in place when that
29-climb number was measured) using tmp/pulia-climb-check.mjs (one-off, calls the
real riseBlocked()/RAMPS): 10/10 simulated approaches to the old canal.js pulia now
stop before the deck, 0 climb - the earlier bug reads as already fixed as a side
effect of the later rewrite. gh still Bash-denied. No agents.
## Run 419 (7 Dec): no-op, 29th straight since ~389. Re-synced detached HEAD (routine,
no diff, origin/main==4a5ddaa). Scheduled-task prompt's LOOKS LIST (1-8) is stale (24
Nov) and already settled since run ~140 - not re-picked/re-audited per STATE.md. Checked
BACKLOG [ACTIVE]: all still gated (her taste, real-browser/GPU container limit, CC0
network, or PAUSED-MAP); M7 flavour NPC is a character, out of scope per this run's own
rules regardless of draw-call headroom. Re-tested the 2 cheap blockers: `gh run list`
Bash-permission-denied (same since 389); polyhaven.com/ambientcg.com CONNECT 403 at
proxy (same). Not re-sending run 393's PushNotification (nothing changed). No agents.
## Run 414 (7 Dec, no-op)
- HEAD detached + stale local main (routine) - fixed, `git checkout -B main origin/main`,
  no diff. npm ci (node_modules was missing). missions-check: 401 pass, 0 fail, 1 warn
  (temple bell, already in NEEDS_YOU). `gh run list` Bash-permission-denied (same since
  ~389, 26 straight now); polyhaven.com CONNECT 403 at proxy (same). BACKLOG [ACTIVE]
  items all still gated (her taste, real-browser/GPU, CC0 network, PAUSED-MAP) - none
  newly unblocked. Not re-sending run 393's PushNotification (no reply yet). No agents.

## Run 413 (7 Dec, no-op)
- Repo was ahead of stale local origin/main ref by 2 real commits from the run just
  before this one (travel-switch + jitter/chunking pass, both already logged above);
  re-fetched and fast-forwarded, no conflict, nothing lost.
- Checked BACKLOG [ACTIVE]/NEEDS_YOU/STATE for anything newly unblocked by that perf
  pass (M7 flavour NPC needs draw-call headroom, can't measure it - perf-check-calls.mjs
  needs a full build+browser, times out here, same container limit). Nothing else
  found undone and ungated.
- Live-checked the 2 cheap signals again: `gh run list` Bash-permission-denied (same
  since ~389); polyhaven.com CONNECT 403 at proxy (same). LOOKS LIST 1-8 still settled
  ~run 140, not re-picked. No code change, no agents.
## Run 409 (7 Dec, no-op)
- Confirmed same 3 blockers live, not trusting the log blind: `gh run list` Bash-
  permission-denied (sandbox-level, not retryable); polyhaven.com/ambientcg.com both
  CONNECT 403 at the proxy (Capabilities network allowlist). Same as every run since
  ~389, 21st straight no-op.
- BACKLOG [ACTIVE] all still gated (her taste, real-browser/GPU, CC0 network, or
  PAUSED-MAP); LOOKS LIST 1-8 (this scheduled task's own stale prompt) settled ~run
  140, not re-picked or re-audited (A6). Not re-sending run 393's PushNotification -
  nothing changed since. No code change, no agents.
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
- Run 400 (7 Dec): no-op. List items settled (temple/sabzi 2 Dec, coords packed-driven, load cut her look call). gh denied, CI unconfirmable; node_modules missing so missions-check not rerun (401/0/1 last run). No agents.
- Run 401 (7 Dec): no-op. Fresh container (npm ci done; HEAD detached on checkout,
  re-synced to origin/main==70ca69d). Re-verified live: `gh auth status`
  Bash-permission-denied; polyhaven.com CONNECT-tunnel 403 - same as runs 387-400.
  missions-check 401/0/1, no regression. BACKLOG [ACTIVE] all still gated (her
  taste call, real-browser/GPU limit, CC0 network, or PAUSED-MAP). Spot-checked
  LOOKS LIST 1-8 against code (haystack roughness=1, cycle accel/sprint, wall
  variety mix) - genuinely implemented, not just claimed; not re-picking. No agents.
- Run 403 (7 Dec): no-op, same 3 blockers, no re-audit. Re-synced detached HEAD to
  origin/main (10af6b6). Live-checked only the 2 cheap signals: `gh run list`
  Bash-permission-denied (same as every run since ~389); polyhaven.com/ambientcg.com
  both CONNECT 403 at the proxy (same). Scheduled task's own prompt is the stale 24
  Nov LOOKS LIST - STATE.md says that list settled ~run 140 and is reconfirmed
  dozens of times since; did not re-pick or re-build it. BACKLOG [ACTIVE] items all
  still gated (her taste, real-browser/GPU, CC0 network, or PAUSED-MAP) - none newly
  unblocked. Not re-sending run 393's PushNotification (nothing changed since). No
  code change, no agents.
- Run 404 (7 Dec): no-op. Fresh container (npm ci). missions-check 401 pass, 0 fail, 1 warn (temple bell, open). gh denied, CI unconfirmed. List items all settled; no code change, no agents.
- Run 405 (7 Dec): no-op, same 3 blockers, no re-audit. Re-synced detached HEAD to
  origin/main (c2fb119). Live-checked only the 2 cheap signals: `gh run list`
  Bash-permission-denied (same as every run since ~389); polyhaven.com/ambientcg.com
  both CONNECT 403 at the proxy (same). BACKLOG [ACTIVE] items all still gated (her
  taste, real-browser/GPU, CC0 network, or PAUSED-MAP) - none newly unblocked. Not
  re-sending run 393's PushNotification (nothing changed since). No code change, no
  agents.

- Run 406 (7 Dec): no-op. missions-check 0 fail (401 pass, 1 warn). gh still denied, so CI unconfirmed. Temple/sabzi/moved places/load cut: unchanged, decided or her look call. No agents.
- Run 407 (7 Dec): no-op, same 3 blockers, no re-audit. `gh auth status`/`gh run list`
  Bash-permission-denied (same as every run since ~389); polyhaven.com/ambientcg.com
  both CONNECT 403 at the proxy (same). BACKLOG [ACTIVE] items all still gated (her
  taste, real-browser/GPU, CC0 network, or PAUSED-MAP) - none newly unblocked. Not
  re-sending run 393's PushNotification (nothing changed since). No code change, no
  agents.

## Run 408 (7 Dec, no-op)
- missions-check: 401 pass, 0 fail, 1 warn (temple bell, already in NEEDS_YOU). gh still Bash-denied, CI unconfirmable.
- Temple/sabzi front decided 2 Dec; no open hard-coded-coordinate or unsliced-land item in BACKLOG/NEEDS_YOU; load cut is her call. No code change, no agents.
- Run 410 (7 Dec): no-op. missions-check 401 pass, 0 fail, 1 warn (temple bell, open). gh Bash-denied, CI unconfirmed. List items unchanged (decided 2 Dec / her look call). No agents.
- Run 411 (7 Dec): no-op. Fixed detached HEAD (git checkout -B main origin/main,
  no diff, routine). missions-check: 401 pass, 0 fail, 1 warn (temple bell, open,
  already in NEEDS_YOU). `gh run list` Bash-permission-denied (same since ~389);
  polyhaven.com/ambientcg.com both CONNECT 403 at proxy (same). BACKLOG [ACTIVE]
  items all still gated (her taste, real-browser/GPU, CC0 network, PAUSED-MAP) -
  none newly unblocked. Not re-sending run 393's PushNotification. No agents.

## Run 412 (7 Dec): no-op. gh still Bash-denied, CI unconfirmable. List items (temple, sabzi, moved places, load cut, land slices) already decided or gated per STATE.md. No agents.
- 7 Dec Sonnet/medium (her 6 Dec travel order, build work not hard reasoning): three travel cards bicycle / tractor / walk (svg glyphs, motorbike card replaced, code kept as LEGACY_TRAVELS), src/travelSwitch.js (icon decision with hysteresis, 0.6 s dwell, 3 s cooldown, refuses taps above 2 m/s) on src/travelZone.js (rig-legal lane within 3.5 m AND outside the ring-road village core); tap swaps vehicle in place only where the body fits (walls, no-vehicle zones, people, animals, vehicles via the player guard) else toast; fixes the old swap facing backwards (tractor ry = cycle heading + PI); rider bake starts on card tap (350 ms debounce, skipped for walk); save carries `vehicle`, Continue restores the tractor only if allowed and fitting. Checks: build:unchecked, tools/travel-switch-check.mjs (new), hero-stuck, player-vehicle(-hard), yield 1-3, agents-writers, lane-wall, crowd-sim all pass. UNVERIFIED in a real browser: icon look and position, tap feel, tractor camera after the swap, the real fit test on live colliders, Continue restore. No agents.
- 7 Dec Sonnet/medium (jitter pass, build work not hard reasoning): plant and slim sets split into 40 m chunks with static bounding spheres (src/spatialChunks.js, frustum culling now skips off-screen chunks; same distance rule, same counts); web preset plantMidRadius 30 (radii 40-50 m) and slimHide 70 (small decoration, vehicles and big things unchanged); animals NOT chunked (9 callers own the matrices, herd spread makes one sphere useless); skin 2048 preview in tmp/tex-preview/before-after-sheet.png, NOT applied (her call). No GPU here, real-game feel unverified. No agents spawned.
## Run 415 (7 Dec): no-op. missions-check 401 pass 0 fail; build:unchecked ok; gh still Bash-denied so CI unconfirmable. Temple/sabzi decided 2 Dec; other list items gated (browser, CC0 network, her look call). No agents.
## Run 416 (7 Dec): no-op, 27th straight since ~389. Fixed detached HEAD (routine,
no diff). missions-check 401 pass/0 fail/1 warn (temple bell, open); build:unchecked
ok (pre-existing 195MB/90MB and character-triangle advisories, unchanged). `gh run
list` Bash-permission-denied (same since 389); polyhaven.com CONNECT 403 at proxy
(same). All BACKLOG [ACTIVE] items still gated (her taste, real-browser/GPU, CC0
network, or PAUSED-MAP) - none newly unblocked. Not re-sending run 393's
PushNotification (nothing changed). No code change, no agents.
## Run 417 (7 Dec): no-op, 28th straight since ~389. Fixed detached HEAD (routine, no
diff, origin/main==108b4df). Looked past the named BACKLOG items for a fresh code-level
win (same vein as runs 412/414/416's real landings) - checked check-budget (same
pre-existing breaches: parked characters, signage-atlas 3072px, 195MB/90MB, all
already flagged/parked, none newly actionable) and signage-atlas usage (generated by
signPaint.js, shops-worker scope, left alone). Re-tested the 2 cheap blockers: `gh run
list` Bash-permission-denied (same since 389, 28 straight); polyhaven.com CONNECT 403
at proxy (same). missions-check 401 pass/0 fail/1 warn (temple bell, open, unchanged).
BACKLOG [ACTIVE] all still gated (her taste, real-browser/GPU, CC0 network, or
PAUSED-MAP). Not re-sending run 393's PushNotification (nothing changed). No code
change, no agents.
- 7 Dec Sonnet/medium (jitter pass, build work not hard reasoning): shadow manager scan (scene walk) and tick (distance test) now time-sliced over frames (src/renderer.js; first pass still whole; same caster set, measured worst update 12.4 ms to 1.3 ms on 39k nodes/18k casters); real animal InstancedMeshes now frustum-culled by an exact live sphere from their instance matrices (src/realAnimals.js, replaces frustumCulled=false; roamAnimals unchanged in view). Unverified on a real GPU. animal-model-check fails only on another agent's untracked src/dogRig.js. No agents.
- 7 Dec Opus/medium (second loading screen, hard boot reasoning): after the press nothing new is shown now: chooser stays up (Start reads Starting...) or title stays (pressed button reads Starting...) until the first village frame, no title-with-Loading return. warmRender() in main.js draws one real composer frame under the opaque title at gate end (SwiftShader 2.7 s, +10 programs: post passes and shadow depth, which compileAsync never covered) and again when the deferred maps land (5.9 s, +13 programs, so those maps DO change programs). Default rider bakes when the chooser opens. tools/boot-profile.mjs now clicks the chooser, CONT=1 tests Continue, logs what is seen after the press. SwiftShader crashed every run before/after press, so press-to-first-frame after the fix is UNMEASURED; real GPU unverified. Sims all pass.
- 7 Dec Sonnet/medium (build work, no hard reasoning): src/mergeStatic.js load-time merge, pixel-identical: slim bus 49 -> 2 draw calls (stripped parts become one mesh with vertex colour, slimAssets.js), tata_ace 11 -> 1, eicher 10 -> 2, thela stall 14 -> 3, tractor 9 -> 1, same-material merge for parked/roaming vehicles (jeep 20 -> 11, tractor 11 -> 8, mini_truck 7 -> 3, thela_b 9 -> 6); triangles unchanged; GPU look unverified. No agents.
- 7 Dec Sonnet/medium (full-chain verification, no hard reasoning): found + fixed TDZ in 97db1dd (src/ui.js startNew called pick() before its const, throwing 'Cannot access pick before initialization' on every New game press); moved the call after the definition. npm run build stops at licence-audit (21 files, pre-existing, same at e1eef3d^); browser steps crash in this container (A7). No agents.

## Run 418 (7 Dec): no-op. missions-check 402 tests: 401 pass 0 fail 1 warn (temple bell, open); build:unchecked ok; 3 of 4 instant checks ok, licence-audit --check fails (pre-existing). gh Bash-denied, CI unconfirmable. Temple/sabzi decided 2 Dec; other list items gated. No agents.
- 7 Dec bazaar whites: baked bazaar_row hb_main/hb_props now cream-capped (#e8e0d0, warm bias) via capShopAlbedo in assetSlots mergeSlotModels; agents: none (Sonnet, low, small shared-shader change).
- 7 Dec Sonnet/medium (player-vehicle bugs, build work not hard reasoning): tractor now has its seated driver (src/tractorDriver.js: roaming's baked tractordriver_lo, made once, on the body pivot, shown only while mounted; the capsule was hidden on mount and nothing replaced it), tractor tyres split per side and spun (front steer, own radii, vehicleModels.js), top speed 3.2 -> 6 m/s (reverse 2.5, ease-up 1.4), stuck fix: brakeCap no longer caps a heading that moves away from / along a contact (it froze forward AND reverse beside a vehicle); new tools/player-stuck-check.mjs (6804 runs, old guard 324 fails, now 0). Sims pass. UNVERIFIED on a real GPU: driver seat look, wheel spin direction/look, tractor feel at 6 m/s, girl rider on the tractor (driver is the man). No agents.
- 7 Dec Opus/medium (Continue still showed a loading screen, hard boot reasoning): the title dropped on the FIRST frame, then the zone/prop hold could start a frame later and show 'Loading the next part of the village' over a frozen view (worst on Continue at a saved spot far from the opening point; also a stale __streamHolding read). Now main.js sets window.__startSettled only after the first frame plus 6 frames in a row with no hold and no unbuilt zone at the player (8 s cap), and ui.js launch keeps the title (button 'Starting...') until then. tools/boot-profile.mjs gets CONTPOS=x,z[,vehicle] (the bare CONT save has no layout, so its position was always dropped: CONT never tested a far save). Checks: build:unchecked ok, hero-stuck-sim, yield-sim 1-3, crowd-sim, travel-switch-check pass; unminified New/Continue: no pageerror up to the press. UNVERIFIED: SwiftShader tab crashes (7 GB box) after every press, New and Continue, so the post-press screen sequence is not observed here; needs a real-GPU look.
- Run 420 (7 Dec): no-op. Temple/sabzi decided 2 Dec, no hard-coded moved coords, load cut and land layers her call. missions-check 401/0/1, build:unchecked ok. gh denied, CI unconfirmable. No agents.
- 7 Dec Opus/medium (her THIRD "more than one loading screen", hard boot reasoning, no agents): likely root cause found: src/swRegister.js reloaded the page on service-worker takeover, i.e. the whole loader ran TWICE on the first visit after every deploy (page is network-first, so the reload was redundant); removed. Now ONE loader: gate (main.js setReadyGate) also waits for late chunks, deferred normal/roughness maps (+compile), rider bake (every player's default rider bakes at boot), and a real warm frame at the opening spawn AND the saved spot; Play/Continue/New game are hidden (CSS) until then, no 'Loading...'/'Starting...'; the press hides title+chooser at once and draws that frame; zone/prop hold and its notice suppressed for 10 s after the press. boot-profile marks mapsReady/warmAt_spawn/warmAt_saved/titleHidden/swTakeover. SwiftShader: gate 14 s -> 64 s (maps ~42 s here), press -> title hidden 0 ms; pageerror check New game + Continue (unminified) none; hero-stuck, yield 1-3, crowd, travel-switch pass; licence-audit --check fails (pre-existing). Unverified on a real GPU.
## Run 421 (7 Dec): no-op. Re-checked fresh (not just re-read): polyhaven.com/
ambientcg.com both CONNECT 403 at proxy; `gh run list` Bash-permission-denied - no
change since run 389 (30 straight). licence-audit --check re-read: still fails,
all pre-existing (Tripo-plan question on characters, unattributed vehicles_baked/
signage-atlas files) - not ours to fix (characters/vehicles/signage scope).
BACKLOG [ACTIVE] all still gated (her taste, real-browser/GPU, CC0 network,
PAUSED-MAP) or out-of-scope (M7 character). Not re-pushing run 393's
PushNotification. No agents.
## Run 422 (7 Dec): no-op, 31st straight on the top-level check, but see run 421's
bazaar/ground-feel landing above - this loop is still producing real work, the
"no-op" label is only about the stale 24 Nov LOOKS LIST / gated BACKLOG. Fresh
container (npm ci). missions-check 401 pass/0 fail/1 warn (temple bell, open,
unchanged); build:unchecked clean, pre-existing advisories only. Re-verified live:
`gh run list` Bash-permission-denied (same since 389); polyhaven.com/ambientcg.com
both CONNECT 403 at proxy (same). New fact: deploy.yml (4409f52, another session,
her 8 Dec order) is now workflow_dispatch-only - auto-deploy on push is OFF, test
locally. So "CI unconfirmed" is no longer a pending/gh-blocked state, there is
simply no auto-CI to confirm anymore; stop phrasing it as pending. BACKLOG
[ACTIVE] all still gated (her taste, real-browser/GPU, CC0 network, PAUSED-MAP).
No code change, no agents.
- 7 Dec Opus/medium (bazaar freeze + ground feel, hard collision reasoning): real-world repro tools/bazaar-stuck-sweep.mjs (2593 real colliders + heights captured from the built game by tools/bazaar-capture.mjs into tools/fixtures/bazaar-world.json, real zones/resolvers/guard, cycle + tractor + tractor+trolley, 1 m/2 m grid x 8 headings x dt 1/60-1/10, sustained-progress rule). Before: 11 frozen starts (quick grid; mostly dt 1/30; turning scales with speed and main.js zeroes speed on every blocked frame, so a tractor across a 4 m lane re-accelerates from 0 and turns ~0.05 rad/s), 43 cycle wall dips > 3 cm (glancing heading swing not re-resolved). After (67788 starts): 0 frozen; 14 dips > 3 cm left (tractor turning at 10-30 fps, a few cycle glancing), the tractor ones reproduce with --no-escape: open item, printed as WARN. Fix: src/vehicleEscape.js (held input + no progress 0.3 s -> bounded creeps: turn/slide/reverse/side with small re-centring, never deeper vs walls, zones, people, other vehicles; overlapping -> eased out), wired for tractor (+trolley pose) and cycle in main.js; cycle glancing swing capped 0.12 rad/frame, re-resolved, undone if still in a wall. Ground feel: src/groundFeel.js (tractor: surfaceRoughness at axles -> top speed x(1-0.3 rough), position-based pitch/roll/lift spring, breaker kick, camera micro-shake, engine load to audio.setVehicle) + navigator.vibrate on touch only, throttled, off when muted (tractor rough/breaker, cycle breaker/rough). Checks pass: sweep, hero-stuck-sim, player-vehicle-check/-hard-check, player-stuck-check, yield-sim 1-3, agents-writers, lane-wall, travel-switch, crowd-sim, build:unchecked; licence-audit pre-existing fail. Unverified on GPU / real phone. Agents: none.
- Run 423 (7 Dec): no-op. missions-check 401/0/1, build:unchecked ok. Temple/sabzi decided 2 Dec, no hard-coded moved coords, load cut and land layers her call; deploy is manual-dispatch only so no CI to confirm. No agents.
## Run 424 (7 Dec): no-op on new ground. Picked up STATE's flagged non-audit item (14 bazaar glancing-dip WARN): node_modules was missing (ran npm ci); even `--quick` sweep now times out >110s here, worse than run 421's full-sweep limit - no new coords reproducible, not re-attempted further (container, not the diff).
Checked mergeStatic.js (7 Dec draw-call pattern) for more targets: scooters.js/iceCreamCarts.js/jeep.js/parkedOwners.js/cartCargo.js load no GLBs of their own, they reuse the shared vehicle models villageVehicles.js/roamingTraffic.js already merge - no further low-risk target found, that avenue is exhausted.
Per the project's own standing rule against repeat audits/monitoring loops: skipped re-checking gh/polyhaven/ambientcg/missions-check this run (unchanged 30+ straight checks, same since run 389) - will re-check once something plausibly changed, not on a fixed cadence.
BACKLOG [ACTIVE] all still gated (her taste / real-browser-GPU / CC0 network / PAUSED-MAP) per runs 421-423, unchanged. No code change, no agents.

Run 425: git log clean, missions-check 0 FAIL (401 pass, 1 warn), list items (temple/sabzi/moved places/load cut) already decided or her look call per STATE. No code change, no agents. deploy.yml manual-only so no Actions to confirm.
## Run 426 (7 Dec): fixed BUG_BASH #1 for real (banana). tools/placed-props-new-check.mjs
still required >=8 banana_plant/banana_tree rows and its --write path still generated
banana clusters, despite her 8 Dec order to remove them everywhere; check now requires
exactly 0, generator code removed. FAIL count 9 -> 8 (remaining 8 = pre-existing
pot-quota items, NEEDS_YOU 8 Dec, left failing on purpose, not touched). Also noted: an
earlier/parallel firing (360e552/9e87c3b/6d45793) landed vehicleEscape.js whole-village
sweep work + BUG_BASH rows 10/21-25 with no handoff/STATE entry of its own - backfilled
in STATE.md so it isn't lost. build:unchecked + 3 instant checks pass; licence-audit
--check pre-existing fail only. gh still Bash-denied, not re-checked (unchanged 30+
runs, A6). No agents (small, in-scope, no hard reasoning).

## Run 432 (8 Dec): no-op. Fresh container (npm ci). build:unchecked ok (same
pre-existing budget advisories: 194.8MB vs 90MB cap, pre-existing character/texture
overages). missions-check 401/0/1, same as run 431. LOOKS LIST 1-8 settled ~run 140,
not re-audited (A6). BACKLOG [ACTIVE] all still gated (her taste, real-browser/GPU,
CC0 network, PAUSED-MAP), unchanged. gh still Bash-denied (auto-mode deny rule, not a
repo issue), polyhaven/ambientcg not re-checked (unchanged 30+ runs, A6). No code
change, no agents.
- Run 436 (8 Dec): no-op. Same HEAD d643ff9, missions-check 401/0/1 green; list items settled/her call, nothing newly unblocked. No agents.
- Run 438 (8 Dec): no-op, missions-check 401/0/1 green, build:unchecked clean, temple/sabzi/load/moved-places already settled, nothing newly unblocked.
- Run 439 (8 Dec): no-op. Fresh container (npm ci), HEAD unchanged at defe692. Checked
  gh (still Bash-denied, auto-mode) and polyhaven (still proxy 403) - both unchanged.
  BACKLOG [ACTIVE] all still gated (her taste, real-browser/GPU, CC0 network,
  PAUSED-MAP) per run 437's full re-read, nothing newly unblocked. No code change, no
  agents.
## Run 441 (8 Dec): no-op. Fresh container (npm ci). missions-check 401/0/1, build:
unchecked clean - both match prior runs, no regression. Checked whether the two 8-Dec
"decide yourself?" quota asks (pot quota, plant-floor) were safe to leave for her:
placed-props-new-check.mjs confirmed non-blocking (exit 0 at FAIL 8, unchanged since
run 426), so it's not a stuck gate - correctly parked, left as-is (same-day, full
context already given, no new info). gh still Bash-denied, CC0 network not re-checked
(unchanged 30+ runs, A6). BACKLOG [ACTIVE] all still gated. No code change, no agents.
- Run 443 (8 Dec): no-op. Fresh container (npm ci). missions-check 401/0/1 green,
  build:unchecked clean (same pre-existing advisories: 194.82MB vs 90MB cap,
  character/texture overages, unchanged). LOOKS LIST 1-8 settled ~run 140, not
  re-audited (A6). BACKLOG [ACTIVE] all still gated (her taste, real-browser/GPU,
  CC0 network, PAUSED-MAP) - re-read, nothing newly unblocked. gh still Bash-denied
  (auto-mode deny rule). Other lane branches on remote (s7-*, wip/kinematic-steering)
  exist but merging them is not my call. No code change, no agents.
- Run 444 (8 Dec): no-op. Fresh container (npm ci), HEAD unchanged at 27ed117 (origin/main,
  clean). Re-checked gh (still Bash-denied, auto-mode) and CC0 sites (polyhaven+ambientcg
  still proxy 403, confirmed live not assumed). Other-lane branches (s7-*, wip/kinematic-
  steering) are gone from origin now (git branch -r shows only main) and never merged
  (no trace in log) - nothing recoverable, not this loop's call to chase further.
  BACKLOG [ACTIVE] re-read: all still gated (her taste, real-browser/GPU, CC0 network,
  PAUSED-MAP). No code change, no agents.
- Run 447 (8 Dec): no-op. Stored list settled (temple/sabzi decided 2 Dec, load 3.74 MB, no hard-coded moved coords, land layers her call). missions 401/0/1, build:unchecked ok. gh denied, CI unconfirmable. No agents.

## 8 Dec agents (bug bash rows 26-35)
- Sonnet, default effort: tractors, clothes, followers, row 7 gas cylinders, Chowkidar gate, hero placement, walker ghosting, duplicates and gate shrubs, hero budget check, hero cap (build work).
- Haiku: claim checkers (banana claim, verifier); the last verifier was stopped by a server restart.
- Opus, medium: signboards (rows 9, 29, 31), runtime-faithful check needed hard reasoning. Resumed once after restart.
- Fable: not used.
- Run 448 (8 Dec): no-op. HEAD advanced to 4096c65 since run 447 (8-Dec agents batch
  landed in between). Fresh container (npm ci). Re-ran missions-check (401/0/1, same)
  and build:unchecked (exit 0, same pre-existing advisories, 194.85MB vs 90MB cap) on
  the new HEAD - no regression from that batch. LOOKS LIST 1-8 and BACKLOG [ACTIVE]
  unchanged (standing rules / her-call, not new work). gh still Bash-denied
  (auto-mode), CI unconfirmable. No agents this run.
