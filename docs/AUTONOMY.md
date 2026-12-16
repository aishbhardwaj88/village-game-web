# Autonomy rules for the overnight sprint (16-17 Dec)

- You own docs/SPRINT.md. Work the list in order. Do not stop to ask her anything tonight.
- Small visible changes ARE allowed only where the work list names them (sounds, landing flash, counter pop, end card
  text, hiding capsules). Every one goes in the morning report so she can keep or undo it. Nothing else visible changes.
- If a choice is needed, take the option that already exists in the code or the cheapest safe default, note it in one line.
- Checks: npm run build:unchecked + the fast checks after every change; full npm run build + node tools/regression-check.js
  before the last commit. Never loosen a check to get a commit through.
- Commit after each finished item on branch sprint-16dec and push that branch. Never push to main, never deploy.
- Stuck more than 15 minutes on one item: park it with one line in the report and take the next.
- Agents: Sonnet for build work, Haiku for lookups, max 2 at once, no agent starts agents, no Fable.
- Never start or re-enable the scheduled no-op runs.
- Finish by writing docs/SPRINT-REPORT.md in her style (bold headers, short bullets, plain words): what landed,
  every visible change (with ?at=x,z to see it), what is parked and why, what needs a real device, and the
  exact line she pastes next. Then stop.
