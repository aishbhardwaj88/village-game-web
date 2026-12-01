# State - rewritten every run, max 40 lines
Last updated: 1 Dec (scheduled run 130). No code change. missions-check 399/0/3, build:unchecked + 4 instant checks all pass on fcff356 (needed npm ci). Prompt's 25 Nov deadline is already past. gh still denied.
match (5536a77), no detached HEAD, no npm ci needed. Re-verified this run
(not from old notes): `gh auth status`/`gh run list` still denied by the Bash
permission layer; CC0 domains (polyhaven.com, ambientcg.com) still 403 at the
agent proxy. Both unchanged since run 109 - these are account-level
Claude.ai Capability settings, not something this loop can fix itself.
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
- LOOKS LIST (1-8) re-traced this run by reading the real code, not the log:
  haystacks roughness=1 (src/haystacks.js), textures-fetched-twice fixed
  (src/sharedTextures.js, 24 Nov), school_bell "float" confirmed not-a-bug
  (26 Nov), canal distance is [PAUSED-MAP]. All genuinely settled or parked.
- [ACTIVE] BACKLOG items, all still gated: lane continuity/NPC-wall trace/MAP.md
  look (need a real browser, container can't run one reliably), landLayout.js
  (shops-worker/her-OK needed to cross scope - see below), GATED-HER material
  freeze, M7 NPC (needs a draw-call count this container can't take).
- landLayout.js re-measured fresh this run (not just quoted from 24 Nov): raw
  file (approved-map-2026-11-25.json) vs mapData.json now agree on 410/436
  place positions and 1042/1059 object rings within 5cm - divergence is much
  smaller than the 24 Nov finding and mostly confined to `new_sqx_*` (not-yet-
  built bazaar/shop units, already shops-worker scope). Still can't verify a
  consumer switch is safe without a working browser (ground-height sink risk,
  same as the one real regression this caused before) - still parked, not
  attempted.
- handoff.md ~1470+ lines, overdue for A3/A4 archive - deferred (A5 blocks a
  notes-only commit; needs a real code commit to ride in, or her exception).
- NEEDS_YOU.md ~40+ open items, confirmed unchanged since 25-27 Nov via git log.
  Added one new line this run: flagged the ~20-run empty streak and asked her
  to either flip the gh/CC0 capability settings or slow this schedule down.
## Next 5 items
1. Flag check-4's bazaar-area gap to the shops worker when seen (don't edit it).
2. handoff.md archive pass (A3/A4) - deferred, needs a real-commit ride-along.
3. Watch for her NEEDS_YOU/schedule answer via `git log` on the file (cheap).
4. Re-test gh/CC0 only on new evidence, not a timer.
5. If she answers material-freeze/landLayout.js-scope/props-review or the
   schedule question, that's the next real unblock.
## Known about this container
- node_modules present this run - `npm ci` only when missing.
- Fresh containers start shallow + detached HEAD - fetch/repoint main, move on.
- Headless browser: works but slow (see above) - no longer a flat "can't run one".
- public/assets is 187MB (characters, another worker's scope) vs 56MB cap.
- gh CLI: Bash permission layer denies it - every run since 109, re-confirmed.
