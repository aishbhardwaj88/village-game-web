# State - rewritten every run, max 40 lines
Last updated: 7 Dec, run 411 (no-op, 23rd straight since run ~389). gh still
Bash-permission-denied; polyhaven/ambientcg still proxy-403. LOOKS LIST 1-8 settled
~run 140, not re-audited this run. Temple/sabzi decided 2 Dec; moved places
packed-driven; load cut is her look call.
## Current state
- NEW, UNVERIFIED IN BROWSER: tractor/bicycle travel-switch icons (run 367) -
  her verdict (NEEDS_YOU.md) is the only open item. Second-loading-screen fix
  (f88b231) real but unverified (crashes 2/2 here, runs 365-366) - real-GPU only.
- LOOKS LIST (1-8, scheduled task's stale 24 Nov prompt) settled since run
  ~140, re-confirmed dozens of times - don't re-pick, don't re-audit.
- BACKLOG.md [ACTIVE] items all still need real-browser work, CC0 network,
  her taste call, or shops-worker cross-scope. GAME_COMPLETE.md says game is
  done. landLayout.js loadLandMap() stays [PAUSED-MAP] - don't re-open.
- public/assets ~195MB vs 90MB cap (characters, parked) - pre-existing.
  "load lane"/"missions lane" sessions have NO repo/gh access - unowned,
  flagged to her 5 Dec, still open.
## Next items
1. Travel-switch review link already sent (run 367); if she wants changes,
   rework that live item, don't re-build it blind (5a1).
2. Second-loading-screen: crashes 2/2 on post-Continue render here - don't
   retry again, same known limit as A7. Only a real-GPU session closes it.
3. If she gives Q1's repro, or "load lane"/"missions lane" start committing
   again, read their recent work first.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci; HEAD
  detached + stale local main -> fetch+checkout -B) - routine, not a finding.
  Headless browser loads fine, 0 errors; post-Play/long-ride steps die on
  software-GL CPU. `gh` Bash-permission-denied again run 409 - CI unconfirmable.
  `npm run build` (full) fails at step 1 (licence-audit, pre-existing).
- Run 409 live re-check: polyhaven.com/ambientcg.com both unreachable (curl
  exit 56, proxy-level CONNECT 403), `gh run list` still Bash-permission-denied
  - no change since run 389/393/395/396/398/401/403/404/405/406/407/408.
- Meta-escalation (NEEDS_YOU, since 1 Dec, pushed runs ~140/220): same 3
  blockers persist (~290+ no-op runs since run ~140). Run 393 sent her a real
  PushNotification asking her to flip the 2 Claude.ai Capabilities settings
  (network allowlist, GitHub access) or tell the loop to slow down. Still no
  reply/commit/settings change from her as of run 409 - don't re-push the
  notification again until that changes; re-checking live each run stays
  cheap and fine, repeating the notification itself is not.
