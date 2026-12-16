I changed nothing. **The game is most likely heavy because of 10 people models and graphics settings turned up to maximum.** PROVEN means I saw it in your files or project records. GUESSED means it's my estimate.

## 1. What it is, how to run it, how big
- **Built with:** plain JavaScript, three.js (3D), postprocessing (visual effects) and Vite (builder). PROVEN
- **To run it:** normally `npm install`, then `npm run dev`. It won't run on this Mac as it is, because the `node_modules` link points to a folder that isn't there. PROVEN
- **Online:** it should be at https://aishbhardwaj88.github.io/village-game-web/ (I didn't open it).
- **Project folder:** 39 GB. PROVEN. Players download none of the extras:
  - scratch files 15 GB
  - screenshots and docs 9.8 GB
  - downloaded 3D models 6.8 GB
  - about 90 old build folders, roughly 4 GB
  - character source files 1.7 GB
- **Built game:** the copy on your Mac is 46 MB, but it's old (10 Nov). PROVEN
  - A 21 Nov record says 120 MB, against your project's own limit of 90 MB.
  - Today's is probably 80–120 MB. GUESSED

## 2. The 10 biggest files players get
These are the source sizes; the build packs them down somewhat.

| Person | Size |
|---|---|
| Didi (parlour) | 9.1 MB |
| Dada | 8.5 MB |
| Maa | 8.4 MB |
| Pitaji | 8.1 MB |
| Sarpanch | 8.0 MB |
| Postman | 7.8 MB |
| Sister | 7.8 MB |
| Brother | 7.7 MB |
| Dadi | 7.4 MB |
| Teacher | 6.8 MB |

- **All 10 can shrink.** Each has a very large "skin" picture (4096 pixels wide). PROVEN
- At your camera distance you probably won't see the difference. GUESSED
- **Next biggest:** school 2.6 MB, gurukul, house, bazaar and dairy about 1.1–1.5 MB each, main code 1 MB. These are fine.
- **Sound (3 MB) and surface textures (4.5 MB)** are fine. There's no video.

## 3. Loaded before it's needed
- **People within 90 m download right after you press Play.** PROVEN. That's probably most of the family at once. GUESSED
- **The new map's data (0.76 MB, about 0.12 MB compressed) loads at startup**, although the new map is switched off. PROVEN
- The people no longer load before Play; that was already fixed. PROVEN

## 4. Work done every frame
- **Sharpness is up to 2x and shadows are at 4096 over a wide area.** PROVEN. Your project rules say 1.5x and 2048.
- **Real sun shadows are on.** PROVEN. Your notes say they add 20–85 drawing jobs per view, and one view was already at 147 of 150 without them.
- **Every 4 seconds the game rescans the whole village** to keep people and objects standing on the ground, even when paused. PROVEN. It may cause a regular stutter. GUESSED
- **Small timers and effects** (sound, smoke, haze) look harmless. GUESSED

## 5. Unused or leftover
- **Libraries:** only two ship with the game, and both are used. PROVEN
- **Two maps live side by side** (old one on, new one hidden). PROVEN
- **Material sample panels (about 1.4 MB)** are uploaded with the game, but I found nothing in the game that loads them. GUESSED unused
- **A few unused code files** don't reach players, so removing them won't speed anything up.

## 6. Cut plan

| Rank | Fix | Likely gain | Risk |
|---|---|---|---|
| 1 | Use the light version of the 10 people (a one-line build setting) | 30–55 MB less download, about 700 MB less graphics memory once all are loaded. GUESSED | Low to break. Faces may look softer, so compare one first |
| 2 | Sharpness to 1.5x, shadows to 2048 over a smaller area | 44% fewer screen pixels on a sharp screen, 75% fewer shadow pixels (PROVEN arithmetic). Smoother play (GUESSED) | Low. Slightly softer picture, shorter shadows |
| 3 | Rescan only when something new appears | Removes a possible stutter. GUESSED | Medium. People or pots could sink or float |
| 4 | Load people only when closer (about 45 m instead of 90) | Less downloading right after Play. GUESSED | Medium. People may pop into view |
| 5 | Load the new map's data only when the new map is on | About 0.12 MB less at startup. PROVEN size, small speed gain | Low to medium |

**Try this now, with no changes:** open the pause menu and choose **Medium** quality. If it feels much better, fix 2 is worth doing.

Fixes 1 and 2 undo part of the 22 Nov "full quality first" choice and change how the game looks, so they're your call.

## Not checked
- I didn't run, build or play the game, so I have no frame rate or load time of my own.
- I didn't test on a phone or look at the live site.
- The speed records I used are from 10–21 Nov, on a test machine without a graphics chip.
- I didn't check whether people are ever cleared from memory once loaded.

Do you approve me making changes for any of fixes 1–5 (for example, "1 and 2"), starting with a side-by-side face picture for fix 1?

LINK: not yet. YOU: tell me which of fixes 1–5 to do. NEXT: wait for your approval, as you asked, then do only the approved fixes.
