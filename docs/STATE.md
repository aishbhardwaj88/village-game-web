# State - rewritten every run, max 40 lines
Last updated: 3 Dec, run 204: no-op, missions 399/0/3. Temple+sabzi front already decided 2 Dec (NEEDS_YOU, status decided); load-size cut is her call (open); no other item unblocked.
New calendar day since run 202 (2 Dec) - retested gh and CC0 network once: gh still
denied by the Bash permission layer, polyhaven.com still resets (exit 56) at the
agent proxy. Both unchanged from run 185's test. No new commits since run 202 (HEAD
be7943f) - nothing else to re-check. No code change, no-op.
- Run 185 was the last real retest before today - both still blocked as of today
  (run 203). Don't retest again same day.
- Runs 178-203: same pattern every hour - no human commits/NEEDS_YOU replies since 27
  Nov map-lock / 2 Dec temple-front decision. Interactive-chat/other-worker commits
  landing on main each hour are out of this loop's scope, not re-reviewed beyond a
  clean-build sanity check (none landed between run 202 and 203).
LAST_FULL_PASS=3362c4f (outside shallow history; Tier 2 browser checks die after Play).
## Current state
- LOOKS LIST (1-8) settled/parked: 1 wall variety=materials.js MIX_GROUPS/
  pickMixVariant; 2 chauraha overlap=none found, needs her building names;
  3 haystacks roughness=1; 4/5 plants+furniture=villageProps.js PLANT_MODELS/
  MODELS; 6 cycle 25/32 km/h is her own post-playtest verdict, do not revert;
  7 double-fetch fixed, map-ship slimmed, rest [PAUSED-MAP]; 8 missions
  399/0/3, 0 console errors/404s proven run 135.
- BACKLOG.md [ACTIVE] re-scanned: landLayout.js reconciliation still needs the
  shops worker to swap shopsPlace.js's `o.rect` reads or her OK to cross scope
  (map-lock doesn't remove that block, only the position-safety one); every other
  item needs real browser (lane continuity/NPC-wall trace/draw-calls/MAP.md look),
  network (CC0 prop sourcing), or her OK. GAME_COMPLETE.md says game is done -
  everything open is optional polish.
- Perf-ride JSON stale 21 Nov (7.1-7.2s, over budget) - re-measure dies here
  (software GL); tmp/check404b.mjs (run 135) covers error/404 instead.
- public/assets 187MB+ vs 56MB cap - all characters (134MB), parked. handoff.md
  over 1840 lines, overdue archive (next real code commit only).
## Next items
1. handoff.md archive pass - inside the next real code commit, not alone.
2. Watch for her reply (phone notification sent once, run 140); gh/CC0
   confirmed blocked as of run 203 - retest only after a real days-long gap.
3. If a real code task ever unblocks, do that before the no-op log line.
## Known about this container
- Fresh/not fresh varies by firing (node_modules, shallow history, HEAD
  detach - all handled routinely). Headless browser loads fine, 0 errors;
  post-Play/long-ride steps (perf-ride, validator 5/6/9, screenshot.js) die
  on software-GL CPU - short script covers error/404 instead.
- Meta-escalation in NEEDS_YOU.md (~run 109, phone-pushed at 140): same
  3 blockers every run - don't re-file, don't re-push. This hourly loop has
  now logged ~24+ consecutive no-op runs on the same 3 blockers; she already
  has that escalation open in NEEDS_YOU.md, no new one needed.
