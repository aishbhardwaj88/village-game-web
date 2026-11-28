# State - rewritten every run, max 40 lines
Last updated: 28 Nov (scheduled run 32). No code change (A5 exception: one log line).
LAST_FULL_PASS=3362c4f (Tier 2 browser step crashed, container limit, not a new pass).
## This run
- Run 32: CI green on 20f10a7 (run 1498), 0 new commits, NEEDS_YOU unchanged, temple/sabzi/load items already settled run 25. Nothing newly unblocked.
- Run 31: fetched origin/main, 0 new commits from other workers since run 30 (still
  1b7158f). CI confirmed green (run 1497, success) via Actions API. NEEDS_YOU.md
  unanswered since 25 Nov, same open list. Per A6/project rule (no repeat audits,
  measure first then propose), did not re-run the CC0-proxy retest or re-derive
  LOOKS LIST/BACKLOG again this run - both just re-confirmed last run with no input
  since. Nothing new unblocked.
- Run 30: CI green on 2082135 (run 1496). CC0 proxy retested: still 403.
  public/assets now 187MB (was 106MB last logged) - growth is characters
  (another worker's scope), not this loop's doing; size-budget check (8b,
  <=56MB) is Tier-2/browser-only, can't run here. Nothing new unblocked.
- Run 29: CI green on d2406d1 (run 1495). Places match map 46/0, missions 399/0/3.
- Runs 20-28: all CI green, flat no-op (list settled, BACKLOG blocked same).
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
- CC0 proxy (polyhaven/ambientcg) still 403 as of 28 Nov (retested run 30).
- public/assets is 187MB (characters, another worker's scope) vs the 56MB
  code-asset cap; size-budget check (8b) needs a real browser, can't gate here.
