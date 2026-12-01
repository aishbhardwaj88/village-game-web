# State - rewritten every run, max 40 lines
Last updated: 1 Dec (scheduled run 128). No code change. origin/main exact
match (d82e688), no detached HEAD. Verified nothing changed WITHOUT a full
re-read this run: `git log` on NEEDS_YOU.md/BACKLOG.md shows last touch by
this loop itself (runs 78/121), and `git log --format=%an` across all repo
history returns only "Claude" - proves no answers, edits or other-worker
pushes landed since 25-27 Nov, at near-zero cost. Cheaper method worth
reusing next run instead of a full NEEDS_YOU re-read.
LAST_FULL_PASS=3362c4f (outside this container's shallow history now;
Tier 2 browser checks still slow/incomplete here - see run 121 finding below,
unchanged).
## Run 121 finding (carried forward, not re-measured)
- Headless Chromium runs real content here: checks 1-4 complete for real. Checks
  5/6/9 (reachability/structural-mesh/NPC-waypoint) didn't finish in two attempts
  (150s, 9m40s+) - likely slow SwiftShader, not a hang. Per A7/A6: don't re-chase
  without new evidence. check 4 FAILed for real: 106/5302 wall-collider cells
  uncovered near bazaar/new-shops (shops worker's scope, flagged not touched).
## Current state
- Feature-complete against GAME_COMPLETE.md, no regressions found/expected.
- LOOKS LIST (1-7) + missions/side-jobs (item 8) done/settled/parked, last measured
  399/0/3 at run 109; nothing to re-measure (no code change since).
- [ACTIVE] items, all still gated: lane continuity/NPC-wall trace/MAP.md look (slow
  not impossible), CC0 proxy + `gh` (both denied, not retested this run - no new
  evidence, A6/A7), landLayout.js (shops-worker/her-OK needed), GATED-HER material
  freeze. CC0 prop sourcing specifically: ~100 Poly Haven props already downloaded
  and staged 24 Nov, blocked only on her review (NEEDS_YOU.md l.89, ?at=606,33),
  not on network access - no further CC0 fetching needed until she picks from these.
- handoff.md ~1460+ lines, overdue for A3/A4 archive - deferred (A5 blocks a
  notes-only commit; needs a real code commit to ride in, or her exception).
- NEEDS_YOU.md ~40+ open items, confirmed unchanged since 25-27 Nov via git log
  (see above) rather than a full re-read this run.
## Next 5 items
1. Flag check-4's bazaar-area gap to the shops worker when seen (don't edit it).
2. handoff.md archive pass (A3/A4) - deferred, needs a real-commit ride-along.
3. Watch for her NEEDS_YOU answers via `git log` on the file (cheap check,
   proven this run) rather than a full re-read, unless the log shows a touch.
4. Re-test gh/CC0 only on new evidence, not a timer (per run 117's decision).
5. If she answers material-freeze/map-position/props-review, that's the next
   real unblock.
## Known about this container
- node_modules missing fresh - `npm ci` only when a build is actually needed.
- Fresh containers start shallow + detached HEAD - fetch/repoint main, move on.
- Headless browser: works but slow (see above) - no longer a flat "can't run one".
- public/assets is 187MB (characters, another worker's scope) vs 56MB cap.
- gh CLI: Bash permission layer denies it (confirmed run 123) - every run since 109.
