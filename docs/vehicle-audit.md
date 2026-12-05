# Vehicle intersection audit

Art director's order (5 Dec): no vehicle may ever overlap a person, animal, building, wall, plant, tree, prop, pole or another vehicle.
This is an AUDIT tool only. It finds and explains; it fixes nothing and no threshold is loosened.

## Run

```
node tools/vehicle-intersection-audit.mjs          # full: 300 s sim x 3 seeds per kind, about 15 s of wall time
node tools/vehicle-intersection-audit.mjs --quick  # 90 s sim
```

Pure node, no browser, no build needed. Writes the full output to `tmp/vehicle-audit.txt` (gitignored). Exit code 1 on any FAIL.

## What it does

- A static sweep: every lane of the real lane graph (both directions, connectors included) x every kind's true oriented body box (the 6.5 m rig also at +-psiMax swing), every 0.5 m, against houses, shops, compound walls, tree trunks, props and poles, parked vehicles and carts, raised no-vehicle zones. Margin 0.1 m. The petrol-pump route and the scripted tractor's highway line are swept the same way.
- A dynamic run per kind and seed on the real `createTrafficCore` / `createPetrolCore`, the real agents registry and `yieldCore`: 14 event types (person crossing, 2 m step-out, seated, walking along the road both ways, dog dart, cattle crossing / standing, cat dash, goats, hens, monkey, player cycle). True body boxes (not registry circles), violation = overlap or gap under 0.2 m.
- A crowded mixed population (all kinds, roaming + pump loop wired as `roamingTraffic.update` does), the scripted overtaking tractor against roaming vehicles, and the player cycle's `softCap` rule.
- A registry coverage list (grep): which movers never write to `src/agents.js`.
- The matrix (rows = movers, columns = obstacle types), then findings with the likely cause as file:line.

## Matrix result (5 Dec, first run, full)

FAIL, exit 1. Summary (cell text: violations, worst overlap or gap in m, `unreg xN` = N unregistered mover sources):

- Every roaming kind: FAIL on person, dog, cattle, cat/goat/hen (the roadEvents goat herd, cattle and dogs, and the cyclist kid never write to the registry), FAIL on other vehicle (petrol-loop pairs, parked carts on lane centres).
- Old tractor rig: also FAIL on building, wall, prop (it can route onto lanes narrower than 4.4 m, only its spawn is gated).
- Scripted tractor: FAIL on person and other vehicle (roaming vehicles and the tractor cannot see each other).
- Player cycle: FAIL on every agent type (softCap is soft by design, never a stop).
- Trees, monkeys, raised zones: PASS for the roaming kinds. Player tractor / cart and the player's static collisions: NOT-COVERED (runtime colliders, see the NOTES section of the output).

Not covered, said plainly: place-model interior colliders, parked scooters / jeep / ice-cream carts / bus / train, ambient Points figures, railway crossing barrier arms, player tractor / cart. The scripted tractor's `brakeForAgents` is mirrored, not the live function (that module cannot load in node).

Note: the first run also found `src/roamingTraffic.js` without a `STEER` table (another lane was editing it); the tool falls back to a 0.2 rad rig swing in that case and prints which it used.
