# State - rewritten every run, max 40 lines
Last updated: 7 Dec, run 388 (no-op, same as 387; missions-check 0 fail, build:unchecked ok, gh denied). Prev run 387 (no-op: HEAD was detached w/ stale remote-tracking
main, forced-update on fetch - re-synced fetch+checkout -B to origin/main==
1c9c1d2 same as run 386, clean tree, no new commits/reply from her; gh denied
again, CI unconfirmable). Prev run 386 (no-op: missions-check 0 fail,
temple/sabzi fronts + load 4.63 MB already settled per BACKLOG; gh denied).
Runs 368-387 all no-op (same 3 blockers). Last real code change run 367 (ended
a ~66-run no-op streak): tractor/bicycle travel-switch icon (her 6 Dec order) -
src/travelZone.js (tractorZoneAt via laneGraph's rigLaneOk, node-verified
against the known 52/82 rig-ok-lane count) + main.js icon swap logic.
build:unchecked clean; licence/dup/material-clone/visibility pre-existing-only.
Full `npm run build` still can't reach vite/world-validator (pre-existing).
Real-browser feel/usability still owed. LAST_FULL_PASS=3362c4f still.
## Current state
- NEW, UNVERIFIED IN BROWSER: tractor/bicycle travel-switch icons (run 367) -
  her verdict (NEEDS_YOU.md) is the only open item. Second-loading-screen fix
  (f88b231) real but unverified (crashes 2/2 here, runs 365-366) - real-GPU only.
- Q2/Q3-Q5 (load/shops-worker scope) are the only OVERNIGHT_QUEUE items not
  confirmed code-complete here. Q1 needs her exact repro first.
- LOOKS LIST (1-8, scheduled task's stale 24 Nov prompt) settled since run
  ~140, re-confirmed dozens of times - don't re-pick, don't re-audit.
- BACKLOG.md [ACTIVE] items all still need real-browser work, CC0 network,
  her taste call, or shops-worker cross-scope. GAME_COMPLETE.md says game is
  done. landLayout.js loadLandMap() stays [PAUSED-MAP] - don't re-open.
- public/assets ~195MB vs 90MB cap (characters, parked) - pre-existing.
  "load lane"/"missions lane" sessions have NO repo/gh access - unowned.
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
  software-GL CPU. `gh` Bash-permission-denied again run 387 - CI unconfirmable.
  `npm run build` (full) fails at step 1 (licence-audit, pre-existing).
- Run 383 fresh network check: polyhaven.com/ambientcg.com both still 403 -
  no change since. Not re-checked run 385 (A6).
- Meta-escalation (NEEDS_YOU, since 1 Dec, pushed runs ~140/220): same 3
  blockers persist (17+ no-op runs today); not re-pushing, she hasn't acted.
