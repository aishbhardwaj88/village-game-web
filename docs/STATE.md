# State - rewritten every run, max 40 lines
Last updated: 8 Dec, run 432. gh still Bash-denied (auto-mode deny rule), polyhaven/
ambientcg still proxy-403 (not re-checked, unchanged 30+ runs per A6). LOOKS LIST
1-8 settled ~run 140, not re-audited. Temple/sabzi decided 2 Dec; moved places
packed-driven; load cut is her look call. deploy.yml is workflow_dispatch only
(her 8 Dec order) - no auto-CI to confirm anymore, don't phrase as pending.
## Current state
- Runs 429-432 (8 Dec): no-op, same HEAD each time. missions-check 401/0/1 green,
  build:unchecked clean (same pre-existing advisories, 194.8MB vs 90MB cap).
  Nothing newly unblocked.
- Runs 426-428: fixed BUG_BASH #1 for real (banana, run 426); closed row 21's
  pulia-climb residue (run 427); missions-check reconfirmed 401/0/1 (run 428).
- NEWEST, UNVERIFIED IN BROWSER (runs ~417-422): loading-screen fix, travel-switch,
  tractor driver+wheel-spin, bazaar cream-cap, vehicleEscape.js+groundFeel.js (0
  frozen starts in sweep). Sim-checked only, SwiftShader crashes on press - GPU-only.
- 14 glancing-dip WARN (bazaar-stuck-sweep): open, non-blocking, needs a faster
  repro (--quick times out >110s here). Don't re-run inline (A6).
- BACKLOG [ACTIVE] all gated: real-browser/GPU, CC0 network, her taste call, or
  shops-worker scope. GAME_COMPLETE.md says game is done. landLayout.js stays
  [PAUSED-MAP]. public/assets ~195MB vs 90MB cap - pre-existing. "load lane"/
  "missions lane" sessions have NO repo push access - unowned, flagged 5 Dec.
- BUG_BASH: 23/25 rows FIXED-UNSEEN or PASS; row 9 (line through signboards) OPEN,
  cause not found, needs her screenshot, is shops-worker scope (signPaint.js) -
  left alone; row 10 (bicycle freeze) IN PROGRESS, her exact lane still not
  reproduced - don't flip to FIXED-UNSEEN on generic sweep evidence alone.
## Next items
1. Travel-switch/loading-screen/tractor-driver/ground-feel/cycle-sweep need her
   real-GPU verdict (review-link pattern). Don't rework blind.
2. 14 glancing-dip WARN: needs a faster repro first (above).
3. BUG_BASH #9 (line through signboards) and #7 (gas godown stock) look like
   shops-worker scope - left alone.
4. If "load lane"/"missions lane" get push access or deleted, read their work
   first / stop flagging them.
5. src/canal.js (old-layout pulia/bridge, CANAL_DX=786) builds unconditionally in
   main.js, not gated by isNewLayout(), alongside kit/landCanal.js's new-layout
   canal (X~824) - two canals may coexist live. Map/layout territory (5a-MAP),
   flagging only.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci). Headless
  browser loads fine; post-Play/long-ride, full-build browser steps, and the
  cycle/bazaar-sweep tools miss a run's time budget on software-GL CPU - container
  limit, not the diff.
