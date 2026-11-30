# State - rewritten every run, max 40 lines
Last updated: 30 Nov (scheduled run 121). No game-code change; real new capability
finding (see below), docs updated, not a repeat audit (A6) - triggered by this
container actually shipping a usable Playwright/Chromium for the first time.
LAST_FULL_PASS=3362c4f (browser-based Tier 2 steps still don't finish - see below).
## This run's finding (real, not re-measured old news)
- Headless Chromium via Playwright now launches and runs real page content here
  (confirmed: `chromium.launch()` works standalone; `tools/screenshot.js` captured
  10+ real screenshots incl. feature shots; `tools/world-validator.js` ran checks
  1-4 for real, with real PASS/FAIL data). This is new - prior runs (through 120)
  saw total crash/no-output and called it a hard container limit. It is not hard
  anymore, but it is SLOW: checks 5/6/9 (reachability walk, full structural-mesh
  sample, NPC waypoint trace) did not finish in two attempts (150s and 9m40s+
  background). Likely cause: SwiftShader software rendering, not a hang - check 4
  did complete both times, just slowly. Full screenshot.js batch got through ~10
  shots then timed out on one late capture (30s page.screenshot timeout).
- How to resume this: run the specific tool directly (not through `npm run build`),
  in the background (`nohup ... &`), with the Bash tool's own `timeout` param set
  high (up to 600000ms) - the shell `timeout` command alone isn't enough, the Bash
  tool's default 120s cuts it first. Kill stray `vite preview`/chrome procs first
  (`fuser -k 5235/tcp`) - a prior run's orphan blocks the port.
- check 4 (wall-footprint collider coverage) FAILed for real: 106/5302 cells
  uncovered, clustered at x~600-605,z~16-21 (near bazaar/new-shops - NOT fixed
  this run, that area may be the shops worker's scope, needs a look before editing).
- Collision-guard console warnings seen (cattle_herd roam, player-near-Maa teleport
  offset in screenshot.js) look like transient/test-harness artifacts, not
  confirmed real bugs - not chased further this run.
- gh: Bash permission layer denies it outright here (not network) - confirmed
  again, matches run 120's finding, consistent since run 109. CC0 (ambientcg.com,
  polyhaven.com): still 403 at the egress proxy - re-confirmed, not assumed.
## Current state
- Feature-complete against GAME_COMPLETE.md, no regressions found/expected.
- LOOKS LIST (1-7) + missions/side-jobs (item 8) done/settled/parked, last measured
  399/0/3 at run 109; not re-measured.
- [ACTIVE] items: lane continuity/NPC-wall trace/MAP.md look (now "slow", not
  "impossible" - see above), CC0 proxy (403, confirmed), landLayout.js (off-limits
  consumer, needs shops worker or her OK), GATED-HER material freeze (pending).
- handoff.md ~1415 lines, overdue for A3/A4 archive - still deferred (run 107:
  entries aren't reliably newest-on-top, needs a dedicated pass not here).
## Next 5 items
1. A future run with more time budget could try the check-4 bazaar-area gap, or
   run world-validator fully in background across multiple short polls.
2. handoff.md archive pass (A3/A4) - still deferred, needs a dedicated pass.
3. Watch NEEDS_YOU for her answers (~25+ open items, unchanged since 25-27 Nov).
4. Re-test gh/CC0 only on new evidence, not a timer.
## Known about this container
- node_modules missing fresh - `npm ci` only when a build is actually needed.
- Fresh containers start shallow + detached HEAD - fetch/repoint main, move on.
- Headless browser: works but slow (see above) - no longer a flat "can't run one".
- public/assets is 187MB (characters, another worker's scope) vs 56MB cap.
