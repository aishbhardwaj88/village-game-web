# State - rewritten every run, max 40 lines
Last updated: 7 Dec, run 426. gh still Bash-denied, polyhaven/ambientcg still
proxy-403 (reconfirmed run 422, not re-checked since - repeat-audit note below).
LOOKS LIST 1-8 settled ~run 140, not re-audited. Temple/sabzi decided 2 Dec; moved
places packed-driven; load cut is her look call. deploy.yml is workflow_dispatch
only (her 8 Dec order) - no auto-CI to confirm anymore, don't phrase as pending.
## Current state
- Since run 424, an earlier/parallel firing landed real work with no handoff/STATE
  entry (commits 360e552, 9e87c3b, 6d45793): src/vehicleEscape.js guaranteed
  free-spot glide + new tools/village-cycle-sweep(-live/-capture).mjs; BUG_BASH row
  10 kept IN PROGRESS (her exact freeze lane still not reproduced - don't flip to
  FIXED-UNSEEN on generic sweep evidence alone) and rows 21-25 filled in.
- Run 426: fixed BUG_BASH #1 (banana) for real - tools/placed-props-new-check.mjs
  still required >=8 banana_plant/banana_tree rows and its --write path still
  generated them (her 8 Dec order: remove everywhere); check now requires exactly
  0, generator code removed. FAIL count 9 -> 8 (remaining 8 = pre-existing
  pot-quota items, already flagged, left failing on purpose). build:unchecked +
  3 instant checks pass; licence-audit --check still fails (pre-existing).
- NEWEST, UNVERIFIED IN BROWSER: loading-screen fix, travel-switch, tractor
  driver+wheel-spin, bazaar cream-cap, vehicleEscape.js+groundFeel.js (0 frozen
  starts). Sim-checked only, SwiftShader crashes on press - GPU-only to confirm.
- 14 glancing-dip WARN (bazaar-stuck-sweep): open, non-blocking, needs a faster
  repro (run 424: --quick times out >110s here). Don't re-run the sweep inline (A6).
- BACKLOG [ACTIVE] all gated: real-browser/GPU, CC0 network, her taste call, or
  shops-worker scope. GAME_COMPLETE.md says game is done. landLayout.js stays
  [PAUSED-MAP]. public/assets ~195MB vs 90MB cap - pre-existing. "load lane"/
  "missions lane" sessions have NO repo push access - unowned, flagged 5 Dec.
## Next items
1. Travel-switch/loading-screen/tractor-driver/ground-feel/cycle-sweep need her
   real-GPU verdict (review-link pattern). Don't rework blind.
2. 14 glancing-dip WARN: needs a faster repro first (above).
3. BUG_BASH #9 (line through signboards) and #7 (gas godown stock) look like
   shops-worker scope - left alone.
4. If "load lane"/"missions lane" get push access or deleted, read their work
   first / stop flagging them.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci). Headless
  browser loads fine; post-Play/long-ride, full-build browser steps, and the
  cycle/bazaar-sweep tools all miss a run's time budget on software-GL CPU -
  container limit, not the diff.
