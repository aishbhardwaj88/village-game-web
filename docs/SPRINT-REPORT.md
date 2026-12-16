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
- Open GitHub, then Actions, then "Deploy to GitHub Pages", and press **Run workflow** on main.
- Then play: https://aishbhardwaj88.github.io/village-game-web/

## Next (batch 2, already started)
- More frame-rate work on the route: shaders compiling and textures uploading in the first 40 s.
- Load time: the bystanders and other big early models.
- Free roam after the story: side jobs easy to find.
