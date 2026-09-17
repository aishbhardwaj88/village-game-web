# Handoff log

Two-line status written after every 3rd completed queue item, so an interrupted run
can resume without re-reading the whole session. Newest entry at the top.

---

**2026-09-17, item 6 (texture format) + a bug fix, from a second concurrent session:**
This was a separate background job running alongside the one below — see
`docs/parked.md`'s "Two background sessions on this repo at once" entry for the full
story. Fixed a real bug in `main`'s `tools/screenshot.js` (vehicle framing shots showed
the player capsule, not the vehicle — branch `screenshot-camera-fix`, commit `4abd9d9`).
Did item 6 as a texture-format swap only, not deferred loading — JPG→WebP on all 8
texture sets, 8.34MB→5.22MB total (branch `item6-webp-textures`, commit `ecd9b65`,
stacked on the fix above). **Neither branch is merged into `main` yet** — this session
can't push (denied) or safely touch the shared checkout while the other session may
still be active; both are fast-forward-clean from `main` as of `803284c` and ready for
`git merge item6-webp-textures` whenever a session with normal access is free. Items 1-6
are otherwise complete per the entry below. Next: item 7 — exact scope unknown to this
session (no access to the original 13-item list beyond what's referenced here).

---

**2026-09-17, after queue items 4-5:** Item 4 (vehicle feel) verified numerically +
visually, no code changes needed (physics was already tuned during items 1-3). Item 5
(mobile perf: pixel ratio/shadow map/bloom/grain) done, committed (f0a2f41). Next: item
6 (load time / texture streaming).

---

**2026-09-17, after queue items 1-3:** Tractor/trolley/cart/bike rebuilt to LAYOUT.md
specs, trolley attach/detach working (verified via real F-key gameplay flow), committed
(aca4529). Next: item 4 (vehicle feel-pass tuning/verification), then item 5 (mobile
perf).

---

**2026-09-16, before starting the 13-item queue:** Finished the "four playtest fixes"
task (steering, interaction prompt redesign — both committed). Next: old item 4
(ground/wall texture quality) as a bonus fix, then new-queue item 1 (tractor kitbash).
