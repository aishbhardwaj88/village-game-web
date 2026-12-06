# State - rewritten every run, max 40 lines
Last updated: 6 Dec, run 365. HEAD 495b48c (4 commits from other sessions since 364: char/prop reverts to original detail by her call, second loading wait). missions-check 0 fail, build:unchecked ok, dup/clone/visibility ok; licence-audit --check FAILS on baked files (signage-atlas, vehicles_baked) lacking provenance, see NEEDS_YOU. public/assets now 241MB (reverts, her call). Previous header: run 364. HEAD==origin/main (113c6c5), unchanged since run 363,
clean tree (local ref was detached again, routine quirk, fixed with checkout -B, no
lost work). No new commits from elsewhere since run 362's 2 commits. Not re-running
build/missions/licence checks this run - no diff since run 363 already verified them
(A6). Temple/sabzi fronts decided 2 Dec. Scheduled task's stored prompt still carries
the stale 24 Nov LOOKS LIST as fresh work - ignore it, see below. Project doc
claude/efficiency-rules.md confirms: "a run with no unblocked game work ends within
2 minutes instead of inventing work" - that's this run. LAST_FULL_PASS=3362c4f
(outside shallow history; Tier 2 browser checks die after Play on this container's
SwiftShader software GL).
## Current state
- ACTIVE: Q2 (Lane H, load lane's job, flagged broken) and Q3-Q5 (shops-worker scope)
  are the only OVERNIGHT_QUEUE items not confirmed code-complete here. Q1 needs her
  exact repro of "stuck, nothing near" before digging further.
- LOOKS LIST (1-8) settled/reported (run ~140, re-confirmed dozens of times) - don't
  re-pick, don't re-audit.
- BACKLOG.md [ACTIVE] items all still need real-browser work, CC0 network (blocked),
  her taste call, or shops-worker cross-scope. GAME_COMPLETE.md says game is done.
  landLayout.js loadLandMap() stays [PAUSED-MAP] (5a-MAP position work) - don't re-open.
- public/assets 141.57MB vs 90MB cap (characters still largest share, parked) - cap
  breach is known/pre-existing, not new; handoff.md past its 8-line/entry rule
  (pre-existing bloat, leave for a code-work run).
- "load lane"/"missions lane" are different sessions with NO repo/gh access - Q2/
  missions work is unowned until she fixes those tasks. Flagged in NEEDS_YOU.md, no
  dup needed. No commits from either lane since run 332.
## Next items
1. If she gives Q1's exact repro, chase that case next.
2. Otherwise nothing is newly unblocked: don't re-run the same node/gh/network checks
   same-day (A6) - check for her reply first, re-verify only if several days have
   passed or something plausibly changed, or HEAD moves again from outside this loop.
3. If "load lane"/"missions lane" start committing again, read their recent work
   before touching Q2/missions so nothing duplicates.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci; HEAD detached +
  stale local main -> fetch+checkout -B) - routine, don't log as a finding. Headless
  browser loads fine, 0 errors; post-Play/long-ride steps die on software-GL CPU.
  `gh` denied by Bash permission layer since ~185 - CI can't be confirmed.
- Meta-escalation in NEEDS_YOU.md (since 1 Dec, phone-pushed 140+220): same 3 blockers,
  no-ops since run 301, now at 362 ("ignore this and I'll keep the schedule as is"
  absent a reply - not re-pushing to phone again, no new info to justify it).
  "load lane"/"missions lane" finding is separate.
