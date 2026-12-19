# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. A short summary of what Accountable is and does today, with an index of the spec's area files. It's the reference for the product.
- `docs/specs/`: the spec's detail, one file per product area (such as `docs/specs/deals.md`). After `docs/spec.md`, read only the area files the current change touches; the index says which file holds each requirement and concern.
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: how to run it, and what's done so far
- `docs/STANDARDS.md`: the coding standards; follow them when writing code and tests
- `docs/REVIEW.md`: the review policy
- `.claude/agents/`: project subagents. `reviewer` reviews a branch with `docs/REVIEW.md`, read-only. `ui-check` checks the running app in the browser against the brand skill and the spec, and saves its screenshots in `.playwright-mcp/`. Both run on Sonnet and change nothing.
- `docs/IMPROVE.md`: how to improve the harness; follow it at Deploy, after the review fixes and before the merge

## Changes

Each change has its own folder, `docs/changes/<branch name>/`, named after its git branch (`git branch --show-current`). It holds the change's `intent.md` (what we want and why) and `plan.md` (how we'll build it).

- Read only the current branch's folder. The other folders are history: don't read them or follow them.
- A change updates the spec in the same branch, so it always describes the product as it is: every area file in `docs/specs/` the change affects, and `docs/spec.md` when the summary or the index changes (a new area file, or a requirement or concern added, removed or moved). When it changes a fact, update every place that states it (the concern and the sections it points to, and any other concern that names it, in any area file), and write only rules the code meets and a test or check proves.
- When you build something that runs in steps or waits on an answer (a save, a stream, a model call), decide and test, before the review, two things: what the screen shows and what each button does while it runs, and what becomes of what was already shown or done when it fails part-way. The review has caught one of these in each of the last three changes.

## Checks

Run `npm run check` before calling a change done; it must pass. It runs formatting, linting, complexity, type checks, the secrets scan and all the tests with coverage. `npm run check:quick` skips the end-to-end tests, for quick feedback while you work, and `npm run format` fixes the formatting. Fix what the checks find; don't weaken a rule or skip a check without asking. A pre-commit hook (lefthook) formats and checks staged files; don't bypass it.

Every unit test must take under a second here (spec R82), so the checks are sensitive to load. Run one check at a time, and not while `npm run dev`, a browser check (ui-check) or another check is running: tests that time out then fail on the load, not the code. Run checks in the foreground, never in the background across the end of your turn: the Stop hook runs `check:quick` when you finish, and two runs share the machine and the coverage folder. When many tests time out at once, rerun on a quiet machine before changing anything; a test still over a second there is a real finding, to be made faster without testing less. If every run stays slow with nothing else running, the machine may be throttling its processor (on Windows, `\Processor Information(_Total)\% Processor Performance` far under 100 under load): tell the person, and don't change the code or the limit for it. Stop any server you start once you're done with it, child processes included (check its ports are free).

Update `docs/STATUS.md` when you finish a piece of work
