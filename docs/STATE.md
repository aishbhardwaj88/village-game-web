# State - rewritten every run, max 40 lines
Last updated: 6 Dec, run 367. REAL CODE CHANGE (ending the no-op streak at ~66):
built the tractor/bicycle travel-switch icon from her 6 Dec order (NEEDS_YOU.md
"queued after the second-loading fix" - that fix's own real-browser verification
stays blocked by the container limit below, so moved to this instead, per A6/
never-idle). New src/travelZone.js (tractorZoneAt via laneGraph's rigLaneOk,
node-verified against the known 52/82 rig-ok-lane count) + main.js: tractor icon
shows off-tractor on a rig-ok lane (teleport+mount the world tractor, trolley
left behind detached); bicycle icon shows while on the tractor off that zone
(dismount+force onCycle). build:unchecked clean; licence/dup/material-clone/
visibility checks pre-existing-only. Full `npm run build` still can't reach
vite/world-validator - licence-audit (step 1) fails first on long-standing
unsourced files, unrelated to this diff. Real-browser feel/usability still owed.
LAST_FULL_PASS=3362c4f still (Tier 2 browser checks die here - unchanged).
## Current state
- NEW, UNVERIFIED IN BROWSER: tractor/bicycle travel-switch icons (run 367, see
  handoff.md). Review link below - her verdict is the only thing left open on it.
- Second-loading-screen fix (f88b231) still real but unverified in a real browser
  (confirmed crashing 2/2 runs 365-366) - needs a real-GPU session, not this one.
- ACTIVE: Q2 (load lane's job, flagged broken) and Q3-Q5 (shops-worker scope) are
  the only OVERNIGHT_QUEUE items not confirmed code-complete here. Q1 needs her
  exact repro of "stuck, nothing near" before digging further.
- LOOKS LIST (1-8, the scheduled task's stale 24 Nov prompt) settled/reported (run
  ~140, re-confirmed dozens of times) - don't re-pick, don't re-audit.
- BACKLOG.md [ACTIVE] items all still need real-browser work, CC0 network
  (blocked), her taste call, or shops-worker cross-scope. GAME_COMPLETE.md says
  game is done. landLayout.js loadLandMap() stays [PAUSED-MAP] - don't re-open.
- public/assets ~195MB vs 90MB cap (characters largest share, parked) - known/
  pre-existing, not new.
- "load lane"/"missions lane" are different sessions with NO repo/gh access - Q2/
  missions work is unowned until she fixes those tasks. No commits from either
  lane since run 332.
## Next items
1. Give her the travel-switch review link (NEEDS_YOU.md); if she wants changes,
   that's the live item to rework - don't re-build it blind a second time (5a1).
2. Second-loading-screen verification: this container crashes 2/2 on the post-
   Continue render step - don't retry again here, same known limit as A7. Only a
   real-GPU session can close this out.
3. If she gives Q1's exact repro, chase that case next.
4. If "load lane"/"missions lane" start committing again, read their recent work
   before touching Q2/missions so nothing duplicates.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci; HEAD detached +
  stale local main -> fetch+checkout -B) - routine, don't log as a finding. Headless
  browser loads fine, 0 errors; post-Play/long-ride steps die on software-GL CPU.
  `gh` denied by Bash permission layer since ~185 - CI can't be confirmed.
  `npm run build` (full, Tier 2) now also fails at step 1 (licence-audit) before
  reaching vite/world-validator - pre-existing unsourced-file gap, not a new find.
- Meta-escalation in NEEDS_YOU.md (since 1 Dec, phone-pushed 140+220): same 3
  blockers, no-ops since run 301 up to 362 - not re-pushing without new info.
