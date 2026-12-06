# State - rewritten every run, max 40 lines
Last updated: 6 Dec, run 354. No code change since run 349; items settled (see handoff).
HEAD==origin/main before this run (detached-HEAD was a stale local ref, not real
divergence), no new commits elsewhere. Temple/sabzi fronts already decided 2 Dec.
gh still denied (re-checked this run, A6).
Scheduled task's own prompt: end on one log line when nothing is unblocked. build:unchecked
last exit 0, same pre-existing overages (196MB vs 90MB cap, parked chars; load 13.0MB/7.2s).
LAST_FULL_PASS=3362c4f (outside shallow history; Tier 2 browser checks die after Play
on this container's SwiftShader software GL). Scheduled task's own stored prompt still
carries the stale 24 Nov LOOKS LIST as fresh work - ignore it, see line below.
## Current state
- ACTIVE: Q2 (Lane H, load lane's job, flagged broken) and Q3-Q5 (shops-worker scope)
  are the only OVERNIGHT_QUEUE items not confirmed code-complete here. Q1 needs her
  exact repro of "stuck, nothing near" before digging further.
- LOOKS LIST (1-8) settled/reported (run ~140, re-confirmed via code dozens of times
  since) - don't re-pick, don't re-audit.
- BACKLOG.md [ACTIVE] items all still need real-browser work, CC0 network (blocked),
  her taste call, or shops-worker cross-scope. GAME_COMPLETE.md says game is done.
- public/assets 196MB+ vs 90MB cap - characters (134MB) parked, raised cap in CLAUDE.md
  covers it. handoff.md growing past the 8-line/entry rule (pre-existing bloat, not
  re-tidied per "no note tidying to fill a run" - leave for a run with real code work).
- "load lane"/"missions lane" are different sessions with NO repo/gh access at all -
  Q2/missions work is effectively unowned until she fixes those tasks; don't assume
  it's covered. Flagged open in NEEDS_YOU.md, no dup needed. No commits from either
  lane seen since run 332.
- Run 354 confirmed fresh: gh still denied (Bash permission layer, direct denial);
  polyhaven/ambientcg still 403 at the egress proxy. missions-check 401/0/1, no
  regression. landLayout.js BACKLOG item checked: its only remaining real work
  (position-field switch) is [PAUSED-MAP]+shops-worker cross-scope, not actually open.
## Next items
1. If she gives Q1's exact repro, chase that case next.
2. Otherwise nothing is newly unblocked: don't re-run the same node/gh/network checks
   same-day (A6) - check for her reply first, re-verify only if something plausibly
   changed, or if it's been several days since the last check.
3. If "load lane"/"missions lane" start committing again, read their recent work
   before touching Q2/missions so nothing duplicates.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci, needed again this
  run; HEAD detached + stale local main -> fetch+checkout -B, confirm with a real
  fetch first) - routine, don't log as a finding. Headless browser loads fine, 0
  errors; post-Play/long-ride steps die on software-GL CPU. `gh` denied by Bash
  permission layer since ~185 - CI can't be confirmed.
- Meta-escalation in NEEDS_YOU.md (since 1 Dec, phone-pushed 140+220): same 3 blockers,
  no-ops since run 301, now at 352 (her own text there says "ignore this and I'll keep
  the schedule as is" absent a reply - so not re-pushing to phone again, just logging).
  The "load lane"/"missions lane" no-repo-access finding is separate, not a dup.
