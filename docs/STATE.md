# State - rewritten every run, max 40 lines
Last updated: 7 Dec, run 417 (no-op, 28th straight since run ~389, but run ~412 DID
land real work - see below). gh still Bash-permission-denied; polyhaven/ambientcg
still proxy-403. LOOKS LIST 1-8 settled ~run 140, not re-audited this run. Temple/sabzi
decided 2 Dec; moved places packed-driven; load cut is her look call.
## Current state
- NEW, UNVERIFIED IN BROWSER: travel-switch build-out (e1eef3d) and a jitter/perf
  pass (plant+slim sets chunked into 40m cells for culling, fd62a2c), both landed
  2 runs before this one - no real GPU here to check either live. Her verdict
  (NEEDS_YOU.md) is the only open item on travel-switch. Second-loading-screen fix
  (f88b231) real but unverified too (crashes 2/2 here, runs 365-366) - GPU only.
- LOOKS LIST (1-8, scheduled task's stale 24 Nov prompt) settled since run
  ~140, re-confirmed dozens of times - don't re-pick, don't re-audit.
- BACKLOG.md [ACTIVE] items all still need real-browser work, CC0 network,
  her taste call, or shops-worker cross-scope. GAME_COMPLETE.md says game is
  done. landLayout.js loadLandMap() stays [PAUSED-MAP] - don't re-open.
- public/assets ~195MB vs 90MB cap (characters, parked) - pre-existing.
  "load lane"/"missions lane" sessions have NO repo push access (read-only
  clone works) - unowned, flagged to her 5 Dec, reconfirmed by missions-lane
  doc 7 Dec, still open.
## Next items
1. Travel-switch review link already sent (run 367); if she wants changes,
   rework that live item, don't re-build it blind (5a1). Second-loading-screen:
   don't retry here, same known GPU limit as A7.
2. If she gives Q1's repro, or "load lane"/"missions lane" get push access,
   read their recent work first.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci; HEAD
  detached + stale local main -> fetch+checkout -B) - routine, not a finding.
  Headless browser loads fine, 0 errors; post-Play/long-ride steps and any
  full-build browser step die on software-GL CPU - container limit, not the
  diff. `npm run build` (full) also fails at step 1 (licence-audit, pre-existing).
- Run 414 re-check: polyhaven.com unreachable (proxy CONNECT 403), `gh run
  list` still Bash-permission-denied - no change since run 389 (26 straight).
  missions-check.mjs: 401 pass, 0 fail, 1 warn (temple bell, open).
- Meta-escalation (NEEDS_YOU, since 1 Dec): same 3 blockers persist (~300+
  no-op runs since run ~140). Run 393's PushNotification to flip the 2
  Capabilities settings or slow the loop still has no reply as of run 414 -
  don't re-push it again until that changes; re-checking live stays cheap.
