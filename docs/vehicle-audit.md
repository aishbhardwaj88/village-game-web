# Vehicle intersection audit

Art director's order (5 Dec): no vehicle may ever overlap a person, animal, building, wall, plant, tree, prop, pole or another vehicle.
This is an AUDIT tool only. It finds and explains; it fixes nothing and no threshold is loosened.

## Run

```
node tools/vehicle-intersection-audit.mjs          # full: 300 s sim x 3 seeds per kind, about 15 s of wall time
node tools/vehicle-intersection-audit.mjs --quick  # 90 s sim
```

Pure node, no browser, no build needed. Writes the full output to `tmp/vehicle-audit.txt` (gitignored). Exit code 1 on any FAIL.

## How to read it (6 Dec rewrite)

- Header lines say what is REAL, MIRRORED or STAND-IN. REAL: `crowd.step` (walkers), `animals.js` cattle herd and dog pack `update` (roamers), `yieldCore`, `agents`, `createTrafficCore`, `createPetrolCore`. MIRRORED: `cyclistEvents2.js brakeForAgents` (cannot load in node) and the petrol wiring of `roamingTraffic.update` (read from the source text of main each run, so the audit follows whatever is on main). STAND-IN: goat herd, crossing cattle, hens (`roadEvents.js`), the player cycle (`main.js`).
- The scripted tractor has no walker hold of its own: `cyclistEvents2.js` only brakes and registers 5 circles in `agents`. The walker side is `crowd.js loadAgentVehicles`, which the real walkers now run (nothing is mirrored for it).
- Determinism: fixed seeds 1 2 3, fixed step 0.05 s, a sim clock replaces `performance.now()`, the `window.__traffic.vehicles` list is fed like the game feeds it. The header prints a hash of the source files; two runs with the same hash give a byte-identical `tmp/vehicle-audit.txt`.
- MATRIX = ORDINARY behaviour only: static sweep, real walkers (crossing, seated, along the verge both ways), real roaming cattle and dogs, stand-in herds, vehicle vs vehicle. Cell text: `FAIL(violations, worst overlap or gap in m)`.
- SUDDEN section = adversarial, kept out of the matrix: step-out 2 m ahead, dog / cat / monkey dart, a walker already walking in the lane. Each episode is judged by physics: stop distance v*v/14 (max brake 7 m/s2, no reaction time) against the free nose gap when the agent entered the corridor. Three outcomes: UNAVOIDABLE (stop distance > gap, or the vehicle was standing and the scripted walker walked into it), AVOIDABLE-FAIL (a stop was possible, a code fault).
- FINAL VERDICT: 1 ordinary FAIL cells (must be zero before the art director tests), 2 sudden unavoidable (listed with stop vs gap), 3 sudden avoidable (must be zero), 4 NOT-COVERED with the reason. Exit code 1 on 1 or 3; unavoidable alone does not fail the exit code.
- No threshold was changed. The only new rule is the physical one above.

## What it does

- A static sweep: every lane of the real lane graph (both directions, connectors included) x every kind's true oriented body box (the 6.5 m rig also at +-psiMax swing), every 0.5 m, against houses, shops, compound walls, tree trunks, props and poles, parked vehicles and carts, raised no-vehicle zones. Margin 0.1 m. The petrol-pump route and the scripted tractor's highway line are swept the same way.
- A dynamic run per kind and seed on the real `createTrafficCore` / `createPetrolCore`, the real agents registry and `yieldCore`: 14 event types (person crossing, 2 m step-out, seated, walking along the road both ways, dog dart, cattle crossing / standing, cat dash, goats, hens, monkey, player cycle). True body boxes (not registry circles), violation = overlap or gap under 0.2 m.
- A crowded mixed population (all kinds, roaming + pump loop wired as `roamingTraffic.update` does), the scripted overtaking tractor against roaming vehicles, and the player cycle's `softCap` rule.
- A registry coverage list (grep): which movers never write to `src/agents.js`.
- The matrix (rows = movers, columns = obstacle types), then findings with the likely cause as file:line.

## Matrix result (5 Dec, first run, OLD stand-in version, kept for history)

FAIL, exit 1. Summary (cell text: violations, worst overlap or gap in m, `unreg xN` = N unregistered mover sources):

- Every roaming kind: FAIL on person, dog, cattle, cat/goat/hen (the roadEvents goat herd, cattle and dogs, and the cyclist kid never write to the registry), FAIL on other vehicle (petrol-loop pairs, parked carts on lane centres).
- Old tractor rig: also FAIL on building, wall, prop (it can route onto lanes narrower than 4.4 m, only its spawn is gated).
- Scripted tractor: FAIL on person and other vehicle (roaming vehicles and the tractor cannot see each other).
- Player cycle: FAIL on every agent type (softCap is soft by design, never a stop).
- Trees, monkeys, raised zones: PASS for the roaming kinds. Player tractor / cart and the player's static collisions: NOT-COVERED (runtime colliders, see the NOTES section of the output).

Not covered, said plainly: place-model interior colliders, parked scooters / jeep / ice-cream carts / bus / train, ambient Points figures, railway crossing barrier arms, player tractor / cart. The scripted tractor's `brakeForAgents` is mirrored, not the live function (that module cannot load in node).

Note: the first run also found `src/roamingTraffic.js` without a `STEER` table (another lane was editing it); the tool falls back to a 0.2 rad rig swing in that case and prints which it used.
