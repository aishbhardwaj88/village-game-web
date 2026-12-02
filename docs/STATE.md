# State - rewritten every run, max 40 lines
Last updated: 2 Dec (scheduled run 163). Temple/sabzi fronts decided (see NEEDS_YOU), no old literal coords found for moved places, missions 399/0/3, build+4 checks green. Run 162 note follows: No game change, Tier 0. Same blockers (gh
denied, CC0 sites 403, no working browser). Retested gh/CC0 this run (real gap
since run 158): still denied/403, same as always. HEAD was detached at run start
(matched origin/main exactly); re-checked out main -B origin/main, clean.
LAST_FULL_PASS=3362c4f (outside shallow history; Tier 2 browser checks die
after Play - runs 105/121/135).
## Current state
- LOOKS LIST (1-8) settled/parked, nothing new to do: 1 wall variety=
  materials.js MIX_GROUPS/pickMixVariant; 2 chauraha buildings=no overlap in map
  data/screenshot/bbox search, needs her building names; 3 haystacks
  roughness=1 (both systems); 4/5 plants+furniture=villageProps.js
  PLANT_MODELS/MODELS; 6 cycle 25/32 km/h is HER OWN post-playtest verdict
  (tried 20/27 live, called it "far too slow" - main.js comment) - do not
  revert; 7 double-fetch fixed, map-ship slimmed, rest [PAUSED-MAP]; 8 missions
  399/0/3, 0 console errors/404s proven run 135; school_bell/canal already fixed.
- BACKLOG.md [ACTIVE] list re-scanned (mandatory reading, not a re-audit):
  every item needs one of the 3 blockers - lane continuity/NPC-wall trace/
  draw-call count need a real browser; landLayout.js consumer swap needs the
  shops worker (owns shopsPlace.js) or her cross-scope OK (data-reconcile half
  is already done per the file's own 24 Nov comment); CC0 prop sourcing needs
  network; MAP.md coverage real-look needs a browser. GAME_COMPLETE.md says the
  game is done - everything open here is optional polish.
- Perf-ride JSON still the stale 21 Nov partial (7.1-7.2s Play-ready, 11.35/13.01 MB,
  both over budget) - re-measure here always dies after Play (software GL too slow).
  Don't retry without real GPU; short load+Play+~20s script (tmp/check404b.mjs
  pattern, run 135) works for error/404 checks instead, if that's ever owed again.
- public/assets 187MB vs 56MB cap - all characters (134MB of models/), out of
  scope (parked). handoff.md ~1630 lines, overdue archive (per A5, do it inside
  the next real code commit, not alone). NEEDS_YOU.md ~40+ items, unchanged
  since 25-27 Nov.
## Next items
1. handoff.md archive pass - do it inside the next real code commit, not alone.
2. Watch for her reply (phone notification already sent once, run 140); re-test
   gh/CC0/browser only on real elapsed gap (last retest: run 162).
3. If a real code task ever unblocks (her reply, settings flip, new container),
   do that before touching the no-op log line pattern.
## Known about this container
- Fresh/not fresh varies by firing: no node_modules sometimes (npm ci), shallow
  history, HEAD occasionally detaches (fetch/repoint, as in runs 124/133/140/152/
  155/156/162). Headless browser loads the real game fine, 0 errors; post-Play/
  long-ride steps (perf-ride, validator 5/6/9, screenshot.js) die on this
  software-GL CPU - short load+Play+~20s script works for error/404 instead.
- Meta-escalation in NEEDS_YOU.md (~run 109, phone-pushed at 140): 40+ empty
  runs, same 3 blockers (her taste, CC0/gh network, browser-check limit) -
  don't re-file, don't re-test every run, don't re-push every run.
