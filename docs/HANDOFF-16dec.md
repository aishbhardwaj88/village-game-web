# Handoff, 16 Dec 2026: read this first

Written by the claude.ai chat session that built the paper round, for Claude Code on Aishwarya's Mac.
Rules still come from CLAUDE.md and docs/efficiency.md. This file is the state of play.

## How to talk to her
- Bold headers and short bullets, no paragraphs, no em dashes, no emojis. Plain language, she is not technical.
- Anything she must paste goes in a code block. Test asks: a clickable game link with ?at=x,z plus bullets of what to test.
- End every reply with: LINK: ... YOU: ... NEXT: ...
- No visible change without her OK. Pushing to main and deploying needs her clear yes in chat.

## What is live now (main, deployed 16 Dec, commit d697dc4)
- **Release story: the morning paper round** (src/paperRound.js). One route, 28 stops: 21 paper throws + 7 meetings
  (Chowkidar at the gate, Doodhwala, Sarpanch, Postman waiting at the dak ghar, Teacher, Pehelwan, Maa at home = end).
  Throw: Q key or the round Throw button, near a glowing ring. Meetings start when you ride or walk up.
- The 8 old errands are hidden, not deleted: ?story=errands brings them back.
- Medium quality is the web default (player's saved choice still wins).
- 9 new shop signboards (src/kit/mapSignsNew9.json, public/assets/signage-new9/new9.webp).
- Loading cuts: models decoded off the main thread, character models gzipped (15 MB less), late maps 3 at a time.
- Check report from 14 Dec: docs/paper-check-14dec.md (15 rings moved, postman fix, licence records).

## Waiting on her (do not decide for her)
- Play test of the live paper round on computer and phone. Watch: bus adda and station rings, Throw button on phone.
- Dry-fruit photo on general store boards SH-130/131/132: no recorded source.
- Tripo plan (paid or free, which month): needed before the game is sold.
- David Brown 25D tractor (rejected 2 Dec) may still be in the baked vehicle pages: check whether it shows.
- Her new improvement ideas (from Grok): she will paste them. Propose, then build only what she approves.

## Parked work
- **Option B skins**, branch `option-b-skins` (NOT released): the 10 main characters' 4096 skins as KTX2 (ETC1S).
  She approved the look on 9 Dec (compare page). Cuts graphics memory about 85 MB to 21 MB per character, 6.6 MB smaller download.
  Needs one test in the real game (characters load and look right), then merge. tools/hero-ktx2.mjs runs in the build;
  the .ktx2 files are in tools/data/hero-ktx2/ (made with KTX-Software toktx, not needed in CI).
- A scheduled build loop has been committing "no-op" runs to main every ~30 min since 13 Dec. Probably wasting credits.
  Ask her whether to pause it.

## Known limits
- Headless browsers crash once the village starts (too heavy), so real play checks need a real browser.
- This Mac copy cannot build (broken node_modules link): run npm install first if a build is needed, with her OK.
