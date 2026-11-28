# State - rewritten every run, max 40 lines
Last updated: 28 Nov (scheduled run 27). No code change (A5 exception: one log line).
LAST_FULL_PASS=3362c4f (Tier 2 browser step crashed, container limit, not a new pass).
## This run
- Run 27 (28 Nov): CI green on f83c22f (run 1493). No code change; list items unchanged (temple/sabzi AS_DRAWN, load 4.23 MB, rest blocked per run 26).
- Run 26 (28 Nov): CI green on b2aee62 (run 1492). missions-check unchanged
  (399/0/3). Re-checked landLayout.js's loadLandMap() item fresh: still blocked
  - its own comment documents a real regression risk (switching to mapData.json
  sank 3 house-batch meshes), and the only consumer worth switching,
  shopsPlace.js, is the shops worker's file (out of scope). Not reattempted. Did
  not re-derive LOOKS LIST/BACKLOG (25+ flat runs today, A6/no-repeat-audit rule).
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
