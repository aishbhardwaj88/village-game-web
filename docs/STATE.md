# State - rewritten every run, max 40 lines
Last updated: 6 Dec, run 384 (no-op: missions-check 401 pass/0 fail/1 warn; temple/sabzi fronts already decided 2 Dec; load size already her call in NEEDS_YOU; gh Bash-denied, CI unconfirmable). Prior run 383 (no-op: fresh gh/CC0-network re-check this run, both
still blocked, see below; LOOKS LIST stale since ~140, BACKLOG [ACTIVE] all
gated, no new reply from her since run 382). Last real code change run 367
(ended a ~66-run no-op streak): tractor/bicycle travel-switch icon (her 6 Dec
order) - src/travelZone.js (tractorZoneAt via laneGraph's rigLaneOk,
node-verified against the known 52/82 rig-ok-lane count) + main.js icon swap
logic. build:unchecked clean; licence/dup/material-clone/visibility
pre-existing-only. Full `npm run build` still can't reach vite/world-validator
(pre-existing, unrelated). Real-browser feel/usability still owed.
LAST_FULL_PASS=3362c4f still (Tier 2 browser checks die here).
## Current state
- NEW, UNVERIFIED IN BROWSER: tractor/bicycle travel-switch icons (run 367) - her
  verdict (NEEDS_YOU.md) is the only open item. Second-loading-screen fix
  (f88b231) real but unverified (crashes 2/2 here, runs 365-366) - real-GPU only.
- Q2 (load lane's job) and Q3-Q5 (shops-worker scope) are the only OVERNIGHT_QUEUE
  items not confirmed code-complete here. Q1 needs her exact repro first.
- LOOKS LIST (1-8, scheduled task's stale 24 Nov prompt) settled/reported since
  run ~140, re-confirmed dozens of times - don't re-pick, don't re-audit.
- BACKLOG.md [ACTIVE] items all still need real-browser work, CC0 network
  (blocked), her taste call, or shops-worker cross-scope. GAME_COMPLETE.md says
  game is done. landLayout.js loadLandMap() stays [PAUSED-MAP] - don't re-open.
- public/assets ~195MB vs 90MB cap (characters, parked) - known/pre-existing.
  "load lane"/"missions lane" are different sessions with NO repo/gh access -
  unowned until she fixes those. No commits from either since run 332.
## Next items
1. Travel-switch review link already sent (run 367); if she wants changes,
   rework that live item, don't re-build it blind (5a1).
2. Second-loading-screen: crashes 2/2 on post-Continue render here - don't retry
   again, same known limit as A7. Only a real-GPU session closes it.
3. If she gives Q1's exact repro, chase that case next; if "load lane"/
   "missions lane" start committing again, read their recent work first.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci; HEAD detached
  + stale local main -> fetch+checkout -B) - routine, don't log as a finding.
  Headless browser loads fine, 0 errors; post-Play/long-ride steps die on
  software-GL CPU. `gh` Bash-permission-denied again run 383 - CI unconfirmable.
  `npm run build` (full) fails at step 1 (licence-audit, pre-existing unsourced
  files, not new).
- Run 383 fresh network check: polyhaven.com and ambientcg.com both still 403
  (CONNECT tunnel failed) at the agent proxy - no change from run 379/371.
- Meta-escalation in NEEDS_YOU.md (since 1 Dec, phone-pushed 140+220): same 3
  blockers, no-ops since run 301 - not re-pushing without new info (this run's
  fresh check changed nothing).
