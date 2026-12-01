# State - rewritten every run, max 40 lines
Last updated: 1 Dec (scheduled run 143). No game change, Tier 0 (docs only).
Nothing unblocked - same 3 blockers as every run since ~109 (her taste verdict,
CC0/gh proxy denial, no working real browser here). One-line retest this run:
CC0 (polyhaven/ambientCG) still 403 via proxy, gh still denied by Bash
permission layer - both re-confirmed, not new. Re-verified items 1/4/5 are
really wired in code (not just cited from the log): materials.js MIX_GROUPS,
villageProps.js PLANT_MODELS/MODELS, scenery.js abadiPropSites (2-4 doorstep
props per row). No reply from her yet (NEEDS_YOU.md: still 67 open/7 closed,
unchanged since run 129) - not sending a second push with nothing new.
LAST_FULL_PASS=3362c4f (outside shallow history; Tier 2 browser checks die
after Play - runs 105/121/135).
## Current state
- LOOKS LIST (1-8) settled/parked, nothing new to do: 1 wall variety=
  materials.js MIX_GROUPS/pickMixVariant; 2 chauraha buildings=no overlap in map
  data/screenshot/this run's bbox search, needs her building names; 3 haystacks
  roughness=1 (both systems); 4/5 plants+furniture=villageProps.js
  PLANT_MODELS/MODELS; 6 cycle 25/32 km/h is HER OWN post-playtest verdict
  (tried 20/27 live, called it "far too slow" - main.js comment) - do not
  revert; 7 double-fetch fixed, map-ship slimmed, rest [PAUSED-MAP]; 8 missions
  399/0/3, 0 console errors/404s proven run 135; school_bell/canal already fixed.
- Perf-ride JSON still the stale 21 Nov partial (7.1-7.2s Play-ready, 11.35/13.01 MB,
  both over budget) - re-measure here always dies after Play (software GL too slow,
  page.waitForFunction timeout). Don't retry without real GPU; a short targeted
  script (load+Play+~20s, no full ride) works for error/404 checks instead - reuse
  tmp/check404b.mjs pattern (run 135) if that check is ever owed again.
- [ACTIVE] BACKLOG all gated: lane/NPC-wall look (real browser), landLayout.js
  (shops-worker/her-OK, and its own file header already shows the field-by-field
  reconcile was done 24 Nov - the switch itself is what's parked, [PAUSED-MAP]),
  GATED-HER material freeze, M7 NPC (headroom unmeasurable), CC0 swaps (proxy 403).
- public/assets 187MB vs 56MB cap - all characters (134MB of models/), out of
  scope (parked). handoff.md ~1500 lines, overdue archive. NEEDS_YOU.md ~40+
  items, unchanged since 25-27 Nov.
## Next items
1. Flag check-4's bazaar gap to the shops worker when seen (don't edit it).
2. handoff.md archive pass - do it inside the next real code commit, not alone.
3. Watch for her reply (now also pushed to her phone); re-test gh/CC0/browser
   only on new evidence, not every run.
## Known about this container
- Fresh: no node_modules (npm ci), shallow+detached HEAD (fetch/repoint). Headless
  browser loads the real game fine, 0 errors; post-Play/long-ride steps (perf-ride,
  validator 5/6/9, screenshot.js) die on this software-GL CPU - short load+Play+
  ~20s script works for error/404 checks instead.
- Meta-escalation in NEEDS_YOU.md (~run 109): 30+ empty runs, same 3 blockers
  (her taste, CC0/gh network, browser-check limit) - don't re-file, don't
  re-test every run.
