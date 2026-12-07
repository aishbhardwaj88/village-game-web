# State - rewritten every run, max 40 lines
Last updated: 7 Dec, run 422 (no-op on top level, 31st straight - but run 421 DID
land real work (bazaar/ground-feel), see handoff.md; this loop is still progressing,
"no-op" only means the stale 24 Nov LOOKS LIST / gated BACKLOG found nothing new).
gh still Bash-denied, polyhaven/ambientcg still proxy-403 (both re-checked fresh).
LOOKS LIST 1-8 settled ~run 140, not re-audited. Temple/sabzi decided 2 Dec; moved
places packed-driven; load cut is her look call.
## Current state
- NEW FACT (run 422): .github/workflows/deploy.yml (commit 4409f52, another
  session, her 8 Dec order) is now `workflow_dispatch` only - auto-deploy on push
  is OFF, she wants local testing instead. There is no auto-CI to confirm anymore;
  stop writing "CI unconfirmed" as if it's pending on gh access - it's a settings
  change, not a blocker. Manual run: GitHub > Actions > Deploy to GitHub Pages.
- NEWEST, UNVERIFIED IN BROWSER (run 420-421): 3rd loading-screen fix (0cbbdbd),
  travel-switch (run 412), tractor driver+wheel-spin (e0503ba), bazaar cream-cap
  (64824e3), bazaar-stuck-sweep + vehicleEscape.js + groundFeel.js (8da8561, run
  421 - 0 frozen starts now, 14 glancing dips >3cm left as a printed WARN, open).
  All code-reasoned + sim-checked only, SwiftShader crashes on press here - GPU-only
  to confirm. Don't attempt a 4th loading-screen rewrite blind (5a1), 3 already.
- LOOKS LIST (1-8, scheduled task's stale 24 Nov prompt) settled since run ~140,
  re-confirmed dozens of times - don't re-pick, don't re-audit.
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
1. Travel-switch + 3 loading-screen attempts + tractor driver + bazaar ground-feel
   need her real-GPU verdict (review-link pattern). Don't rework blind (5a1).
2. 14 glancing-dip WARN from the bazaar sweep (tractor turning at 10-30 fps) is
   open but non-blocking (0 frozen); pick up only as real collision work, not audit.
3. If "load lane"/"missions lane" get push access or deleted, read their recent
   work first / stop flagging them.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci; HEAD detached +
  stale local main -> fetch+checkout -B) - routine. Headless browser loads fine, 0
  errors; post-Play/long-ride steps and full-build browser steps die on software-GL
  CPU - container limit, not the diff. Full bazaar-stuck-sweep (67k+ starts) times
  out past 2 min here - don't re-run it whole, it already ran once (run 421).
- Run 422 re-check: polyhaven/ambientcg unreachable (proxy CONNECT 403), `gh run
  list` still Bash-denied - no change since run 389 (31 straight). Meta-escalation
  (NEEDS_YOU, since 1 Dec): same 3 blockers persist; run 393's PushNotification has
  no reply yet - don't re-push until that changes; re-checking live stays cheap.
