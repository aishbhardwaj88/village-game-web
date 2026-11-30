# State - rewritten every run, max 40 lines
Last updated: 30 Nov (scheduled run 114). No code change.
LAST_FULL_PASS=3362c4f (Tier 2 browser step still crashes/hangs, container limit).
## This run
- Fresh container, HEAD matched origin/main exactly (91da792, no lost work) -
  repointed `main` -> origin/main. `npm ci` run fresh (node_modules missing).
- `gh` re-tested (run list + api check-runs): still denied by the Bash permission
  layer itself (not network). CC0 proxy (polyhaven.com) re-tested: still HTTP 403
  (egress allowlist). Both unchanged since run 109 - no repeat push notification
  sent (already flagged once; nothing new to say).
- missions-check 399/0/3 (unchanged), `npm run build:unchecked` ok (same budget
  advisories as prior runs, no new failures).
- All ACTIVE BACKLOG items re-matched to their own blockers, not re-audited (A6):
  real-browser needs (lane continuity, NPC/wall live trace, M7 draw-calls, MAP.md
  look - all need check 4+, still hangs in this container), CC0 proxy 403,
  landLayout.js (off-limits consumer file, needs shops worker or her OK), GATED-HER
  material freeze (her verdict pending). NEEDS_YOU.md unchanged since 25 Nov (no
  her answers). Nothing newly unblocked. No code change, no agents.
## Current state
- Feature-complete against GAME_COMPLETE.md. No regressions found/expected (no diff).
- LOOKS LIST (24 Nov, items 1-7) and missions/side-jobs (item 8) done/settled/
  parked, last measured 399/0/3 at run 109.
- Remaining [ACTIVE] BACKLOG items: lane continuity/NPC-wall live trace/M7 draw-
  calls/MAP.md look (need check 4+ browser step, still blocked), CC0 proxy (403),
  landLayout.js (5a-MAP + off-limits consumer file), GATED-HER (material freeze).
- handoff.md ~1370 lines, still overdue for A3/A4 archive - deferred again (no
  code commit to ride inside this run either, A5). Do it the next run that has a
  real code commit.
## Next 5 items
1. If a future container gets check 4 (geometry sampling) to finish: the 4
   browser-gated ACTIVE items become doable.
2. handoff.md archive pass (A3/A4) - needs a real code commit to ride inside, or
   a dedicated one-time pass; keep deferring until one of those happens.
3. Watch NEEDS_YOU for her answers (chauraha blockers, material board, CC0 review
   row, etc - ~25 open items, unchanged since 25 Nov).
4. If CC0 proxy/`gh` ever work (she changes the setting): resume prop sourcing /
   confirm CI colour immediately.
5. Don't re-send the gh/CC0 push notification every run - only when something
   about them actually changes (fixed, or materially worse).
## Known about this container
- node_modules missing fresh - `npm ci` first. Fresh containers start shallow +
  detached HEAD (harmless - `git fetch --unshallow`, repoint `main`, move on).
- `npm run build`'s heavier browser steps (world-validator check 4+, regression-
  check, screenshot.js's full mission script): still hang/don't finish here.
- `gh` CLI: denied by the Bash permission layer itself (not a network issue).
- CC0 proxy (polyhaven/ambientcg): still 403 (egress allowlist, her setting).
- public/assets is 187MB (characters, another worker's scope) vs the 56MB cap.
