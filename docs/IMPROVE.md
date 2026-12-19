# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Find them in the review report, the ui-check report, the failures the Stop hook sent back, the answers agreed with the person in this change's `intent.md`, the branch's commits (`git log` against the main branch) and the fixes made after the review. Name each by its kind ("stale state while a request is in flight", "failure path half handled"), not by its file, so a repeat in another part of the code shows as one. Look too at what the subagents couldn't check and the tools they lacked. Keep the machine's problems (load, two checks at once, a throttled processor) apart from the code's: fix what lets them recur in the harness, but don't count them as mistakes in the code.
2. For a mistake that has happened twice, in this change or in earlier ones (see the log in `docs/STATUS.md`), add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. The brand skill (`.claude/skills/brand/`) is the person's too: suggest changes to it, don't make them.
3. Remove anything out of date, in the harness docs, the skills, the subagents (`.claude/agents/`) and the hooks. Check the concrete names they rely on: branch names, ports, commands, and the controls an agent is told to use (the dark-mode toggle that became a menu left ui-check's instructions wrong).
4. Log what you changed in `docs/STATUS.md`, so the next round can tell a repeat from a first time.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
