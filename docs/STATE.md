# State - rewritten every run, max 40 lines
Last updated: 6 Dec, run 361. No code change since run 349; items settled (see handoff).
HEAD==origin/main (a8a8e08) before this run (local ref was detached again, routine
quirk, fixed with checkout -B, no lost work). Temple/sabzi fronts decided 2 Dec. gh
denied again this run (CI unconfirmable, same as runs 357-359). Scheduled task's
stored prompt still carries the stale 24 Nov LOOKS LIST as fresh work - ignore it,
see below. build:unchecked not re-run this run (no code touched, nothing to verify -
A6). LAST_FULL_PASS=3362c4f (outside shallow history; Tier 2 browser checks die
after Play on this container's SwiftShader software GL).
## Current state
- ACTIVE: Q2 (Lane H, load lane's job, flagged broken) and Q3-Q5 (shops-worker scope)
  are the only OVERNIGHT_QUEUE items not confirmed code-complete here. Q1 needs her
  exact repro of "stuck, nothing near" before digging further.
- LOOKS LIST (1-8) settled/reported (run ~140, re-confirmed dozens of times) - don't
  re-pick, don't re-audit.
- BACKLOG.md [ACTIVE] items all still need real-browser work, CC0 network (blocked),
  her taste call, or shops-worker cross-scope. GAME_COMPLETE.md says game is done.
  Run 356: retagged landLayout.js loadLandMap() [PAUSED-MAP] in BACKLOG.md (was stale
  [ACTIVE], contradicting its own code comment's parked verdict - it's 5a-MAP position
  work, sank 3 meshes once when tried, not just cross-scope). Don't re-open it.
- public/assets 196MB+ vs 90MB cap - characters (134MB) parked, raised cap covers it.
  handoff.md past its 8-line/entry rule (pre-existing bloat, leave for a code-work run).
- "load lane"/"missions lane" are different sessions with NO repo/gh access - Q2/
  missions work is unowned until she fixes those tasks. Flagged in NEEDS_YOU.md, no
  dup needed. No commits from either lane since run 332.
## Next items
1. If she gives Q1's exact repro, chase that case next.
2. Otherwise nothing is newly unblocked: don't re-run the same node/gh/network checks
   same-day (A6) - check for her reply first, re-verify only if several days have
   passed or something plausibly changed.
3. If "load lane"/"missions lane" start committing again, read their recent work
   before touching Q2/missions so nothing duplicates.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci; HEAD detached +
  stale local main -> fetch+checkout -B) - routine, don't log as a finding. Headless
  browser loads fine, 0 errors; post-Play/long-ride steps die on software-GL CPU.
  `gh` denied by Bash permission layer since ~185 - CI can't be confirmed.
- Meta-escalation in NEEDS_YOU.md (since 1 Dec, phone-pushed 140+220): same 3 blockers,
  no-ops since run 301, now at 358 ("ignore this and I'll keep the schedule as is"
  absent a reply - not re-pushing to phone). "load lane"/"missions lane" finding is separate.
