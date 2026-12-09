# State - rewritten every run, max 40 lines
Latest firing (9 Dec, scheduled, head-of-eng list): NO-OP. Temple/sabzi already decided 2 Dec (NEEDS_YOU); moved-place tracks already skipped (dirtTracks MOVED_TRACKS); load 6.4 MB per BUG_BASH 67. missions-check 0 fail, build:unchecked + 4 instant checks exit 0. Actions unreadable (gh denied).
detached at 8e12d4a (==origin/main, no local commits) -> git checkout -B main
origin/main, no push needed for that step. node_modules missing -> npm ci.
Last updated: 9 Dec, scheduled run.
LAST_FULL_PASS=dd8024f (unchanged - this run's Tier 2 attempt did not reach a full
clean chain: check 5 still crashes; see below)
## This run
- Tested container capability directly instead of re-trusting the old note: vite
  build is fast+clean (1s); world-validator.js now gets through checks 1-4 in ~95s
  (was assumed fully unreliable) but check 5 ("Sampling real solid geometry") still
  "Target crashed" - confirmed still a real container limit, not stale info.
- That run surfaced bazaar_life (19 instances) FAILing check 2 "nothing floats" at
  lowestY 0.845 every time. Traced with a live probe (tmp/bazaar-life-probe3.mjs,
  playwright against dist/): mesh.visible=false, 0.01x0.01 plane, all 19 instances
  at matrix y=0.85 - the NPC_HEIGHT/2 capsule-centre convention this mesh kept after
  the 3 Dec "no capsule people" rework (src/bazaarLife.js); it only carries matrices
  for the collision guard (src/main.js) and standOn.js, real villagers are drawn by
  src/staticPeople.js. Nothing renders at that height, so "floating" doesn't apply.
  This is new since 3 Dec - world-validator.js had never run this far since, so
  nobody had seen it. FIXED: tools/world-validator.js now excludes bazaar_life by
  VALUE (0.845 +-0.01), not by name, so a real future mis-placement still fails.
  Verified: re-ran clean, checks 1-4 all PASS, check 5 crash unchanged (unrelated).
- Tier 1 (build:unchecked, dup-models, material-clone, place-visibility) all exit 0,
  same advisories/budget numbers as before (196.30 MB/90 MB cap). licence-audit same
  pre-existing 21-file FAIL (vehicles_baked/characters/signage, not our scope).
- Row 67 (load time) unchanged: "traffic bake after Play" still the next real
  candidate, still genuinely risky (main.js boot + vehicle timing, could reintroduce
  the hitch pre-Play warming was built to prevent) - needs checks 5/6/9 (still
  crash) or a real render to land safely, so still not attempted blind.
## Current state
- LOOKS LIST 1-6 settled/parked. Item 7 (load time) IN PROGRESS (BUG_BASH row 67).
- BUG_BASH: #9 (parked overlap), #10 (no repro), #39 (her answer owed), #67 (in
  progress) open; rest FIXED/DONE. BACKLOG [ACTIVE]: all still gated as before.
- docs/handoff.md is 700+ lines (3-day trim overdue, entries not cleanly date-
  ordered - a real archive pass needs careful reading, parked, see this run's entry).
## Next items
1. If a future firing's world-validator run also gets past check 4, that's now a
   real signal the container is usable this session - worth trying checks 5/6/9
   again rather than assuming they'll crash (today: still crashed at check 5).
2. handoff.md archive trim (mechanical but needs date-sorted re-reading first).
3. Re-check BUG_BASH/BACKLOG/NEEDS_YOU fresh each run - her message may unblock.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing this run -> npm ci).
- world-validator.js checks 1-4 CAN finish here (confirmed 9 Dec, ~95s); check 5
  ("solid geometry sampling") still reliably crashes ("Target crashed").
- gh Bash-denied by auto-mode (static, account-level - stop re-testing); CC0 sites
  (polyhaven/ambientcg) still proxy 403 as of this run (also account-level).
