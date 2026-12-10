# Archived handoff entries, 6 Dec and earlier (moved from docs/handoff.md, run 35, 10 Dec, per efficiency.md A3/A4)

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

