# State - rewritten every run, max 40 lines
Last updated: 5 Dec, run 331. New: docs/OVERNIGHT_QUEUE.md landed between run 330
and this one (different session) - her fresh 5 Dec playtest list, P0/P1, she tests
today. This now outranks LOOKS LIST/BACKLOG until done or parked. Picked up Q1
(P0, hero/cycle stuck): partial fix, playerVehicleGuard.js keepOut() (detail in
handoff.md run 331), node-verified only, box left unticked ("stuck on empty road"
variant still unexplained). Tier 1 green; licence-audit pre-existing fail, not mine.
Items temple/sabzi/load done run 302; rest needs real browser. Deadline 25 Nov passed.
LAST_FULL_PASS=3362c4f (outside shallow history; Tier 2 browser checks die
after Play on this container's SwiftShader software GL).
## Current state
- ACTIVE: OVERNIGHT_QUEUE.md Q2-Q12 still open after Q1's partial fix: Q2 load/
  measure (Lane H, may overlap the separate "load lane" session), Q3-Q5 (Lane F1,
  Q3/Q4 likely shop-signboard scope - check before touching), Q6 shadows (Lane E),
  Q7/Q8 villagers (Lane B), Q9 clothing variety (Lane C), Q10 dog (Lane D), Q11
  cattle models + Q12 plant-to-wall distance (Lane G).
- LOOKS LIST (1-8) settled/parked, already reported (run ~140) - don't re-report,
  don't re-pick until OVERNIGHT_QUEUE.md is done/parked.
- BACKLOG.md [ACTIVE] items all still need real-browser work, CC0 network, her
  taste call, or shops-worker cross-scope OK. GAME_COMPLETE.md says game is done.
- public/assets 187MB+ vs 56MB cap - characters (134MB) parked, raised cap in
  CLAUDE.md covers it. handoff.md holds 4/5 Dec; rest in docs/archive/.
- Separate parallel sessions running too: "load lane" (blocked) and "missions
  lane" (no-repo-access) - don't duplicate their work.
## Next items
1. Continue OVERNIGHT_QUEUE.md: Q5 (wire height) or Q11/Q12 (cattle/plants) look
   like the next lowest-risk picks (likely Tier 1/data); Q6/Q7/Q8 touch movement
   or materials (Tier 2, one per commit).
2. If she reports Q1 still happens, get her exact repro (location, vehicle, what
   was/wasn't nearby) before digging further.
3. Old 3 blockers (gh, CC0 network, real browser) still stand; OVERNIGHT_QUEUE.md
   is the priority over re-confirming them.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci; HEAD detached
  + stale local main -> fetch+checkout -B, confirm with a real fetch first, it can
  be a stale-ref false alarm) - routine, don't log as a finding. Headless browser
  loads fine, 0 errors; post-Play/long-ride steps die on software-GL CPU. `gh`
  denied by Bash permission layer since ~185 - CI can't be confirmed.
- Meta-escalation in NEEDS_YOU.md (~run 109, phone-pushed 140+220): same 3
  blockers, 191+ consecutive no-ops (run 301+) - already open, no dup needed.
