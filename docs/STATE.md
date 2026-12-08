# State - rewritten every run, max 40 lines
Last updated: 8 Dec, run 443 (no-op, npm ci; missions-check 401/0/1 + build:unchecked
clean, same as run 442). gh still Bash-denied, CC0 sites proxy-403 (unchanged, A6).
LOOKS LIST 1-8 settled ~run 140. Temple/sabzi decided 2 Dec; moved places
packed-driven; load cut is her call. deploy.yml is workflow_dispatch only (8 Dec
order), no auto-CI to confirm.
## Current state
- Run 443 re-read BACKLOG.md [ACTIVE] list in full: every item gated on
  real-browser/GPU, CC0 network, or her taste call - none unblocked. Checked remote
  branches: other lanes (s7-missions-check-fix, s7-push-test, s7-regression-new-
  layout, s7-village-gaps-sweep, wip/kinematic-steering) exist but merging/reviewing
  them is not this loop's call without her say-so - left alone.
- Run 441 checked placed-props-new-check.mjs (one of the 8-Dec "decide yourself?"
  asks, pot quota): confirmed non-blocking (exit 0 at FAIL count 8, same as run 426),
  so parking it for her is safe. Left both pot-quota and plant-floor asks as-is -
  same-day, full context already given, no new info to act on.
- Runs 429-443 (8 Dec): no-op, same HEAD each time (fresh container -> npm ci).
  Run 434 confirmed her 8 Dec her-list (NEEDS_YOU line 155, 9 items) fully committed
  (dd8eef3/046202d/8d93d2e/056db90/d6c1132/360e552/8da8561) - awaits her verdict only.
  Runs 426-428 fixed BUG_BASH #1 (banana) and row 21 pulia-climb residue. Run 437
  re-read BACKLOG.md in full: every [ACTIVE] item gated on real-browser/GPU, CC0
  network, or her taste call - none unblocked.
- NEWEST, UNVERIFIED IN BROWSER (runs ~417-422): loading-screen fix, travel-switch,
  tractor driver+wheel-spin, bazaar cream-cap, vehicleEscape.js+groundFeel.js (0
  frozen starts in sweep). Sim-checked only, SwiftShader crashes on press - GPU-only.
- 14 glancing-dip WARN (bazaar-stuck-sweep): open, non-blocking, needs a faster
  repro (--quick times out >110s here). Don't re-run inline (A6).
- BACKLOG [ACTIVE] all gated: real-browser/GPU, CC0 network, her taste, or
  shops-worker scope. GAME_COMPLETE.md says game is done. landLayout.js
  [PAUSED-MAP]. public/assets ~195MB vs 90MB cap - pre-existing. "load lane"/
  "missions lane" sessions have NO repo push access - unowned, flagged 5 Dec.
- BUG_BASH: 23/25 rows FIXED-UNSEEN or PASS; row 9 (signboard line) OPEN, shops-
  worker scope, left alone; row 10 (bicycle freeze) IN PROGRESS, her exact lane
  not reproduced - don't flip to FIXED-UNSEEN on generic sweep evidence alone.
## Next items
1. Travel-switch/loading-screen/tractor-driver/ground-feel/cycle-sweep need her
   real-GPU verdict (review-link pattern). Don't rework blind.
2. 14 glancing-dip WARN: needs a faster repro first (above).
3. BUG_BASH #9/#7 look like shops-worker scope - left alone.
4. If "load lane"/"missions lane" get push access or deleted, read their work first.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci). Full-build
  browser steps/cycle-sweep tools miss the time budget on software-GL CPU -
  container limit, not the diff.
