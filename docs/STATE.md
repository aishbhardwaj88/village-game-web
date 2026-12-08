# State - rewritten every run, max 40 lines
Last updated: 8 Dec, run 452 (no-op: HEAD==origin/main 4de1eac; re-verified build+missions
cold instead of trusting prior run's log, both still green; list unchanged, rest gated;
gh denied, CI unconfirmed; no agents).
## Current state
- docs/archive/GAME_COMPLETE.md (moved there some runs back) says core game is done.
  LOOKS LIST 1-8 (the prompt's standing list) settled ~run 140 - this run's firing
  re-describes that same list verbatim, nothing new in it to act on.
- docs/FINISH_LINE.md (art director's doc, authoritative per CLAUDE.md 11) still has
  real unchecked boxes (missions/side-jobs/console-errors/final-art/final-gate). NOT
  broken gameplay - missions-check.mjs (402 tests) passes 401/0/1 every run since 389 -
  unchecked because CLAUDE.md 11 needs a real-browser screenshot proof this container's
  headless GPU can't produce (A7 known limit). Don't tick without that proof.
- BACKLOG [ACTIVE] (full list in docs/BACKLOG.md) all gated: real-browser/GPU
  container limit, CC0-site proxy-403, her taste/look verdict, [PAUSED-MAP], or
  shops-worker scope. Re-read in full runs 437/443/445/446 - none newly unblocked.
  Stop re-reading it cold every run (A6); only re-check an item if something here
  says its gate may have lifted.
- "load lane"/"missions lane" scheduled tasks: their branches (s7-*, wip/kinematic-
  steering) are gone from origin entirely (confirmed run 444) - nothing recoverable,
  flagged to her in NEEDS_YOU.md already.
- NEEDS_YOU.md has several open her-calls (tractor/cycle switch feel, plant colours,
  vendor carts, pot-quota/plant-floor relax asks, 8-Dec her-list verdict, slim-model
  deletes/placement) - all awaiting her look, not re-askable faster by this loop.
- BUG_BASH: 23/25 rows FIXED-UNSEEN or PASS; row 9 (signboard, shops-worker scope)
  and row 10 (bicycle freeze, not reproduced in her exact lane) still open.
- public/assets ~195MB vs 90MB cap - pre-existing, known, not a regression.
## Next items
1. Everything actionable by this loop is done; remaining work needs her verdict or a
   real browser/GPU/CC0-network this container doesn't have.
2. If a future run's container DOES have CC0 network or a working headless GPU,
   that's the moment to revisit the gated BACKLOG items above.
3. Otherwise: just confirm HEAD/CI state each run, log one line, don't re-derive the
   same gated conclusion at length.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci). Full-build
  browser steps/cycle-sweep tools miss the time budget on software-GL CPU - container
  limit, not the diff. gh is Bash-denied by auto-mode (static, not transient).
