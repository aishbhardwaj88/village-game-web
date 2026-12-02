# State - rewritten every run, max 40 lines
Last updated: 2 Dec, scheduled run (after 190). HEAD==origin/main 283ead5; missions 399/0/3; gh denied so Actions unchecked; temple+sabzi decided 2 Dec; rest needs browser/network/her call. No-op.
HEAD==origin/main (a889798, shop stock + vehicle-rider contact work from the
interactive chat, out of this loop's scope); missions re-run 399/0/3,
unchanged; same 3 blockers, not re-tested (already tested today, run
185 - no same-day retest). No-op.
- 2 Dec run 185: re-tested gh (denied) and CC0 network (polyhaven.com
  timeout) for real - recent handoff entries claiming "same day as run 162"
  were wrong/copy-paste; still both blocked, nothing new. Fixed a stray
  self-overriding header a prior run added to top of BACKLOG.md (falsely
  claimed park/report instructions "DEAD", pointed to stale docs/PARALLEL.md
  as "only live order") - removed it, rest of file (park+report blocked
  items) unchanged, still correct CLAUDE.md behaviour. missions 399/0/3.
- Runs 178-189: same pattern, no human commits/NEEDS_YOU replies since 27
  Nov map-lock / 2 Dec temple-front. Interactive-chat commits since run 179
  (character variants, signage, loading, far-LOD, seated rider, tractor/auto
  driver poses) out of this loop's scope.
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
- Perf-ride JSON stale 21 Nov (7.1-7.2s, over budget) - re-measure dies here
  (software GL); tmp/check404b.mjs (run 135) covers error/404 instead.
- public/assets 187MB vs 56MB cap - all characters (134MB), parked. handoff.md
  ~1750 lines, overdue archive (next real code commit only).
## Next items
1. handoff.md archive pass - inside the next real code commit, not alone.
2. Watch for her reply (phone notification sent once, run 140); gh/CC0
   confirmed blocked as of run 185 - retest only after a real days-long gap.
3. If a real code task ever unblocks, do that before the no-op log line.
## Known about this container
- Fresh/not fresh varies by firing (node_modules, shallow history, HEAD
  detach - all handled routinely). Headless browser loads fine, 0 errors;
  post-Play/long-ride steps (perf-ride, validator 5/6/9, screenshot.js) die
  on software-GL CPU - short script covers error/404 instead.
- Meta-escalation in NEEDS_YOU.md (~run 109, phone-pushed at 140): same
  3 blockers every run - don't re-file, don't re-push.
