# State - rewritten every run, max 40 lines
Last updated: 28 Nov (scheduled run 29). No code change (A5 exception: one log line).
LAST_FULL_PASS=3362c4f (Tier 2 browser step crashed, container limit, not a new pass).
## This run
- Run 29: CI green on d2406d1 (run 1495). Places match map 46/0, missions 399/0/3. Nothing new unblocked.
- Run 28 (28 Nov): CI green on 50299c1 (run 1494). No new commits from other
  workers since run 27. NEEDS_YOU.md still unanswered since 25 Nov. Did not
  re-derive LOOKS LIST/BACKLOG (27+ flat runs today, A6/no-repeat-audit rule).
- Run 27: CI green on f83c22f (run 1493). List items unchanged.
- Run 26: CI green on b2aee62 (run 1492). landLayout.js loadLandMap() item
  re-checked fresh: still blocked - own comment documents a real regression
  risk (mapData.json switch sank 3 house-batch meshes before), only real
  consumer shopsPlace.js is the shops worker's file (out of scope).
- Run 25: temple+sabzi AS_DRAWN, load before Play 4.23 MB, missions 399/0/3.
- Runs 20-24: all CI green, flat no-op (list settled, BACKLOG blocked same).
- NEEDS_YOU.md: still all open, oldest since 25 Nov, nothing answered this run.
## Current state
- Feature-complete against GAME_COMPLETE.md. Nothing newly unblocked this run.
- Every [ACTIVE] BACKLOG item blocked, unchanged since run 3: lane continuity/live
  NPC-wall trace needs real browser (container limit, A7); CC0 sourcing blocked by
  proxy 403; M7 flavour NPC needs draw-call headroom (needs real browser); landLayout
  dedup needs shopsPlace.js (shops worker's file) or her OK; material library freeze
  is GATED-HER; no newly-reworked place for texture-pipeline rule to apply to.
## Next 5 items
1. Watch NEEDS_YOU for her answers (chauraha blockers, anganwadi wall, free-props,
   material board).
2. If a place gets reworked: apply texture-pipeline verify + architecture rule.
3. Lane continuity/live NPC-path trace - try once if a real browser becomes
   available; don't loop on it meanwhile.
4. If CC0 proxy ever returns non-403: resume prop sourcing (matka/charpai/cylinder).
5. loadLandMap() dup-download fix - needs shops worker or her OK (out of scope).
## Known about this container
- node_modules missing fresh - `npm ci` first when a build is needed. Fresh checkout's
  local `main` can look diverged vs cached `origin/main` - stale remote-tracking ref,
  not real divergence: `git fetch origin --prune` then `git checkout -B main
  origin/main` (confirmed safe again this run). No `gh` CLI - use
  mcp__github__actions_list/get.
- `tools/load-time-test.mjs MARKS=1` + a one-off Playwright screenshot work here
  (full chrome, SwiftShader). `npm run build`'s browser steps are flakier.
- reference-from-unity/ not present; use docs/layout/approved-map-2026-11-25.json.
- CC0 proxy (polyhaven/ambientcg) still 403 as of 28 Nov (tested run 2, not
  retested since per "don't retest same day").
