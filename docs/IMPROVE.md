# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Find them in the review report, the answers agreed with the person in this change's `intent.md`, the branch's commits (`git log` against the main branch) and the fixes made after the review.
2. For a mistake that has happened twice, in this change or in earlier ones (see the log in `docs/STATUS.md`), add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. The brand skill (`.claude/skills/brand/`) is the person's too: suggest changes to it, don't make them.
3. Remove anything out of date, in the harness docs, the skills and the hooks.
4. Log what you changed in `docs/STATUS.md`, so the next round can tell a repeat from a first time.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
