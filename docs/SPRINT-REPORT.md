# Sprint report, batch 1 (16 Dec 2026)

**Batch 1 is on main. It goes live the moment you press Run workflow (automatic publishing has been off since your 8 Dec order).**

## What was wrong
- **No papers and no Throw button:** a saved game that had finished the old errands skipped the paper round and went straight to free roam. So there were no papers and no Throw button.
- **Slow load:** a first visit on a phone connection took about 40 s and 41 MB before Play.

## What landed
- **Paper round starts properly:** old saves now begin the paper round. The Chowkidar's meeting starts from 5 m (it was 3.6 m). After him, a message says "You have 21 papers" and explains how to throw.
- **Throw button:** it only shows when a paper is due, with "21 left" counting down. On a phone it sits beside the map, so it no longer covers the map or the cycle button.
- **Feel:** a flick sound on the throw, a thump and a ding plus a small widening ring where a paper lands, a two-note chime on every meeting, and the counter pops.
- **Faster first load:** far-away models and late extras now load after the title. First visit on 4G: about 40 s to about 33 s, 8 MB less before Play. The opening view looks the same (checked side by side).
- **Lighter skins:** the 10 main characters use the lighter skins whose look you approved on 9 Dec, 6.6 MB less. The Chowkidar's skin is 2048 instead of 4096, 0.65 MB less, and looks the same at the gate.
- **Smoother ride:** the game no longer checks every new shader on the spot, and ground-settling is capped per frame. About 2 more frames a second on the route, with fewer freezes.
- **Bug fixed:** an error that fired about 1000 times on one ride (part of the collision code) is gone.

## Checked
- **Full play-through:** all 28 stops in order with real keys, then the end card and Keep roaming. Zero errors.
- **Phone layout:** Throw by tap works, and the button is clear of the controls.
- **Capsule people:** none at any stop on the route.
- **Full checks:** every check that fails also fails the same way on the old live game. Nothing new broke. The old regression check still walks the hidden errands, so it hangs; the play-through replaces it.

## Needs a real device (yours)
- Ride the route on your phone and computer. Look for papers landing, the chime, and how smooth it feels.

## What you do
- Publishing is only yours (your rule, 16 Dec). When you want it live: GitHub, then Actions, then "Deploy to GitHub Pages", then **Run workflow** on main.

## Next (batch 2, already started)
- More frame-rate work on the route: shaders compiling and textures uploading in the first 40 s.
- Load time: the bystanders and other big early models.
- Free roam after the story: side jobs easy to find.

---

# Batch 2 (17 Dec): free roam, smoother riding, lighter load

## What landed
- **Side jobs:** all 10 pass end to end (pump, ration, kulfi, milk, kanche, gilli, chakki, trolley gate, kite, mango). The two that "failed" were broken tests: the test never picked a character, so the game never started, and it looked for the trolley gate at its old map spot. The game itself was fine.
- **Smoother riding:** a 60 s ride on the route now runs at about 40 fps (was 33), with about 18 freezes over 0.1 s a minute (was about 70).
  - The game kept throwing away house shaders and building them again: 374 builds in 40 s, only 117 different. Now they are kept.
  - Every woman passer-by redid her face setup (about 80 measurements). Now it is done once per body type.
  - Every man passer-by refitted his moustache and towel. Now each look is fitted once.
  - Settling props onto the ground ran as one long step per place (about 0.16 s). It is now split into small pieces.
- **Lighter first load:** road traffic (3.7 MB) downloads once the title is ready, not in the race for it. First visit on 4G: about 31 s (33 s after batch 1, 40 s on the live game).

## Checked
- Full play-through: all 28 stops, end card, free roam, zero errors.
- Side jobs: 10 of 10, zero errors.
- Phone layout: Throw by tap works, clear of the controls.
- People and animals stand where they did before: the same 31 small foot gaps on the old and new build (an old issue, not new).

## Not changed, noted
- About 20 small freezes a minute remain: drawing the frame itself, first-time character texture uploads, and the camera's wall check. These are spread out, no single cause.

---

# Batch 3 (17 Dec): the whole game tested like a player

## Tested, all passing with zero errors
- **Save and Continue:** closed the game at stop 10 of the paper round and pressed Continue. It came back at stop 10, in the same spot, with the right papers left, then finished all 28 stops.
- **Phone:** the full play-through by touch (tap Throw, tap to read) on a phone held sideways, a phone held upright, and a tablet.
- **Every button:** title (Controls, Settings), pause (Resume, Notebook, Visit place, Tasks, Map on/off, Quality, Controls, Credits, Restart), mute, cycle. Desktop and phone.
- **Side jobs:** 10 of 10.
- **A 6-minute tour of the whole village, twice:** 40 to 60 fps, no errors.

## Fixed
- **Phone upright, end of the story:** the tap that closed Maa's last line also pressed "Continue roaming" underneath, so the "all done" card was skipped. The card now ignores taps for half a second.
- **Tasks list:** it showed the 8 old hidden errands as "Locked - finish mission 0 first". It now shows "1. The paper round" with what to do now, then the side jobs.
- **See-through panels:** the pause menu's text showed through the Tasks and Visit panels. Those panels are now solid.

## Looked at, not a player problem today
- **Collision check (18 old failures):** 6 are the hidden errands' child route. The rest are things you can pass through by design or stop on safely: the canal's concrete ledge (you stop on it, you do not fall in), field bunds, the rail gate arms, goats and buffalo.

## Risk to know about: memory on phones
- The game uses about 1.1 GB of memory at the start and about 1.4 to 2 GB after touring the whole village. The live game is the same; this is not new.
- A computer handles it. An older or smaller phone, especially an iPhone, may close the page after a long ride.
- Fixed part of it tonight: ground-settling kept about 50 MB of working data for the whole session. It is now freed when each place is done. Start memory went from about 1.1 GB to about 1.0 GB, and after the tour from about 1.4 to 1.3 GB.
- About half of what is left is the shapes of the places, kept twice: once for drawing and once for collisions. Fixing that is a bigger job (a day or more). I have not started it without you.
- **Best test:** play 10 minutes on your spare phone and tell me if the page reloads by itself.

## Long checks, compared with the old live game
- Map checker, slot tests and collision test fail in exactly the same places as before. Nothing new broke, and the collision test has one fewer failure.
- Feet check: the same 31 small gaps as before.
