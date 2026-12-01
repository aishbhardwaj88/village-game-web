# State - rewritten every run, max 40 lines
Last updated: 1 Dec (scheduled run 153). No game change, Tier 0. HEAD was already
clean at origin/main (bb05b1e), no detach this run. Nothing unblocked - same 3
blockers as every run since ~109 (her taste verdict, CC0/gh network denial, no
working real browser here). Did not re-test gh/curl/CC0 this run (done fresh at
149/151, no reason to repeat every run, A6). Fresh this run (not done last 2):
re-read BACKLOG.md [ACTIVE] list line by line + docs/PARALLEL.md end to end -
PARALLEL.md is a stale 10 Nov queue, fully superseded, nothing live in it, no
action item found there. No reply yet from her (NEEDS_YOU.md: 68 open/6 resolved,
unchanged) - meta-escalation about the ~20-run streak already pushed to her phone
once (run 140); not repeating with nothing new to add.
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
- BACKLOG.md re-read line by line this run (not a re-audit, just the mandatory
  reading): every [ACTIVE] item needs one of the 3 blockers - lane continuity/
  NPC-wall trace/draw-call count need a real browser; landLayout.js consumer
  swap needs the shops worker (owns shopsPlace.js) or her cross-scope OK;
  CC0 prop sourcing needs network; MAP.md coverage real-look needs a browser.
  GAME_COMPLETE.md itself says the game is done - everything open here is
  optional polish.
- Perf-ride JSON still the stale 21 Nov partial (7.1-7.2s Play-ready, 11.35/13.01 MB,
  both over budget) - re-measure here always dies after Play (software GL too slow).
  Don't retry without real GPU; short load+Play+~20s script (tmp/check404b.mjs
  pattern, run 135) works for error/404 checks instead, if that's ever owed again.
- public/assets 187MB vs 56MB cap - all characters (134MB of models/), out of
  scope (parked). handoff.md ~1580 lines, overdue archive (per A5, do it inside
  the next real code commit, not alone). NEEDS_YOU.md ~40+ items, unchanged
  since 25-27 Nov, "check-4's bazaar gap" next-item note has no source anywhere
  in handoff/NEEDS_YOU - likely stale, drop it unless it resurfaces with content.
## Next items
1. handoff.md archive pass - do it inside the next real code commit, not alone.
2. Watch for her reply (phone notification already sent once, run 140); re-test
   gh/CC0/browser only on new evidence, not every run (last retest: run 151).
3. If a real code task ever unblocks (her reply, settings flip, new container),
   do that before touching the no-op log line pattern.
## Known about this container
- Fresh/not fresh varies by firing: no node_modules sometimes (npm ci), shallow
  history, HEAD occasionally detaches (fetch/repoint, as in runs 124/133/140/152).
  Headless browser loads the real game fine, 0 errors; post-Play/long-ride steps
  (perf-ride, validator 5/6/9, screenshot.js) die on this software-GL CPU - short
  load+Play+~20s script works for error/404 checks instead.
- Meta-escalation in NEEDS_YOU.md (~run 109, phone-pushed at 140): 40+ empty
  runs, same 3 blockers (her taste, CC0/gh network, browser-check limit) -
  don't re-file, don't re-test, don't re-push every run.
