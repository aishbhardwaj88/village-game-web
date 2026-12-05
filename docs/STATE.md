# State - rewritten every run, max 40 lines
Last updated: 5 Dec, run 305: docs-only (A3/A4 handoff.md archive-move, overdue since
run 301 - done this run, see handoff.md). Same 3 blockers re-tested live and unchanged:
gh denied, polyhaven/ambientcg 403, no real browser here. missions 399/0/3 (run 304).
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
  shadow culling, posters v2 built-not-pushed - see handoff.md); none of it
  changes the 3 blockers above. Perf-ride JSON stale 21 Nov (software GL
  can't re-measure); tmp/check404b.mjs covers error/404 instead. public/
  assets 187MB+ vs 56MB cap - characters (134MB) parked. handoff.md trimmed
  run 305 to 3/4/5 Dec only (529 lines); rest moved to docs/archive/
  handoff-history.md, nothing lost.
## Next items
1. Watch for her reply (phone notification already sent run 140 + 220, not
   repeated since - nothing has changed). gh/CC0 cheap to re-test each run;
   real-browser check only if something plausibly changed, per Project
   instruction against repeating full audits.
2. If a real code task ever unblocks (her reply, a Settings>Capabilities
   change, or a cross-scope OK), do that before the no-op log line.
3. BACKLOG.md itself is next for an A3/A4-style trim if it ever exceeds its
   80-line cap again (currently 75, fine).
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci; HEAD
  detached + stale local main -> fetch+checkout -B) - routine, handle and
  move on, don't log as a finding. Headless browser loads fine, 0 errors;
  post-Play/long-ride steps (perf-ride, validator 5/6/9, screenshot.js) die
  on software-GL CPU - short script covers error/404 instead. `gh` denied by
  the Bash permission layer every run since ~185 - CI can't be confirmed.
- Meta-escalation in NEEDS_YOU.md (~run 109, phone-pushed 140+220): same 3
  blockers every run, 190+ consecutive no-ops (run 301+) - already open, no
  dup needed. Her note there: silence = "keep the schedule as is" - don't
  re-push.
