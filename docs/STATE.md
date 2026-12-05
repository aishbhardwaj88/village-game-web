# State - rewritten every run, max 40 lines
Last updated: 5 Dec, run 302: checks only (temple ok, load 3.74 MB, missions 0 fail). Same 3 blockers.
polyhaven/ambientcg 403, no real browser here). Note: this file hadn't been
getting rewritten for a long stretch of prior firings - restored this run.
LAST_FULL_PASS=3362c4f (outside shallow history; Tier 2 browser checks die
after Play on this container's SwiftShader software GL).
## Current state
- LOOKS LIST (1-8) settled/parked, already reported to her (run ~140, "Looks
  fixes ready") - don't re-report: 1 wall variety=materials.js MIX_GROUPS/
  pickMixVariant; 2 chauraha overlap=none found, needs her building names;
  3 haystacks roughness=1; 4/5 plants+furniture=villageProps.js PLANT_MODELS/
  MODELS; 6 cycle 25/32 km/h is her own post-playtest verdict, do not revert;
  7 double-fetch fixed, map-ship slimmed, rest [PAUSED-MAP]; 8 missions
  399/0/3, 0 console errors/404s proven run 135.
- BACKLOG.md [ACTIVE] items all still need real-browser work (Tier-2 post-
  Play), CC0 network, her taste call, or shops-worker/her cross-scope OK.
  landLayout.js: data-reconcile half already done (24 Nov, re-confirmed run
  235); only the shopsPlace.js consumer swap is parked. GAME_COMPLETE.md says
  game is done - everything open is optional polish.
- Lots of real work landed between run 246 and 300 outside this doc's view
  (bus/train, electric poles, plants, hero shops, loaded carts, signage,
  shadow culling, posters v2 built-not-pushed - see handoff.md) - none of it
  changes the 3 blockers above.
- Perf-ride JSON stale 21 Nov (software GL can't re-measure); tmp/check404b.mjs
  covers error/404 instead. public/assets 187MB+ vs 56MB cap - characters
  (134MB) parked. handoff.md is 1130+ lines, oldest visible entries now >3
  days old - A3/A4 archive-move is due, not done this run (docs-only, do it
  on a run that isn't itself just a no-op log so it doesn't eat the 2-min cap).
## Next items
1. Watch for her reply (phone notification already sent run 140 + 220, not
   repeated since - nothing has changed). gh/CC0 cheap to re-test each run;
   real-browser check only if something plausibly changed, per Project
   instruction against repeating full audits.
2. If a real code task ever unblocks (her reply, a Settings>Capabilities
   change, or a cross-scope OK), do that before the no-op log line.
3. Next run with spare budget: do the A3/A4 handoff.md archive-move.
## Known about this container
- Fresh/not fresh varies by firing (node_modules, shallow history, HEAD
  detach - all handled routinely, this run: node_modules missing (npm ci
  re-run); HEAD detached and local main ref was stale-behind-origin right
  after a fresh fetch (not a real divergence, no work lost - reset clean).
  Headless browser loads fine, 0 errors; post-Play/long-ride steps (perf-
  ride, validator 5/6/9, screenshot.js) die on software-GL CPU - short script
  covers error/404 instead. `gh` denied by the Bash permission layer every
  run since ~185 - CI can't be confirmed here.
- Meta-escalation in NEEDS_YOU.md (~run 109, phone-pushed 140+220): same 3
  blockers every run, 190+ consecutive no-ops now (run 301) - already open,
  no dup needed. Her own note there says "ignore this and I'll keep the
  schedule as is" if she doesn't answer - treat silence as that answer,
  don't re-push.
