# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong. Two kinds have slipped through before, so check each on purpose:
  - **While a request is in flight:** what the screen shows and what a click, a drop or Enter does before the answer arrives (results of an earlier search, a card jumping back, a second action on top of the first).
  - **After a failure:** not only the first request after something fails, but every request until it recovers, and whether the person is told. A test that jumps the clock past a retry gap skips exactly that window.
  A spec line that describes the behavior doesn't make it right: judge it by what the person gets.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what the spec (`docs/spec.md` and the area files in `docs/specs/` it touches) and its own `docs/changes/<branch name>/plan.md` say, with nothing missing and nothing extra.
- **Described by the spec:** flag any code that the spec's area files don't describe, including behavior the change adds without updating the area file it belongs to. The other way round too: check each rule or value the change writes into an area file against the code, and look for older lines in that file and in the other area files that now contradict it (search `docs/specs/` for the fact). Check that `docs/spec.md`'s index still names the right file for every requirement and concern the change adds, removes or moves.
- **Standards:** the change follows `docs/STANDARDS.md`.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.