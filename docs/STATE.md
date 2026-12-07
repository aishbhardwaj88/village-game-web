# State - rewritten every run, max 40 lines
Last updated: 7 Dec, run 419 (no-op, 29th straight since run ~389, but runs ~412-418 DID
land real work - see handoff.md). gh still Bash-permission-denied; polyhaven/ambientcg
still proxy-403. LOOKS LIST 1-8 settled ~run 140, not re-audited this run. Temple/sabzi
decided 2 Dec; moved places packed-driven; load cut is her look call.
## Current state
- NEW, UNVERIFIED IN BROWSER (run 418): second-loading-screen fix v2 (4a5ddaa, title/
  chooser now holds on "Starting..." until first-frame+6-settled-frames or 8s cap, incl.
  a real CONTPOS boot-profile test), player-tractor driver+wheel-spin+stuck-fix
  (e0503ba), bazaar cream-cap materials (64824e3). All code-reasoned and sim-checked
  only - SwiftShader tab crashes on press every time here, GPU-only to confirm.
- LOOKS LIST (1-8, scheduled task's stale 24 Nov prompt) settled since run
  ~140, re-confirmed dozens of times - don't re-pick, don't re-audit.
- BACKLOG.md [ACTIVE] items all still need real-browser work, CC0 network,
  her taste call, or shops-worker cross-scope. M7 flavour NPC is a character -
  out of scope for this scheduled task regardless of draw-call headroom.
  GAME_COMPLETE.md says game is done. landLayout.js loadLandMap() stays
  [PAUSED-MAP] - don't re-open.
- public/assets ~195MB vs 90MB cap (characters, parked) - pre-existing.
  "load lane"/"missions lane" sessions have NO repo push access (read-only
  clone works) - unowned, flagged to her 5 Dec as urgent/wasting money,
  reconfirmed 7 Dec, still open (94 NEEDS_YOU lines total, oldest unresolved).
## Next items
1. Travel-switch review link already sent (run 367); second-loading-screen v2
   also needs her real-GPU look/feel verdict (same review link pattern).
   Don't rework either blind (5a1) until she responds.
2. If she gives Q1's repro, or "load lane"/"missions lane" get push access or
   get deleted, read their recent work first / stop flagging them.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci; HEAD
  detached + stale local main -> fetch+checkout -B) - routine, not a finding.
  Headless browser loads fine, 0 errors; post-Play/long-ride steps and any
  full-build browser step die on software-GL CPU - container limit, not the
  diff. `npm run build` (full) also fails at step 1 (licence-audit, pre-existing).
- Run 419 re-check: polyhaven.com/ambientcg.com unreachable (proxy CONNECT
  403), `gh run list` still Bash-permission-denied - no change since run 389
  (29 straight).
- Meta-escalation (NEEDS_YOU, since 1 Dec): same 3 blockers persist (~300+
  no-op runs since run ~140). Run 393's PushNotification to flip the 2
  Capabilities settings or slow the loop still has no reply - don't re-push
  it again until that changes; re-checking live stays cheap.
