# State - rewritten every run, max 40 lines
Last updated: 2 Dec (scheduled run 173). No game change, Tier 0 (docs only). Missions
399/0/3 (needed npm ci first). gh api denied by permissions this run, Actions not
checked. Temple/sabzi fronts already decided 2 Dec. Did not re-test
gh/CC0/browser (last retest run 162, same day, no new evidence per A6; not
a real elapsed gap). No human commits or new NEEDS_YOU replies since the
27 Nov map-lock answer / 2 Dec temple-front decision.
LAST_FULL_PASS=3362c4f (outside shallow history; Tier 2 browser checks die
after Play - runs 105/121/135).
## Current state
- LOOKS LIST (1-8) settled/parked: 1 wall variety=materials.js MIX_GROUPS/
  pickMixVariant; 2 chauraha overlap=none found, needs her building names;
  3 haystacks roughness=1; 4/5 plants+furniture=villageProps.js PLANT_MODELS/
  MODELS; 6 cycle 25/32 km/h is her own post-playtest verdict, do not revert;
  7 double-fetch fixed, map-ship slimmed, rest [PAUSED-MAP]; 8 missions
  399/0/3, 0 console errors/404s proven run 135.
- BACKLOG.md [ACTIVE] re-scanned: every item needs one of 3 blockers -
  real browser (lane continuity/NPC-wall trace/draw-call count/MAP.md
  look), network (CC0 prop sourcing), or shops-worker scope/her OK
  (landLayout.js consumer swap). GAME_COMPLETE.md says game is done -
  everything open here is optional polish.
- Perf-ride JSON still stale 21 Nov partial (7.1-7.2s, 11.35/13.01 MB, both
  over budget) - re-measure dies after Play here (software GL). Short
  load+Play+~20s script (tmp/check404b.mjs, run 135) works for error/404
  checks instead, if ever owed again.
- public/assets 187MB vs 56MB cap - all characters (134MB), parked.
  handoff.md ~1640 lines, overdue archive (do inside next real code
  commit, not alone). NEEDS_YOU.md ~40+ items, unchanged since 25-27 Nov.
## Next items
1. handoff.md archive pass - inside the next real code commit, not alone.
2. Watch for her reply (phone notification sent once, run 140); re-test
   gh/CC0/browser only on a real elapsed gap (last retest: run 162).
3. If a real code task ever unblocks (her reply, settings flip, new
   container), do that before touching the no-op log line pattern.
## Known about this container
- Fresh/not fresh varies by firing: no node_modules sometimes, shallow
  history, HEAD occasionally detaches. Headless browser loads the real
  game fine, 0 errors; post-Play/long-ride steps (perf-ride, validator
  5/6/9, screenshot.js) die on software-GL CPU - short load+Play+~20s
  script works for error/404 instead.
- Meta-escalation in NEEDS_YOU.md (~run 109, phone-pushed at 140): same
  3 blockers every run (her taste, CC0/gh network, browser-check limit) -
  don't re-file, don't re-test, don't re-push every run.
