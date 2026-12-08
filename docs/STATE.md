# State - rewritten every run, max 40 lines
Last updated: 8 Dec, run 460. HEAD 87f5919 at start (detached, stale-main quirk,
== origin/main, no local commits - fixed with checkout -B main origin/main).
## This run's real work (code, not just verify)
- No code change. Full BUG_BASH.md re-read (67 rows) to find unblocked work: every
  row is FIXED-UNSEEN (code done, her look pending), PARKED, or her-call, except 3
  genuinely open (#9 signboards, #10 bicycle freeze, #39 Hindi line - all already
  investigated as far as possible without her or a real browser, see handoff).
- Re-confirmed LOOKS LIST item 8's "school bell float" and "canal distance" were
  already settled/parked 26-27 Nov (docs/archive/handoff-history.md) - not a live
  gap, don't re-open without new evidence.
- Verified clean on current HEAD: build:unchecked exit 0 (195.82 MB/90 MB, same
  pre-existing advisories), missions-check 401/0/1, check-dup-models,
  check-material-clone, place-visibility-check all PASS. licence:check still FAILS
  (signage-atlas/* + vehicles_baked/* unknown source) - pre-existing, unrelated.
## Current state
- LOOKS LIST 1-8 all settled or correctly parked (her-call/browser-gated/MAP-gated).
- docs/FINISH_LINE.md unchecked boxes are real-browser/GPU-gated (known limit).
- BACKLOG [ACTIVE] items are gated: real-browser/GPU, CC0-site 403, her taste
  call, [PAUSED-MAP], or shops-worker scope - nothing lifted this run.
- NEEDS_YOU.md (172 lines) has many open her-calls awaiting her look only.
- BUG_BASH.md: rows 9/10/39 are the only non-her-gated OPEN items, and all 3 need
  either her answer or a real browser/dist build this container can't run (A7).
## Next items
1. No unblocked BUG_BASH row and no unblocked BACKLOG item found this run. Next
   run: re-check both lists fresh in case another worker/her message unblocked
   something, rather than assuming this run's "nothing open" still holds.
2. If a real browser becomes reliable here (dist/ build finishes, no crash), rows
   9/10 are the ones to push on first.
3. Confirm HEAD/build/missions each run when code changed since last verify;
   don't invent audits; her-gated items wait for her.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci, needed
  this run). Full-build browser steps miss the time budget on software-GL CPU
  - container limit, not the diff. gh is Bash-denied by auto-mode (static).
- HEAD can arrive detached with a stale local main - fix with git checkout -B
  main origin/main after confirming no local commits/changes (needed this run,
  confirmed harmless: HEAD == origin/main exactly, no divergence).
- tools/check-dup-models and tools/place-visibility-check are .js, not .mjs -
  running them as .mjs gives a misleading MODULE_NOT_FOUND (run 460).
