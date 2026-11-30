# State - rewritten every run, max 40 lines
Last updated: 30 Nov (scheduled run 109). No code change.
LAST_FULL_PASS=3362c4f (Tier 2 browser step still crashes/hangs, container limit).
## This run
- Fresh container, HEAD detached matching origin/main exactly (no lost work) -
  repointed `main` -> origin/main via unshallow fetch. `npm ci` run fresh.
- missions-check.mjs: 399 PASS / 0 FAIL / 3 WARN (1 faith-bell exemption by design,
  2 milk-stop back-lane positions, both [PAUSED-MAP], known since before run 100).
- All ACTIVE BACKLOG items re-matched to their own blockers, not re-audited (A6):
  real-browser needs (lane continuity, NPC/wall live trace, M7 draw-calls, MAP.md
  look - all need check 4+, still hangs), CC0 proxy 403 (re-tested once, confirmed
  since run 83), `gh` denied by Bash permission layer (re-tried once, confirmed),
  landLayout.js (off-limits consumer, needs shops worker or her OK), GATED-HER
  material freeze (her verdict). Nothing newly unblocked. No code change, no agents.
- Flagged to her (push notification this run, not just NEEDS_YOU, since the loop
  has now logged ~14 straight no-change runs): CC0 proxy 403 and `gh` denied are
  both settings she can change (network allowlist under Capabilities; this
  scheduled task's approval/permission mode) and would unblock real backlog work
  the moment either is fixed. NEEDS_YOU.md has ~25 open items awaiting her look.
## Current state
- Feature-complete against GAME_COMPLETE.md. No regressions found this run.
- LOOKS LIST (24 Nov, items 1-7) and missions/side-jobs (item 8) done/settled/
  parked, confirmed many runs running including this one (399/0/3 unchanged).
- Remaining [ACTIVE] BACKLOG items: lane continuity/NPC-wall live trace/M7 draw-
  calls/MAP.md look (need check 4+ browser step, still blocked), CC0 proxy (403),
  landLayout.js (5a-MAP + off-limits consumer file), GATED-HER (material freeze).
## Next 5 items
1. If a future container gets check 4 (geometry sampling) to finish: the 4
   browser-gated ACTIVE items become doable.
2. handoff.md: still overdue for a real archive pass (needs a careful one-time
   read start-to-end, not a blind line-range split - deferred again, no run yet
   with spare budget for it).
3. Watch NEEDS_YOU for her answers (chauraha blockers, material board, CC0 review
   row, etc - ~25 open items).
4. If CC0 proxy/`gh` ever work (she changes the setting): resume prop sourcing /
   confirm CI colour immediately.
5. If she answers nothing and the loop keeps producing no-change runs, consider
   recommending a lower hourly frequency to save tokens (her own stated goal).
## Known about this container
- node_modules missing fresh - `npm ci` first. Fresh containers start shallow +
  detached HEAD (harmless - `git fetch --unshallow`, repoint `main`, move on).
- `npm run build`'s heavier browser steps (world-validator check 4+, regression-
  check, screenshot.js's full mission script): still hang/don't finish here.
- `gh` CLI: denied by the Bash permission layer itself (not a network issue).
- CC0 proxy (polyhaven/ambientcg): still 403 (egress allowlist, her setting).
- public/assets is 187MB (characters, another worker's scope) vs the 56MB cap.
