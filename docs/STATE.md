# State - rewritten every run, max 40 lines
Last updated: 7 Dec, run 421 (no-op, 30th straight since run ~389, but runs ~412-420 DID
land real work - see handoff.md). gh still Bash-denied; polyhaven/ambientcg still
proxy-403 (both re-checked fresh). LOOKS LIST 1-8 settled ~run 140, not re-audited.
Temple/sabzi decided 2 Dec; moved places packed-driven; load cut is her look call.
## Current state
- NEWEST, UNVERIFIED IN BROWSER (run 420): 3rd loading-screen fix (0cbbdbd) - removed
  swRegister.js's reload-on-SW-takeover (loader was running twice on first visit after
  a deploy); gate now also waits for late chunks/maps/rider bake/a warm frame at spawn
  AND saved spot. Also unverified: v2 (run 418), tractor driver+wheel-spin (e0503ba),
  bazaar cream-cap (64824e3). Code-reasoned + sim-checked only, SwiftShader crashes on
  press here - GPU-only to confirm. Don't attempt a 4th rewrite blind, wait for her
  real-GPU verdict (5a1) - 3 unverified attempts already.
- LOOKS LIST (1-8, scheduled task's stale 24 Nov prompt) settled since run
  ~140, re-confirmed dozens of times - don't re-pick, don't re-audit.
- BACKLOG.md [ACTIVE] items all still need real-browser work, CC0 network,
  her taste call, or shops-worker cross-scope. M7 flavour NPC is a character -
  out of scope for this scheduled task regardless of draw-call headroom.
  GAME_COMPLETE.md says game is done. landLayout.js loadLandMap() stays
  [PAUSED-MAP] - don't re-open. licence-audit --check still fails (pre-existing,
  Tripo/unattributed-file questions, characters/vehicles/signage scope - not ours).
- public/assets ~195MB vs 90MB cap (characters, parked) - pre-existing.
  "load lane"/"missions lane" sessions have NO repo push access (read-only
  clone works) - unowned, flagged to her 5 Dec as urgent, still open (94+
  NEEDS_YOU lines total, oldest unresolved).
## Next items
1. Travel-switch + 3 loading-screen attempts + tractor driver need her real-GPU
   verdict (review-link pattern). Don't rework blind (5a1).
2. If "load lane"/"missions lane" get push access or deleted, read their recent
   work first / stop flagging them.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci; HEAD detached +
  stale local main -> fetch+checkout -B) - routine. Headless browser loads fine, 0
  errors; post-Play/long-ride steps and full-build browser steps die on software-GL
  CPU - container limit, not the diff.
- Run 421 re-check: polyhaven/ambientcg unreachable (proxy CONNECT 403), `gh run
  list` still Bash-denied - no change since run 389 (30 straight). Meta-escalation
  (NEEDS_YOU, since 1 Dec): same 3 blockers persist (~300+ no-op runs since run
  ~140); run 393's PushNotification has no reply yet - don't re-push until that
  changes; re-checking live stays cheap.
