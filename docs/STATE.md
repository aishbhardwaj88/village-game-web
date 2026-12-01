# State - rewritten every run, max 40 lines
Last updated: 1 Dec (scheduled run 132). No code change. origin/main at 008b289,
clean checkout. Container was FRESH (no node_modules - ran npm ci). missions-
check 399/0/3 (3 WARN, all by-design per missions-check.mjs's own doc comment,
not bugs). build:unchecked + check-budget pass; 55 breaches are all characters
(Tripo/char-pipeline's scope) plus before-Play size/time they drive (new-
layout: 13.01 MB before Play/limit 8, Play ready 7.2s/limit 4s - item 7
numbers, cause is character payload). gh denied, CC0 domains 403 (neither
re-tested - no new evidence). LAST_FULL_PASS=3362c4f (outside this container's
shallow history; Tier 2 browser checks still slow - see run 121, unchanged).
## Current state
- Run 121 (carried forward, not re-measured): headless Chromium runs real
  content, checks 1-4 complete; 5/6/9 don't finish in one run's budget (slow
  SwiftShader, not a hang) - don't re-chase without new evidence. Check 4
  FAILed for real: 106/5302 wall-collider cells uncovered near bazaar/new-
  shops (shops worker's scope, flagged not touched).
- Feature-complete against GAME_COMPLETE.md, no regressions found/expected.
- LOOKS LIST (1-8): this run verified EVERY item against real code (earlier
  "all settled" claims only cited 3/7/8 - gap closed, see handoff.md run 131).
  1 wall variety = materials.js MIX_GROUPS/pickMixVariant; 2 chauraha
  buildings = still can't find one in map data or a fresh screenshot, needs
  her building names (NEEDS_YOU.md); 3 haystacks roughness=1; 4/5 doorstep
  plants + street furniture = villageProps.js PLANT_MODELS/MODELS (tagged
  "item 4"/"item 5"); 6 cycle feel = main.js CYCLE_* consts, re-tuned 25 Nov
  after her follow-up playtest; 7 textures-fetched-twice fixed, map-shipped-
  twice SLIMMED at build (vite land-map-slim plugin), rest [PAUSED-MAP]; 8
  school_bell/canal not-a-bug/[PAUSED-MAP]. All genuinely settled or parked.
- [ACTIVE] BACKLOG items, all still gated: lane/NPC-wall/MAP.md look (need a
  real browser), landLayout.js (shops-worker/her-OK to cross scope), GATED-HER
  material freeze, M7 NPC (draw-call headroom this container can't measure).
- handoff.md ~1480 lines, overdue for A3/A4 archive - deferred (A5: needs a
  real code commit to ride in). NEEDS_YOU.md ~40+ items, unchanged since
  25-27 Nov (via git log).
## Next items
1. Flag check-4's bazaar gap to the shops worker when seen (don't edit it).
2. handoff.md archive pass (A3/A4) - needs a real-commit ride-along.
3. Watch her answer via `git log` on NEEDS_YOU.md; re-test gh/CC0 only on new
   evidence - her answer is the next real unblock.
## Known about this container
- Fresh containers: no node_modules (npm ci), shallow + detached HEAD (fetch/
  repoint). Headless browser works but slow; gh denied every run since 109;
  public/assets is 187MB (characters' scope) vs 56MB cap.
