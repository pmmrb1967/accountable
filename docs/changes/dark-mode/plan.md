# Plan: dark mode

Builds the change in `intent.md` so the product matches `docs/spec.md` (R6, R7, R60–R62, concerns 14–16, Shell, Mode, Look and feel, Testing). Frontend only: no backend, database or API change, and no new dependencies.

## Files that change

| File | Change |
| --- | --- |
| `frontend/index.html` | A small inline script in `<head>` reads localStorage `accountable-theme` and sets `data-theme` on `<html>` before the first paint. Anything missing, unknown or unreadable means `light`. |
| `frontend/src/styles/global.css` | Becomes the only place that holds color values. `:root` holds the light tokens, and `:root[data-theme="dark"]` holds the dark tokens with the same names. New tokens replace the raw colors in the rules (hover green, white text, shadows, scrim, the board's lane greys, drop outline), the stage and status colors (solid, text on solid, tint, tag text), and the chart colors. Each block also sets `color-scheme` so scrollbars and date inputs follow the mode. Adds `.theme-toggle` styles. |
| `frontend/src/lib/theme.ts` (new) | `readStoredMode()`, `storeMode(mode)` and `applyMode(mode)`, all safe when storage throws. A `ThemeProvider` and `useMode()` hook hold the current mode in React, so components that can't use CSS variables (Recharts, Sonner) re-render when it changes. |
| `frontend/src/lib/stages.ts` | Stage and status colors become token references (`var(--stage-new)`, `var(--stage-new-tint)`…) instead of hex values. The names and shape stay the same, so callers don't change. |
| `frontend/src/components/bits.tsx` | The Lost dot uses its token instead of `#8FA3AA`. |
| `frontend/src/pages/Dashboard.tsx` | `INK`, `SEA_GREEN`, `GRID`, the axis fill and the cursor fill come from a `useChartColors()` hook that reads the chart tokens from the computed style and reads them again when the mode changes, so the charts redraw in the new colors. |
| `frontend/src/components/AppShell.tsx` | Adds the toggle at the far right of the top bar: a round button with a Lucide `Moon` labelled "Dark mode" in light mode, and a `Sun` labelled "Light mode" in dark mode. The label is both the accessible name and the tooltip. |
| `frontend/src/App.tsx` | Wraps the app in `ThemeProvider`, and passes the mode to Sonner's `<Toaster theme=…>` with its colors set from tokens. |
| `frontend/src/test/render.tsx` | The test render wraps in `ThemeProvider` too. |
| `frontend/src/lib/theme.test.ts` (new), `frontend/src/lib/contrast.test.ts` (new), `frontend/src/components/AppShell.test.tsx`, `frontend/src/lib/stages.test.ts`, `frontend/src/pages/Dashboard.test.tsx` | Unit tests, see Proof. |
| `e2e/theme.spec.ts` (new) | The end-to-end journey, see Proof. |
| `docs/changes/dark-mode/*.png` (new) | Screenshots: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png`. |
| `docs/changes/dark-mode/intent.md` | Brings the surfaces line into line with the brand: a `#04232E` page with black panels and cards (spec Look and feel), not "deep shades of Midnight". |
| `docs/STATUS.md` | Logs the work. |
| `docs/spec.md` | Already updated. It only changes again if a decision in Risks changes what it says. |

## Order of work

Each phase ends with `npm run check:quick` passing, and light mode looking the same as on `harness`.

**Phase 1: tokens, light only.** Move every color value in `global.css`, `stages.ts`, `bits.tsx` and `Dashboard.tsx` into light tokens in `:root`, with the same values as today. Add `useChartColors()` (reading the light tokens for now). Write the contrast test against the light tokens. Nothing should look different. Check by eye, and compare against reference screenshots of the dashboard, the pipeline, a table, a record page, a side panel and a dialog taken on `harness` before starting.

**Phase 2: the mode and the toggle.** Write `theme.ts` with its tests first (TDD), then add the inline script in `index.html`, `ThemeProvider`, the toggle in `AppShell` and the AppShell tests. With no dark tokens yet, the toggle only flips the attribute and the stored key.

**Phase 3: the dark palette.** Fill in `:root[data-theme="dark"]` per the spec:
- the `#04232E` page, black panels and cards, and Sea Mist ink with its lower-opacity variants
- Sea Mist wherever Midnight is used as a color (Negotiation, the line, the current month's bar, the active tab, concern 15), and the Lost grey taken from Sea Mist
- deep tints with lightened text for the tags
- a darker scrim behind dialogs and side panels, and faint shadows

Extend the contrast test to the dark pairs, and tune the values until it passes.

**Phase 4: things the tokens don't reach.** Charts redraw when the mode changes (`useChartColors` follows `useMode`). Sonner gets its theme and its colors. Go through the Radix dialog, the side panel, the menus, the comboboxes, the date inputs, the drag overlay on the board, the empty states and the form errors in dark mode, and fix any gaps with tokens only.

**Phase 5: proof and finish.**
- Write `e2e/theme.spec.ts`.
- Use every section in a real browser in both modes with the console open (R57).
- Take the four screenshots.
- Update `intent.md` and `STATUS.md`.
- Run `npm run check`.

## Risks

- **Light mode may already fail AA.** By my estimate, `--ink-3` (Midnight at 45%) is about 2.5:1 on the page background, and it's used for the status filter counts and the combobox placeholders. `--ink-2` is about 4.3:1 on the page background, and it's used for secondary text. That clashes with "light mode looks exactly as today". *Handling:* Phase 1's contrast test measures it exactly. If they fail, stop and ask: either darken those tokens slightly (a small visible change to light mode), or exempt placeholders and fix only the counts. Then record the answer in spec concern 16.
- **Recharts doesn't take CSS variables everywhere.** SVG attributes and tooltip inline styles may not resolve `var(--…)` reliably. *Handling:* the charts get resolved colors from `useChartColors()` and never use `var()`. That hook is the only place where JS reads colors, and it reads them from the tokens, so colors stay in one place.
- **Light flashing before dark.** If the mode were set from React, the first paint would be light. *Handling:* the inline script in `index.html` sets the attribute before the CSS paints. The e2e test checks the attribute right after load, and the by-eye check covers the flash.
- **Raw colors left behind.** A stray hex value means a light patch in dark mode. *Handling:* after Phase 1, a search for `#[0-9a-f]{3,8}` and `rgba?\(` outside the token blocks of `global.css` must find nothing. The Lost grey already differs between `stages.ts` and `bits.tsx`; both become tokens with their current values, so light mode stays the same.
- **Brand colors on dark surfaces.** Cerulean (`#118AB2`) is about 4:1 on `#04232E`: fine as a chart mark or solid block, not as small text. Marigold and Sea Green are too bright for text, per the brand. *Handling:* tag and text uses get lightened text tokens, and the contrast test covers every text pair.
- **Unwanted changes to light mode.** Moving about 60 color values could shift one by accident. *Handling:* the values are copied exactly in Phase 1, and checked against the reference screenshots from `harness`.
- **Storage that can't be used.** A private window or blocked storage can throw. *Handling:* every read and write is wrapped. Unreadable means light, and a failed write keeps the mode for the visit. Unit-tested.
- **Unit coverage under 80%.** New code is small, and `theme.ts` is fully tested. The inline script in `index.html` sits outside unit coverage, and the e2e test covers it.

## Proof

**Unit tests (Vitest)**

- `theme.test.ts`:
  - with nothing stored the mode is light
  - `dark` stored reads as dark
  - an unknown value reads as light
  - a storage that throws on read gives light
  - a storage that throws on write still applies the mode
  - `applyMode` sets `data-theme` on `<html>`
  - `storeMode` writes `accountable-theme`
- `contrast.test.ts`:
  - parses the light and dark token blocks from `global.css`
  - checks every pair used for text (ink and secondary ink on page and panel, text on each stage and status tint, text on each solid stage block, tab text, button text, Raspberry text) against 4.5:1
  - checks chart marks against 3:1
  - checks that both blocks define the same token names
- `AppShell.test.tsx`:
  - the toggle is on every route
  - it reads "Dark mode" in light and "Light mode" in dark
  - clicking it switches the mode and the label, and stores the choice
- `stages.test.ts`: stage and status colors are token references, with no hex values.
- `Dashboard.test.tsx`: the charts take their colors from the tokens, and switching the mode re-renders them with the dark values.

**End-to-end (Playwright, `e2e/theme.spec.ts`)**

- A fresh visit lands in light mode: `data-theme="light"`, and the toggle reads "Dark mode".
- Switching to dark:
  - sets `data-theme="dark"`
  - changes the page background to `#04232E`
  - turns the toggle to "Light mode"
- Going to the pipeline keeps dark, and so do opening and closing a side panel and a delete dialog.
- After a reload, dark is still on at first load, before any click.
- Switching back to light, then reloading, keeps light.
- The fixture's console check passes throughout (R55).

**Other proof**

- `npm run check` passes, with no rule weakened.
- The four screenshots are in `docs/changes/dark-mode/`.
- Every section and action has been used by eye in both modes, with the console open (R57).
