# Sprint, 16-17 Dec 2026 (her call: 1.5 days, Claude Code works overnight)

Goal: a stranger can play the paper round start to end in under 25 minutes on a normal laptop or phone,
smoothly, with no console errors, and then keep roaming. Ship on the evening of 17 Dec.

Already done (do not redo): paper round is the only story path (8 errands hidden, ?story=errands), Medium quality
is the web default, character models gzipped, 9 new signboards, rings checked (docs/paper-check-14dec.md).

## Work list, in this order
1. **Stutter on the route.** Ride the paper route in code order; find what loads or builds while riding (characters,
   zones, colliders) and spread or defer it. Measure before and after with tools/load-time-test.mjs where possible.
2. **Main-path errors.** Title -> paper round -> end card -> free roam: zero console errors and no stuck state.
3. **Feedback on every action (juice).** Throw: a short sound and a small flash/burst where the paper lands.
   Meeting: a short chime. Delivered counter pops. Use sounds and effects already in the repo first.
4. **One signature moment at the end:** Maa's line, then a short end card, then "keep roaming". Text only, no new art.
5. **Capsule people:** none visible on the paper route. Hide them (do not replace them with new art).
6. **Free roam after the story:** the existing side jobs and Continue roaming work and are easy to find.
7. **Size:** run check-budget; cut only what has no visible change. Report the remaining excess as a number.
8. **Option B skins** (branch option-b-skins, look approved 9 Dec): merge only if a real-browser test shows the 10 main
   characters load and look right. Otherwise leave parked.

## Not allowed in this sprint
- New places, moving anything on the map, material or texture changes, faces, Tripo, new characters.
- Any item marked GATED-HER or PAUSED-MAP. New validators. Scheduled no-op runs.
- Pushing to main or deploying. Work on branch `sprint-16dec` and push only there.

## Done means
- Paper round completable with real input, start to end.
- No bad stutter on the route at Medium quality.
- Zero capsules on the route, zero console errors on the main path.
- A morning report in docs/SPRINT-REPORT.md (see AUTONOMY.md).
