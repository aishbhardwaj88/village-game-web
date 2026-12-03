# State - rewritten every run, max 40 lines
Last updated: 3 Dec, run 226: no-op, missions 399/0/3, gh still denied, 36th straight. Re-tested
gh and CC0 network this run (not same-day-skipped) - both still blocked, no
new her-reply. All list items decided or her call.
Temple/sabzi decided 2 Dec, no hard-coded moved coords, load cut and land slices her
call. Fresh container, clean checkout from origin/main (64d60f2), no lost commits,
no detach issue this run. gh re-tested this run: `gh run list` denied by Bash
permission layer. CC0 re-tested this run: curl to polyhaven.com timed out
(exit 56) at the agent proxy. Browser not re-tested (known container limit,
confirmed run 203+, no reason to expect it changed). NEEDS_YOU.md re-scanned
end to end, no new her-replies. No notification sent this run (one already
sent run 220 for the same stale escalation - would be a duplicate; also the
attached Claude.ai Project says not to run repeat audits/monitoring loops).
LAST_FULL_PASS=3362c4f (outside shallow history; Tier 2 browser checks die
after Play).
## Current state
- LOOKS LIST (1-8) settled/parked: 1 wall variety=materials.js MIX_GROUPS/
  pickMixVariant; 2 chauraha overlap=none found, needs her building names;
  3 haystacks roughness=1; 4/5 plants+furniture=villageProps.js PLANT_MODELS/
  MODELS; 6 cycle 25/32 km/h is her own post-playtest verdict, do not revert;
  7 double-fetch fixed, map-ship slimmed, rest [PAUSED-MAP]; 8 missions
  399/0/3, 0 console errors/404s proven run 135. All reported in NEEDS_YOU
  ("Looks fixes ready", run 140ish) - don't re-report.
- BACKLOG.md [ACTIVE] re-scanned, incl. landLayout.js reconciliation: that
  item is loader-category (Tier 2 per A7: full build + regression-check),
  and this container's browser-based checks are confirmed unreliable for
  exactly that kind of diff (position/loader data) - so it's blocked by the
  same browser limitation as the other items, not just the shops-worker
  scope question. Needs either a working browser here, the shops worker to
  do the shopsPlace.js swap, or her OK to cross scope. Every other item
  needs real browser, CC0 network, or her OK. GAME_COMPLETE.md says game is
  done - everything open is optional polish.
- Perf-ride JSON stale 21 Nov (software GL can't re-measure); tmp/check404b.mjs
  covers error/404 instead. public/assets 187MB+ vs 56MB cap - characters
  (134MB) parked.
- handoff.md at ~705 lines - not yet past the 3-day archive trigger.
## Next items
1. Watch for her reply (phone notification sent run 140 + run 220); gh/CC0
   confirmed blocked again run 225 - next retest only after a real days-long gap.
2. If a real code task ever unblocks, do that before the no-op log line.
3. Per attached Claude.ai Project instruction, this loop should not keep
   re-running the same audit hourly with no her-reply - the meta-escalation
   already asks her to flip Settings>Capabilities or slow the schedule.
## Known about this container
- Fresh/not fresh varies by firing (node_modules, shallow history, HEAD
  detach - all handled routinely). Headless browser loads fine, 0 errors;
  post-Play/long-ride steps (perf-ride, validator 5/6/9, screenshot.js) die
  on software-GL CPU - short script covers error/404 instead. `gh` denied by
  the Bash permission layer every run since ~185 - CI can't be confirmed here.
- Meta-escalation in NEEDS_YOU.md (~run 109, phone-pushed at 140 and 220):
  same 3 blockers every run, 34+ consecutive no-ops now - already open, no dup.
