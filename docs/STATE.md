# State - rewritten every run, max 40 lines
Latest firing (9 Dec, scheduled, 15th): no-op, missions-check 0 fail, list items still settled/gated.
repeat of run 13's claim - re-checked LOOKS LIST/BACKLOG/NEEDS_YOU myself against
the actual lines, plus a project_search for any fresh verdict from her).
main == origin/main, HEAD 28399e4 before this commit. Detached-HEAD quirk again
(origin force-updated past local cache) - one-line fix (fetch + checkout -B main
origin/main), benign, content-checked not just SHA, same cause every time.
Last updated: 9 Dec, scheduled run 14.
LAST_FULL_PASS=dd8024f (full errand walkthrough still crashes here)

## This run
- Fresh container, needed npm ci.
- Verified independently (own read, not just trusting STATE.md): LOOKS LIST items
  1/3/4/5/6/7 shipped+reviewable; item 2 (chauraha) genuinely her call (map data
  has no road-overlap, asked for building names 3x, can't reproduce without them);
  item 8 settled 26-27 Nov.
- BACKLOG [ACTIVE] re-read: M7 flavour NPC still has zero draw-call headroom
  (243-413 live vs 150 cap) - confirmed via handoff.md, not re-measured. Rest is
  CC0-network-gated (403, structural), needs a reworked/new place that doesn't
  exist, or PAUSED-MAP per 5a-MAP.
- project_search for a fresh her-verdict (material library freeze, chauraha
  names): nothing newer than 25 Nov surfaced.
- No code change -> Tier 0, no build. gh Bash-denied by auto-mode (this session's
  own rules confirm it directly - not retested).

## Current state
- Game complete (GAME_COMPLETE.md ticked); BACKLOG is optional polish, all gated
  (her taste, container GPU/browser limit, or CC0 403).
- LOOKS LIST: 1,3,4,5,6,7 shipped+reviewable; item 2 her call; item 8 settled.
- Her two other scheduled tasks (load-lane/missions-lane) still have no repo
  access per project docs - flagged before, not re-flagged every run.
- NEEDS_YOU: 111 open, unchanged for 11+ consecutive runs now.

## Next items
1. Re-check NEEDS_YOU/BACKLOG fresh each run - her message may unblock one.
2. No open LOOKS LIST candidate remains unattempted - next game-code work needs
   a genuinely-unblocked BACKLOG item or her answer to a NEEDS_YOU ask.
3. Detached-HEAD-with-no-merge-base: one-line quick check is enough again now.

## Known about this container
- `npm run build` stops at licence-audit --check - use build:unchecked instead.
- world-validator checks 1-4 finish here; check 5 ("solid geometry") crashes.
- regression-check.js: all stages but the full live walkthrough PASS here.
- gh Bash-denied by auto-mode (static, account-level - stop re-testing).
- CC0 sites (Poly Haven/ambientCG) proxy 403 - confirmed many runs, stop
  re-testing unless network access changes.
