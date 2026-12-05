# State - rewritten every run, max 40 lines
Last updated: 5 Dec, run 309: no-op. gh still denied, missions 399/0/3 re-run live (0
fail), list items temple/sabzi/load done run 302; rest needs real browser. Deadline 25
Nov passed. Stopped re-testing gh/CC0-sites/real-browser every single run (confirmed
blocked repeatedly this week already) per project rule against repeat audits - now
only missions-check (cheap, catches regressions) + doc re-scans run when nothing else
is unblocked; gh/CC0/browser get re-tested only every few runs or when something
plausibly changed.
LAST_FULL_PASS=3362c4f (outside shallow history; Tier 2 browser checks die
after Play on this container's SwiftShader software GL).
## Current state
- LOOKS LIST (1-8, the stored-prompt list) settled/parked, already reported
  to her (run ~140, "Looks fixes ready") - don't re-report. 1 walls=materials.js
  mix; 2 chauraha overlap=none found, her call; 3 haystacks roughness=1; 4/5
  plants+furniture=villageProps.js; 6 cycle speed=her verdict, don't revert;
  7 double-fetch fixed, rest [PAUSED-MAP]; 8 missions 399/0/3.
- BACKLOG.md [ACTIVE] items all still need real-browser work (Tier-2 post-
  Play), CC0 network, her taste call, or shops-worker/her cross-scope OK.
  landLayout.js: data-reconcile half already done (24 Nov, re-confirmed run
  235); only the shopsPlace.js consumer swap is parked. GAME_COMPLETE.md says
  game is done - everything open is optional polish.
- Lots of real work landed between run 246 and 300 outside this doc's view
  (bus/train, electric poles, plants, hero shops, loaded carts, signage,
  shadow culling, posters v2 now LIVE per her order 4 Dec). public/assets
  187MB+ vs 56MB cap - characters (134MB) parked. handoff.md holds 4/5 Dec
  entries; rest in docs/archive/handoff-history.md, nothing lost.
## Next items
1. Watch for her reply (phone notification already sent run 140 + 220, not
   repeated since - her note: silence = keep schedule as is, don't re-push).
2. If a real code task ever unblocks (her reply, a Settings>Capabilities
   change, or a cross-scope OK), do that before the no-op log line.
3. BACKLOG.md next for an A3/A4 trim if it ever exceeds 80 lines (currently 75).
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci; HEAD
  detached + stale local main -> fetch+checkout -B) - routine, don't log as
  a finding. Headless browser loads fine, 0 errors; post-Play/long-ride
  steps die on software-GL CPU. `gh` denied by Bash permission layer since
  ~185 - CI can't be confirmed.
- Meta-escalation in NEEDS_YOU.md (~run 109, phone-pushed 140+220): same 3
  blockers, 190+ consecutive no-ops (run 301+) - already open, no dup needed.
