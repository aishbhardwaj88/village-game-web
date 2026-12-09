# State - rewritten every run, max 40 lines
Latest firing (9 Dec, scheduled, 11th): no-op on game work; real git-integrity find
and fix. Detached HEAD held 4 unpushed commits (incl. real shop-signboard work by
another session, Opus 5.5) with NO common ancestor with origin/main - worse than the
usual stale-root quirk. Pushed to origin/rescue-unpushed-signboards-9dec for safety,
then confirmed origin/main's mapSignsSwapped.json already has the same 106-entry
swap (independently landed via the shops-helper lane) - nothing lost, rescue branch
is a safe duplicate, left on origin, not deleted. Then main reset to origin/main
per SETUP step 1.
Last updated: 9 Dec, scheduled run 11.
LAST_FULL_PASS=dd8024f (full errand walkthrough still crashes here)

## This run
- Fresh checkout state: HEAD detached, clean tree, but NOT an ancestor/descendant of
  origin/main (no merge-base) - a stronger case than the routine shallow-root quirk
  previous runs logged. Investigated once (not a repeat): rescued via git push to a
  new branch, verified content already duplicated on origin/main, reset to
  origin/main. No data lost. Flagging the pattern, not re-flagging every run.
- LOOKS LIST / BACKLOG / NEEDS_YOU re-read fresh: nothing newly unblocked (same as
  runs 5-10). Item 2 (chauraha) still her call, already investigated 3x plus this
  run's NEEDS_YOU re-scan. Item 8 (missions/bell/canal) already settled (run 460).
- handoff.md 3-day trim: prior run 450 already archived the easy contiguous block
  and explicitly declined the nested 5-Dec stragglers as not worth a deeper parse -
  respecting that call, not reopening it (A6).
- No code change -> Tier 0, no build.

## Current state
- Game complete (GAME_COMPLETE.md ticked); BACKLOG is optional polish, all gated
  (her taste, container GPU/browser limit, or CC0 403).
- LOOKS LIST: 1,3,4,5,6,7 shipped+reviewable; item 2 her call; item 8 settled.
- Her two other scheduled tasks (load-lane/missions-lane) still have no repo access
  per project docs - flagged before, not re-flagged every run.

## Next items
1. Re-check NEEDS_YOU/BACKLOG fresh each run - her message may unblock one.
2. No open LOOKS LIST/row-67 candidate remains unattempted - next game-code work
   needs a genuinely-unblocked BACKLOG item or her answer to a NEEDS_YOU ask.
3. If a detached-HEAD-with-no-merge-base recurs, repeat the rescue-branch+verify
   routine above (one line), don't skip the duplicate-content check blind.

## Known about this container
- `npm run build` stops at licence-audit --check - use build:unchecked + direct
  tool invocation instead.
- world-validator checks 1-4 finish here; check 5 ("solid geometry") crashes.
- regression-check.js: all stages but the full live walkthrough PASS here.
- gh Bash-denied by auto-mode (static, account-level - stop re-testing).
- CC0 sites (Poly Haven/ambientCG) proxy 403 - confirmed many runs, stop re-testing
  unless something about network access changes.
