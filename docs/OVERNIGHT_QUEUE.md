# Overnight queue, 4 Dec 2026 (her deadline: finish by 9 a.m., latest 12 noon)
Rule: finish one task, start the next. Max 3 agents at once. Haiku simple, Sonnet default, Opus hard only. Push after each green batch. No waiting on her.

## Done and pushed (live)
shop stock by trade, dhaba furniture, sparse plants, 4.8k posters + one flag, vehicle shadow seat + passengers, keeper outfits, stalls spread, shirt stains, player bike rider + shadow, off-white shop interiors, whites cap on shop people, medicine packs, animal shortlist, MISSING_ASSETS.md

## In flight
- Second live pass (shader errors, player bike, shop whites, halwai, dhaba, flag, ?zones=1 ground)

## Queue in order (take the next one the moment a slot frees)
0. (DONE, unpushed, waiting for her word) POSTERS v2 (her order, tmp/order/POSTERS-ORDER.md): measure first, 58 final cutouts, painted vs pasted sizes, five slogans 6+ times, 25 thief wanted posters. DO NOT PUSH: work on local branch posters-v2 in a worktree, commit locally only, tell her in the morning.
1. Fix anything the live pass shows (roll back a commit if a shader cap breaks shops or people).
2. Ground zones: live pass saw sandy-orange verges at the gate with ?zones=1, a look call. Left OFF; her verdict in NEEDS_YOU.
3. Performance: measure draw calls and triangles (live read 244-449 calls, 1.75-2.08M tris vs caps 150 and 400k). Find the top 5 costs, cut by merging/instancing/LOD, report numbers. Never thin detail silently.
4. Electric poles and wires along lanes (MISSING_ASSETS #5), instanced, off roads.
5. Marigold, rose, tulsi plants (check downloaded sets), sparse rules in tmp/order/plants-rules.txt.
6. DONE (unpushed until perf and repaint land): bus and train placed, look verdict in NEEDS_YOU.
7. Real trees: BLOCKED, neem and peepal files missing (see NEEDS_YOU). Skip until she downloads them.
8. Hero shops not covered by shop-trade-check (Gupta, Sharma tea, Halwai, dairy, chemist, ration in main.js and farmSites.js): contents match name, off-white, people.
9. Loaded tractor trolley and bullock cart variants (wheat, hay, cane).
10. School desks/benches/blackboard, kitchen chulha/utensils, road signs, birds (pigeon CC BY: kenchoo, one credit line).
11. Apply her animal picks when she sends them.
12. Seated keeper at dhaba/tea stall benches (not done), vendor trade ids in vendors*.js.
13. Far signage boards from earlier chats, hard refresh/black screen after Continue/?debug items.
14. Morning report: what changed, before/after, agents list (model, effort, why), what is unverified.

## Her decisions (4 Dec, answered)
- Bus and train: YES, both (agent running)
- Real mango/neem/peepal trees: YES, but keep load time low (agent running, budget 6 MB, 60k tris, 6 draw calls)
- Brand-risk vehicles (Tata, Eicher, Yamaha, Vespa etc): REPAINT, then place (queue item: remove logos/brand colours, then place)

## Known unverified
Nothing but the first live pass seen. regression-check.js times out in container (software GL), not a real failure.

## 4 Dec daytime order from her (screenshots, 11.35 pm to 11.41 pm). Do not wait on her.
P1 People: (a) white streaks and cut-looking holes on clothes (many models), (b) legs together hop instead of a walk, (c) standing people must show idle motion (kids group stands frozen), (d) steps too short, (e) no kids near the train station, (f) one page showing ALL 3D models in one place from all angles (she reviews before the game resumes).
P2 Vehicles: (a) vehicles drive over the Amrai Khera square (tractor, bike, auto), they must go round it, (b) vehicles intersect each other (bus inside a small truck), (c) shadow on EVERY vehicle, (d) always some vehicles moving at the petrol pump, (e) cycle must feel a rough road when on the rough lane.
P3 Roads and nature: (a) one consistent straight highway, no zigzag, the village road starts after it, (b) remove the green patch under the Welcome to Amrai Kheda gate that blocks the black village road, (c) remove the bad tree model seen in many places, (d) lotus and lilies denser in the pond, (e) plants, flowers and pots outside more houses.
P4 Player: the cycle rider must be the character she picks at the start (girl or man), not a fixed man. Posters: more of them. Fatak: place the railway gate (downloaded) wherever the train line crosses a street.
