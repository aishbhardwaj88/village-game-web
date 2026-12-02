# State - rewritten every run, max 40 lines
Last updated: 2 Dec (head-of-eng run, 13:45 UTC deadline 25 Nov already passed). Tier 0.
- 2 Dec checks: missions-check 399/0/3; build:unchecked ok; before-Play transfer measured 3.62 MB (tools/load-time-test.mjs, gzip), inside the 4-6 MB target, so no cuts needed. Play-ready time is software-GL only. Dirt tracks for mandi/mela already skipped in new layout (MOVED_TRACKS). Temple/sabzi decided (NEEDS_YOU). gh api denied in this container, Actions not checkable.
Same 3 blockers, not retested this run (standing note below: don't re-file/
re-test/re-push every hour, nothing here can be fixed by code).
Since run 179, 9 commits landed from the interactive chat (not this loop): character
riderbase/driverbase + variants, signage live, loading fix, far-LOD for batched places.
HEAD cbc7b18 = origin/main, clean. Out of this loop's scope (no characters, shops-
worker owns signboards) - not re-reviewed here, that session owns its own logging.
No human commits or NEEDS_YOU replies since 27 Nov map-lock / 2 Dec temple-front.
LAST_FULL_PASS=3362c4f (outside shallow history; Tier 2 browser checks die after Play).
## Current state
- LOOKS LIST (1-8) settled/parked: 1 wall variety=materials.js MIX_GROUPS/
  pickMixVariant; 2 chauraha overlap=none found, needs her building names;
  3 haystacks roughness=1; 4/5 plants+furniture=villageProps.js PLANT_MODELS/
  MODELS; 6 cycle 25/32 km/h is her own post-playtest verdict, do not revert;
  7 double-fetch fixed, map-ship slimmed, rest [PAUSED-MAP]; 8 missions
  399/0/3, 0 console errors/404s proven run 135.
- BACKLOG.md [ACTIVE] re-scanned: every item needs real browser (lane
  continuity/NPC-wall trace/draw-calls/MAP.md look), network (CC0 prop
  sourcing), or shops-worker scope/her OK (landLayout.js consumer swap).
  GAME_COMPLETE.md says game is done - everything open is optional polish.
- Perf-ride JSON still stale 21 Nov partial (7.1-7.2s, 11.35/13.01 MB, both
  over budget) - re-measure dies after Play here (software GL). Short
  load+Play+~20s script (tmp/check404b.mjs, run 135) works for error/404
  checks instead, if ever owed again.
- public/assets 187MB vs 56MB cap - all characters (134MB), parked.
  handoff.md ~1700 lines, overdue archive (next real code commit only).
## Next items
1. handoff.md archive pass - inside the next real code commit, not alone.
2. Watch for her reply (phone notification sent once, run 140); re-test
   gh/CC0/browser only on a real elapsed gap (last retest: run 162).
3. If a real code task ever unblocks (her reply, settings flip, new
   container), do that before touching the no-op log line pattern.
## Known about this container
- Fresh/not fresh varies by firing: no node_modules sometimes, shallow
  history, HEAD occasionally detaches. Headless browser loads fine, 0
  errors; post-Play/long-ride steps (perf-ride, validator 5/6/9,
  screenshot.js) die on software-GL CPU - short load+Play+~20s script
  works for error/404 instead.
- Meta-escalation in NEEDS_YOU.md (~run 109, phone-pushed at 140): same
  3 blockers every run - don't re-file, don't re-test, don't re-push.
