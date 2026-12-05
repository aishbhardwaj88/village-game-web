# Overnight bug queue (5 Dec 2026, art director's list; she tests tomorrow)

Rule: fix, then TEST each item in the real game (built-in browser pane on the live build when it works) or by node sim; say plainly what was only node-tested. Tick an item only with named evidence.

## P0 (players will quit)
- [ ] Q1 Hero and cycle get stuck: cycle stops midway; after hitting an object it will not move or turn back; stuck on empty road with nothing near; hero cannot move although vehicles are far (too much padding / no-move zones from the 5 Dec physics work: playerVehicleGuard.js, noVehicle.js, agents.js padding, crowd skirts). Lane A.
  - 5 Dec Q1 agent (Opus): node fixes in 5cd41e5 (tools/hero-stuck-sim.mjs reproduces and now passes every case). NOT ticked: real-game ride check not done (browser pane device disconnected).
  - PARTIAL FIX (5 Dec, node-tested only, not real-browser): found and fixed one real deadlock in src/playerVehicleGuard.js keepOut() - it pushed the vehicle out of a person/animal/vehicle ONCE, then re-applied the walls ONCE, and if the wall shoved it back into the same overlap it reverted to the exact starting position with no further attempt, so a vehicle genuinely wedged between a wall and a body never escaped (every frame cancelled the last). Now it alternates push/wall up to 3 rounds per frame before the same revert-if-worse safety net, so real separation accumulates instead of cancelling. Verified: tools/player-vehicle-hard-check.mjs still PASS (4890 runs, same numbers as before), tools/player-vehicle-check.mjs still PASS, tools/vehicle-intersection-audit.mjs unchanged (same 11 pre-existing findings with or without this change, confirmed by diffing both ways) - this fix narrows overlap faster, doesn't touch anything the audit measures. Not yet explained: the "stuck on empty road with nothing near" and "vehicles far" variants - those don't fit the wall+body deadlock and need her exact repro (where, which vehicle, what was nearby) or a real-browser walk to chase further. Leaving the box unticked until that's covered and she's ridden it.
- [ ] Q2 Slow or missing loads, game "heavier", stops midway. Measure first. Lane H.
## P1
- [x] Q3 Horizontal ledge in front of many shops cutting the shop name (e.g. Beauty parlour board): remove everywhere. Lane F1. EVIDENCE: gumti kiosk flap awning (propped over the front, hid the board) removed in src/kit/shopsKit.js, stall board moved in front of its roof lip, 5 Dec.
- [x] Q4 White paper-card "tree" above the bangle shop: find and remove it everywhere. Lane F1. EVIDENCE: trees_acaciatree.glb (opaque leaf material M_Leaf11K), 5 placements removed in src/slimZoneYards.js, slim-placement-check PASS, 5 Dec.
- [x] Q5 Electric wires hang at body height: raise above rider head height (>= 5 m over roads). Lane F1. EVIDENCE: src/wireGeom.js + tools/wire-height-check.mjs PASS (arm 6.92, low 6.01, drops 4.60 m, 5.80 over roads, lamp runs 5.53), 5 Dec.
- [ ] Q6 Shadows: vehicles float (shadow detached); every object and building must have a shadow. Lane E.
- [ ] Q7 Villagers turn 180 in place; others walk only 3 to 4 ft and turn back; people repeatedly step in front of the hero. Lane B.
- [ ] Q8 Shopkeepers inside shops need small motion (arranging, counting, fanning). Lane B.
- [x] Q9 People variety: too many cream shirt + blue pants; add prints, colours, patterns. Lane C. DONE 5 Dec (evidence: tools/people-outfit-check.mjs PASS, top combination 1.8%, cream+blue 0.2%, 396 distinct looks, 0 identical neighbours; before: 70% of shop people were generic cream/cream. Contact sheet tmp/people-outfit-contact-sheet.png, look verdict is hers)
- [ ] Q10 Dog with cyclist: too far behind, too small, sometimes in front; must run beside or behind with correct gait. Lane D.
- [ ] Q11 Remove cattle, buffalo, cows that are not proper 3D (random shapes, kiddish). Lane G.
- [ ] Q12 Plants must sit within 0.3 m (under 1 ft) of the building wall. Lane G.
