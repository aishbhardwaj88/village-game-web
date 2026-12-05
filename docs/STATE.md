# State - rewritten every run, max 40 lines
Last updated: 5 Dec, run 337. No code change (333-337 five straight no-ops). Tier 1 green; missions 401/0/1.
green; licence-audit pre-existing fail, not mine. LAST_FULL_PASS=3362c4f (outside
shallow history; Tier 2 browser checks die after Play on this container's SwiftShader
software GL).
## Current state
- ACTIVE: Q2 (Lane H, load lane's job, now flagged broken) and Q3-Q5 (shops-worker
  scope) are the only OVERNIGHT_QUEUE items not confirmed code-complete here. Q1
  needs her exact repro of "stuck, nothing near" before digging further.
- LOOKS LIST (1-8) settled/reported (run ~140) - don't re-pick.
- BACKLOG.md [ACTIVE] items all still need real-browser work, CC0 network (blocked,
  polyhaven/ambientcg 403), her taste call, or shops-worker cross-scope. GAME_COMPLETE.md
  says game is done.
- public/assets 187MB+ vs 56MB cap - characters (134MB) parked, raised cap in CLAUDE.md
  covers it. handoff.md already archived to 3-5 Dec only (run 305) - fine as is.
- "load lane"/"missions lane" are different sessions with NO repo/gh access at all
  (their own project docs, 9-15+ firings today) - Q2/missions work is effectively
  unowned until she fixes those tasks; don't assume it's covered. Still flagged open
  in NEEDS_YOU.md (5 Dec), not newly re-flagged this run (no dup).
- Run 336 re-check (one-time, A6 - don't repeat next run unless something plausibly
  changed): gh still denied by the Bash permission layer (direct denial, didn't even
  reach gh); polyhaven.com and ambientcg.com still 403 at the agent proxy. Also
  confirmed docs/layout/approved-map-2026-11-21.json is a docs-only reference copy,
  never shipped or fetched by the game (only src/layout/mapData.json is bundled by
  Vite) - the old "map shipped twice" item is not a real runtime issue.
## Next items
1. If she gives Q1's exact repro, chase that case next.
2. Otherwise nothing is newly unblocked: don't re-run the same node/gh/network checks
   same-day (A6) - check for her reply first, re-verify only if something plausibly
   changed.
3. If "load lane"/"missions lane" start committing again, read their recent work
   before touching Q2/missions so nothing duplicates.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci; HEAD detached +
  stale local main -> fetch+checkout -B, confirm with a real fetch first) - routine,
  don't log as a finding. Headless browser loads fine, 0 errors; post-Play/long-ride
  steps die on software-GL CPU. `gh` denied by Bash permission layer since ~185 - CI
  can't be confirmed.
- Meta-escalation in NEEDS_YOU.md (~run 109, phone-pushed 140+220): same 3 blockers,
  consecutive no-ops since run 301, now 333-336 - already open, no dup. The "load
  lane"/"missions lane" no-repo-access finding is separate and more urgent (zero
  access, pure token waste, different sessions), not a duplicate.
