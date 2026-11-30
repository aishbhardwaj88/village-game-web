# State - rewritten every run, max 40 lines
Last updated: 30 Nov (scheduled run 107). REAL CODE CHANGE this run.
LAST_FULL_PASS=3362c4f (Tier 2 browser step still crashes/hangs, container limit).
## This run
- Fresh container, HEAD detached again matching origin/main exactly (no lost work) -
  repointed `main` -> origin/main. `npm ci` run (node_modules missing fresh, as every
  run).
- Tried the A7-suggested fix: a longer screenshot timeout. A minimal boot+single-
  screenshot script (tmp/quick-shot-test.mjs) now completes reliably in ~37s - real
  progress over run 105's "times out at 30s". But the FULL `npm run build` chain
  (world-validator.js, many more checks/steps) still hangs at check 4's geometry
  sampling after getting through checks 1-3 cleanly - same spot as before, killed
  after ~4 min. So: basic load+render is now reliable here; the heavier checks are
  not. Don't re-chase check 4 again without a new angle (A6/A7).
- Checks 1-3 completing (new) surfaced 2 real, long-standing FAILs - fixed both:
  1. vehicle_tractor wall overlap (-0.19m): live probe found the actual collider
     (not the hardware-shop wall the 26/27 Nov notes named) - nudged tractor spawn
     in missionsLayout.js (637.0,32.0 -> 637.4,32.2). Re-verified clear with margin.
  2. school_bell "float" (0.12m): already a confirmed non-bug (real verandah apron,
     props.js's own comment) but never added to world-validator.js's EXCLUDE list -
     added the accept-at-0.12 exception so it stops re-reporting.
- Verified: Tier 1 chain clean (build:unchecked + licence-audit + dup-models +
  material-clone + place-visibility). gh still denied, CC0 proxy still 403
  (re-confirmed once each, not chased further).
- handoff.md archive still overdue (1350+ lines) - found its entries are NOT
  reliably newest-on-top (mixed header formats, interleaved dates from past runs) -
  a blind line-range split risked losing real history, so deferred again. Needs a
  careful one-time pass (read the whole file, sort by actual commit-era, not a
  single run's heuristic).
## Current state
- Feature-complete against GAME_COMPLETE.md. This run's 2 fixes are real polish on
  top of that, not new scope.
- LOOKS LIST (24 Nov playtest, items 1-7) and missions/side-jobs (item 8) done/
  settled/parked, confirmed many runs; item 8's "school bell float" now also
  cleared in the checker (was already visually fine, just mis-reported).
- Remaining [ACTIVE] BACKLOG items: lane continuity/NPC-wall live trace/M7 draw-
  calls/MAP.md look (need check 4+ to finish, still blocked), CC0 proxy (403),
  landLayout.js (5a-MAP + off-limits consumer file), GATED-HER (material freeze).
## Next 5 items
1. If a future container gets check 4 (geometry sampling) to finish: the 4
   browser-gated ACTIVE items (lane continuity, M7 draw-calls, NPC/wall trace,
   MAP.md look) become doable - try longer per-step timeouts there too, same idea
   that worked for checks 1-3.
2. handoff.md: a real archive pass (not attempted blind again) - read start to
   end, find true chronological order, split at 3-days-ago by real content.
3. Watch NEEDS_YOU for her answers (chauraha blockers, material board, etc).
4. If CC0 proxy/`gh` ever work: resume prop sourcing / confirm CI colour.
## Known about this container
- node_modules missing fresh - `npm ci` first. Fresh containers start with HEAD
  detached (harmless if it matches origin/main - repoint `main` and move on).
- Basic page load + one screenshot: reliable now (~37s, generous timeouts).
  `npm run build`'s heavier browser steps (world-validator check 4+, regression-
  check, screenshot.js's full mission script): still hang/don't finish.
- `gh` CLI: denied by the Bash permission layer itself (not a network issue).
- CC0 proxy (polyhaven/ambientcg): still 403.
- public/assets is 187MB (characters, another worker's scope) vs the 56MB cap.
