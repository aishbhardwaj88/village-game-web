# State - rewritten every run, max 40 lines
Last updated: 1 Dec (scheduled run 122). No game-code change; all ACTIVE BACKLOG items
still blocked on existing gates (her material-freeze verdict, real-browser container
limit, CC0/gh external access, landLayout.js off-limits scope). Not a repeat audit
(A6) - re-checked only NEEDS_YOU.md for new her-answers, found none since 25-27 Nov.
LAST_FULL_PASS=3362c4f (browser-based Tier 2 steps still slow/incomplete here - see
run 121 finding below, unchanged).
## Run 121 finding (carried forward, not re-measured this run)
- Headless Chromium via Playwright can launch and run real page content in this
  container (confirmed run 121): `tools/screenshot.js` and `tools/world-validator.js`
  checks 1-4 completed for real. Checks 5/6/9 (reachability walk, full structural-mesh
  sample, NPC waypoint trace) did not finish in two attempts (150s, 9m40s+) - likely
  SwiftShader software rendering, not a hang.
- How to resume: run the tool directly (not via `npm run build`), background
  (`nohup ... &`), Bash tool's own high `timeout` (up to 600000ms). Kill stray
  `vite preview`/chrome procs first (`fuser -k 5235/tcp`).
- check 4 (wall-footprint collider coverage) FAILed for real: 106/5302 cells
  uncovered, clustered x~600-605,z~16-21 (near bazaar/new-shops - shops worker's
  scope, needs a look before editing, not touched).
## Current state
- Feature-complete against GAME_COMPLETE.md, no regressions found/expected.
- LOOKS LIST (1-7) + missions/side-jobs (item 8) done/settled/parked, last measured
  399/0/3 at run 109; not re-measured.
- [ACTIVE] items: lane continuity/NPC-wall trace/MAP.md look (slow not impossible),
  CC0 proxy (403, confirmed, not retested - no new evidence), `gh` denied (Bash
  permission layer, not retested), landLayout.js (off-limits consumer, needs shops
  worker or her OK), GATED-HER material freeze (pending).
- handoff.md ~1430+ lines, overdue for A3/A4 archive - still deferred (needs a
  dedicated pass; would be a notes-only commit with no code change to ride in, A5).
- NEEDS_YOU.md ~25+ open items, unchanged since 25-27 Nov - re-checked tail this
  run, no new answers.
## Next 5 items
1. A future run with more time budget could try the check-4 bazaar-area gap (flag
   to shops worker, don't edit directly - out of scope), or run world-validator
   fully in background across multiple short polls.
2. handoff.md archive pass (A3/A4) - still deferred, needs a dedicated pass riding
   inside a real code commit (A5), or an explicit housekeeping exception.
3. Watch NEEDS_YOU for her answers (~25+ open items, unchanged since 25-27 Nov).
4. Re-test gh/CC0 only on new evidence, not a timer (per run 117's decision).
5. If she answers the material-freeze or any map-position question, that's the
   next real unblock - nothing to do proactively until then.
## Known about this container
- node_modules missing fresh - `npm ci` only when a build is actually needed.
- Fresh containers start shallow + detached HEAD - fetch/repoint main, move on.
- Headless browser: works but slow (see above) - no longer a flat "can't run one".
- public/assets is 187MB (characters, another worker's scope) vs 56MB cap.
