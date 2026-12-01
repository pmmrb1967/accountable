# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice in the browser's localStorage, read before the first paint so light mode never flashes on load. The choice is a display preference, not data: no database or API change.
- Light mode looks exactly as it does today, apart from the toggle. (Agreed while building: light mode also gets the small contrast fixes it needed to meet AA, spec concern 16.)
- Colors stay in one place, as tokens, with no scattered overrides.
- Dark surfaces follow the brand: a `#04232E` page with black panels and cards (spec Look and feel), keeping the stage, status and Raspberry alert colors.
- Text in both modes meets WCAG AA contrast: 4.5:1 for normal text, 3:1 for large text and chart marks. spec.md gains this rule, since today it has no numeric one.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
