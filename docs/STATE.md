# State - rewritten every run, max 40 lines
Last updated: 29 Nov (scheduled run 40). No code change (A5 exception: one log line).
LAST_FULL_PASS=3362c4f (Tier 2 browser step crashed, container limit, not a new pass).
## This run
- Run 40: CI green on 177c76a (run 1506), missions 399/0/3, build:unchecked ok. Temple and sabzi checked: packed mapData fronts equal the approved map ([0.017,-1] and [0.643,-0.766]), no snap nudge touches either, ry -91 deg = front yaw 179 + offset 90. No 152 deg turn exists; map-is-law holds, no change. Hard-coded coords for moved places and load size need a real browser / her call (NEEDS_YOU line 93), untouched.
- Run 39: CI green on a27383c (run 1505), 0 new commits, NEEDS_YOU unchanged.
  CC0 proxy retested: polyhaven.com now connection-refused (was 403) - still
  fully blocked either way. Nothing newly unblocked.
- Run 38: CI green on 83a5c42 (run 1504), 0 new commits, NEEDS_YOU unchanged.
- Run 37: CI green on 19beffc (run 1503), 0 new commits, missions 399/0/3.
- Run 36: CI green on 824c41a (run 1502), 0 new commits, missions 399/0/3.
- Run 35: CI green on 0b0bcd7 (run 1501), 0 new commits, NEEDS_YOU unchanged.
- Run 34: CI green on 8cb8381 (run 1500), 0 new commits, NEEDS_YOU unchanged.
- Run 33: CI green on ec5cfdd (run 1499), 0 new commits. 32 runs flat that day.
- Runs 20-32: all CI green, flat no-op (list settled, BACKLOG blocked same).
## Current state
- Feature-complete against GAME_COMPLETE.md. Nothing newly unblocked this run.
- The scheduled prompt's LOOKS LIST (her 24 Nov playtest, items 1-7) is already
  done/settled/parked, confirmed repeatedly runs 3-39: 1 (wall variety), 3
  (haystacks matte), 4/5 (pots+street furniture), 6 (cycle feel) all done; 2
  (chauraha blockers) moot since the 25 Nov map; 7 (load speed/double-ship)
  settled. Re-deriving it again would be a repeat audit (A6/project rule) -
  skip unless NEEDS_YOU gets a new answer that reopens one.
- Every [ACTIVE] BACKLOG item blocked, unchanged since run 3: lane continuity/live
  NPC-wall trace needs real browser (container limit, A7); CC0 sourcing blocked by
  proxy (403, now connection-refused - same effect); M7 flavour NPC needs draw-call
  headroom (needs real browser); landLayout dedup needs shopsPlace.js (shops
  worker's file) or her OK; material library freeze is GATED-HER; no newly-
  reworked place for texture-pipeline rule to apply to.
- missions-check's 3 WARN are pre-existing/known, not new: 2 milk-job stops on
  back-lane roads (position/layout, paused per 5a-MAP) + 1 temple_bell ambient
  warn (by design, faith building gets no task). Not actionable without her/map.
- NEEDS_YOU.md has ~30 open items, all needing her eye/decision/laptop-play; none
  answered since 25 Nov. This is the real bottleneck, not available work.
## Next 5 items
1. Watch NEEDS_YOU for her answers (chauraha blockers, anganwadi wall, free-props,
   material board, variety sheet, and the ~25 other open items).
2. If a place gets reworked: apply texture-pipeline verify + architecture rule.
3. Lane continuity/live NPC-path trace - try once if a real browser becomes
   available; don't loop on it meanwhile.
4. If CC0 proxy ever returns non-error: resume prop sourcing (matka/charpai/cylinder).
5. loadLandMap() dup-download fix - needs shops worker or her OK (out of scope).
## Known about this container
- node_modules missing fresh - `npm ci` first when a build is needed. Fresh checkout's
  local `main` can look diverged vs cached `origin/main` - stale remote-tracking ref,
  not real divergence: `git fetch origin --prune` then `git checkout -B main
  origin/main`. No `gh` CLI - use mcp__github__actions_list/get.
- `npm run build`'s browser steps are flaky/crash here (world-validator.js,
  regression-check.js, screenshot.js) - container limit, not a real bug signal
  unless the diff plausibly touches what they check.
- reference-from-unity/ not present; use docs/layout/approved-map-2026-11-25.json.
- CC0 proxy (polyhaven/ambientcg) still blocked as of 29 Nov (connection refused).
- public/assets is 187MB (characters, another worker's scope) vs the 56MB
  code-asset cap; size-budget check (8b) needs a real browser, can't gate here.
