# State - rewritten every run, max 40 lines
Last updated: 1 Dec (scheduled run 125). No code change; list items settled, missions-check 399/0/3, gh denied (CI unverified).
still blocked on existing gates (her material-freeze verdict, real-browser container
limit, CC0/gh external access, landLayout.js off-limits scope). Not a repeat audit
(A6) - re-checked NEEDS_YOU.md for new her-answers, found none since 25-27 Nov (20th+
no-code-change run in this stretch). HEAD was detached from a stale local main this
run (first since ~109) - refetched, rebuilt main to match origin/main, clean.
LAST_FULL_PASS=3362c4f (outside this container's shallow history now; Tier 2
browser checks still slow/incomplete here - see run 121 finding below, unchanged).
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
  freeze.
- handoff.md ~1435+ lines, overdue for A3/A4 archive - deferred (A5 blocks a
  notes-only commit; needs a real code commit to ride in, or her exception).
- NEEDS_YOU.md ~25+ open items, unchanged since 25-27 Nov (19+ days) - re-checked
  this run, no new answers. One open FYI: a stray BACKLOG.md header claims
  docs/PARALLEL.md overrides this file - not followed, already flagged to her.
## Next 5 items
1. Flag check-4's bazaar-area gap to the shops worker when seen (don't edit it).
2. handoff.md archive pass (A3/A4) - deferred, needs a real-commit ride-along.
3. Watch NEEDS_YOU for her answers (~25+ open items, unchanged since 25-27 Nov).
4. Re-test gh/CC0 only on new evidence, not a timer (per run 117's decision).
5. If she answers material-freeze/map-position, that's the next real unblock.
## Known about this container
- node_modules missing fresh - `npm ci` only when a build is actually needed.
- Fresh containers start shallow + detached HEAD - fetch/repoint main, move on.
- Headless browser: works but slow (see above) - no longer a flat "can't run one".
- public/assets is 187MB (characters, another worker's scope) vs 56MB cap.
- gh CLI: Bash permission layer denies it (confirmed run 123) - every run since 109.
