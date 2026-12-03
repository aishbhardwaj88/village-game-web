# State - rewritten every run, max 40 lines
Last updated: 3 Dec, run 220: no-op, same blockers, 30th straight no-op hour. missions 399/0/3.
Fresh container, HEAD was detached, reset to origin/main cleanly (no lost
commits). gh/CC0/browser not re-tested this run (same-day rule, already
confirmed blocked run 203+). NEEDS_YOU.md re-scanned end to end, no new
her-replies. Pushed a phone notification this run about the 1 Dec schedule
escalation (line ~120 in NEEDS_YOU.md) being 2 days stale - not a dup of the
run-140 one, the ask (flip Capabilities settings, or slow the schedule) is
unchanged but the cost of waiting has grown. LAST_FULL_PASS=3362c4f (outside
shallow history; Tier 2 browser checks die after Play).
## Current state
- LOOKS LIST (1-8) settled/parked: 1 wall variety=materials.js MIX_GROUPS/
  pickMixVariant; 2 chauraha overlap=none found, needs her building names;
  3 haystacks roughness=1; 4/5 plants+furniture=villageProps.js PLANT_MODELS/
  MODELS; 6 cycle 25/32 km/h is her own post-playtest verdict, do not revert;
  7 double-fetch fixed, map-ship slimmed, rest [PAUSED-MAP]; 8 missions
  399/0/3, 0 console errors/404s proven run 135. All reported in NEEDS_YOU
  ("Looks fixes ready", run 140ish) - don't re-report.
- BACKLOG.md [ACTIVE] re-scanned: landLayout.js reconciliation still needs the
  shops worker to swap shopsPlace.js's `o.rect` reads or her OK to cross scope;
  every other item needs real browser, CC0 network, or her OK. GAME_COMPLETE.md
  says game is done - everything open is optional polish.
- Perf-ride JSON stale 21 Nov (software GL can't re-measure); tmp/check404b.mjs
  covers error/404 instead. public/assets 187MB+ vs 56MB cap - characters
  (134MB) parked.
- handoff.md FIXED run 207: was 1854 lines, badly out of "newest on top" order
  (many runs appended at EOF). 339 entries older than 3 days moved to
  docs/archive/handoff-history.md; handoff.md rebuilt to 631 lines. Going
  forward: prepend new entries right after the header, not at EOF.
## Next items
1. Watch for her reply (phone notification sent once, run 140); gh/CC0
   confirmed blocked as of run 203 - retest only after a real days-long gap.
2. If a real code task ever unblocks, do that before the no-op log line.
3. ~96 entries/3-day window makes handoff.md ~600+ lines each rebuild (hourly
   cadence x 3 days, per A3/A4) - flag to her only if she wants it shorter.
## Known about this container
- Fresh/not fresh varies by firing (node_modules, shallow history, HEAD
  detach - all handled routinely). Headless browser loads fine, 0 errors;
  post-Play/long-ride steps (perf-ride, validator 5/6/9, screenshot.js) die
  on software-GL CPU - short script covers error/404 instead. `gh` denied by
  the Bash permission layer every run since ~185 - CI can't be confirmed here.
- Meta-escalation in NEEDS_YOU.md (~run 109, phone-pushed at 140): same 3
  blockers every run, 27+ consecutive no-ops now - already open, no dup.
