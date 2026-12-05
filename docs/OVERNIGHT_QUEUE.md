# Overnight bug queue (5 Dec 2026, art director's list; she tests tomorrow)

Rule: fix, then TEST each item in the real game (built-in browser pane on the live build when it works) or by node sim; say plainly what was only node-tested. Tick an item only with named evidence.

## P0 (players will quit)
- [ ] Q1 Hero and cycle get stuck: cycle stops midway; after hitting an object it will not move or turn back; stuck on empty road with nothing near; hero cannot move although vehicles are far (too much padding / no-move zones from the 5 Dec physics work: playerVehicleGuard.js, noVehicle.js, agents.js padding, crowd skirts). Lane A.
- [ ] Q2 Slow or missing loads, game "heavier", stops midway. Measure first. Lane H.
## P1
- [x] Q3 Horizontal ledge in front of many shops cutting the shop name (e.g. Beauty parlour board): remove everywhere. Lane F1. EVIDENCE: gumti kiosk flap awning (propped over the front, hid the board) removed in src/kit/shopsKit.js, stall board moved in front of its roof lip, 5 Dec.
- [x] Q4 White paper-card "tree" above the bangle shop: find and remove it everywhere. Lane F1. EVIDENCE: trees_acaciatree.glb (opaque leaf material M_Leaf11K), 5 placements removed in src/slimZoneYards.js, slim-placement-check PASS, 5 Dec.
- [x] Q5 Electric wires hang at body height: raise above rider head height (>= 5 m over roads). Lane F1. EVIDENCE: src/wireGeom.js + tools/wire-height-check.mjs PASS (arm 6.92, low 6.01, drops 4.60 m, 5.80 over roads, lamp runs 5.53), 5 Dec.
- [ ] Q6 Shadows: vehicles float (shadow detached); every object and building must have a shadow. Lane E.
- [ ] Q7 Villagers turn 180 in place; others walk only 3 to 4 ft and turn back; people repeatedly step in front of the hero. Lane B.
- [ ] Q8 Shopkeepers inside shops need small motion (arranging, counting, fanning). Lane B.
- [ ] Q9 People variety: too many cream shirt + blue pants; add prints, colours, patterns. Lane C.
- [ ] Q10 Dog with cyclist: too far behind, too small, sometimes in front; must run beside or behind with correct gait. Lane D.
- [ ] Q11 Remove cattle, buffalo, cows that are not proper 3D (random shapes, kiddish). Lane G.
- [ ] Q12 Plants must sit within 0.3 m (under 1 ft) of the building wall. Lane G.
