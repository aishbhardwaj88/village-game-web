# State - rewritten every run, max 40 lines
Last updated: 7 Dec, run 389 (no-op, same as 388/387). HEAD detached on
checkout again (routine quirk) - resynced to origin/main==898fa17 (run 388),
clean tree, no new commits/reply from her. Directly re-checked (not assumed)
the 2 non-gh blockers this run: polyhaven.com and ambientcg.com both still
403 at the agent proxy. `gh auth status`/`gh api` both still Bash-permission-
denied - CI unconfirmable, same as every run since ~109. Runs 368-389 all
no-op (same 3 blockers: gh denied, CC0-network 403, no real-GPU browser in
this container). Last real code change still run 367 (6 Dec): tractor/
bicycle travel-switch icon - src/travelZone.js + main.js icon swap.
build:unchecked clean; licence/dup/material-clone/visibility pre-existing-
only. Full `npm run build` still can't reach vite/world-validator (pre-
existing). LAST_FULL_PASS=3362c4f still.
## Current state
- NEW, UNVERIFIED IN BROWSER: tractor/bicycle travel-switch icons (run 367) -
  her verdict (NEEDS_YOU.md) is the only open item. Second-loading-screen fix
  (f88b231) real but unverified (crashes 2/2 here, runs 365-366) - real-GPU only.
- LOOKS LIST (1-8, scheduled task's stale 24 Nov prompt) settled since run
  ~140, re-confirmed dozens of times - don't re-pick, don't re-audit.
- BACKLOG.md [ACTIVE] items all still need real-browser work, CC0 network,
  her taste call, or shops-worker cross-scope. GAME_COMPLETE.md says game is
  done. landLayout.js loadLandMap() stays [PAUSED-MAP] - don't re-open.
- public/assets ~195MB vs 90MB cap (characters, parked) - pre-existing.
  "load lane"/"missions lane" sessions have NO repo/gh access - unowned,
  flagged to her 5 Dec, still open.
## Next items
1. Travel-switch review link already sent (run 367); if she wants changes,
   rework that live item, don't re-build it blind (5a1).
2. Second-loading-screen: crashes 2/2 on post-Continue render here - don't
   retry again, same known limit as A7. Only a real-GPU session closes it.
3. If she gives Q1's repro, or "load lane"/"missions lane" start committing
   again, read their recent work first.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci; HEAD
  detached + stale local main -> fetch+checkout -B) - routine, not a finding.
  Headless browser loads fine, 0 errors; post-Play/long-ride steps die on
  software-GL CPU. `gh` Bash-permission-denied again run 389 - CI unconfirmable.
  `npm run build` (full) fails at step 1 (licence-audit, pre-existing).
- Run 389 live re-check: polyhaven.com/ambientcg.com both still 403 - no
  change since run 383 (6 runs apart, not every-run re-checking, A6).
- Meta-escalation (NEEDS_YOU, since 1 Dec, pushed runs ~140/220): same 3
  blockers persist (20+ no-op runs today); not re-pushing, she hasn't acted.
