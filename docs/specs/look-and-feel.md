# Spec: Look and feel

The look of every screen: the shell, the user menu, where the Copilot sits, light, dark and system mode, colors, type, contrast, tone and the mockups. The dashboard's and the pipeline's own layouts are in `dashboard.md` and `pipeline.md`. Part of the spec; `docs/spec.md` has the summary and the index.

## Concerns

1. **Fonts with no internet.** The brand fonts come from Google Fonts, but the app must work offline. *Answer:* bundle them with the `@fontsource` npm packages (Instrument Sans, Instrument Serif, JetBrains Mono) so they ship with the frontend. (Look and feel)
2. **Six stages, five brand colors.** The brand gives five colors for side-by-side series, and Raspberry is the alert color, which late deals and overdue follow-ups need. *Answer:* New Cerulean, Qualified Marigold, Proposal Coral, Negotiation Midnight, Won Sea Green, Lost grey (from Midnight). Dark mode and contrast adjust some of these (concerns 15 and 16). Raspberry is kept for late and overdue only. (Look and feel)
13. **Showing money with its currency.** *Answer:* `$12,500 USD` in tables, forms and cards; compact `$1.2M USD` on charts and summary tiles. Whole dollars, no cents. (Look and feel)
14. **Where the light or dark choice is kept.** R4 saves every change to the database, but the mode is a display preference, not business data. *Answer:* the browser's localStorage, read before the first paint so light mode never flashes before dark. No database or API change, and a database reset or `npm run seed` doesn't touch it. (Frontend)
15. **Midnight on dark surfaces.** Midnight is the ink in light mode and also a color in its own right: the Negotiation stage, the line chart, the current month's bar, the active tab, and the Lost grey derived from it. On the dark page it would disappear. *Answer:* in dark mode Sea Mist `#CDD8DB`, the brand's ink on dark backgrounds, takes every role Midnight has as a color, and the Lost grey is derived from Sea Mist. Text on a Sea Mist block is Midnight. (Look and feel)
16. **How readable is readable.** The spec had no numeric contrast rule. *Answer:* WCAG AA in both modes: at least 4.5:1 for normal text, 3:1 for large text (24px, or 18.66px bold), for chart marks and for the Raspberry outline on late cards, each against the surface it sits on. Controls are identified by their text, icon and place, so their edges aren't held to 3:1, as WCAG 1.4.11 allows. Light mode didn't meet it before dark mode was added, so it changed slightly to match: secondary and faint text and the chart axis labels became Midnight at 72%, the solid New blocks a darker Cerulean `#0E7A9E` (for their white text), and Raspberry behind white text (the Late tag, the Delete button, the overdue count) a darker `#D93259`; Raspberry outlines stay `#EF476F`. Chart marks that print their value as text beside them (the deals-won bars and the funnel steps) keep their brand colors and are exempt from 3:1, as WCAG 1.4.11 allows; the line and the current month's bar must reach it. A unit test checks every text pair, those marks and the late outline in both modes. (Look and feel)

21. **The theme the first time the app opens.** With System on offer, the first-time default could change. *Answer:* it stays Light, so nobody's screen changes unasked; a stored Light or Dark choice from before this change carries on. (Frontend)

## Requirements

- **R6** A light mode and a dark mode, laid out for laptop and desktop screens (1280px wide and up, usable down to 1024px). The Copilot panel never leaves a page less room than that (`copilot.md`, concern 31).
- **R60** The user menu (R75) offers three themes: Light, Dark and System. Choosing one switches at once, with no reload. System follows the device's light or dark setting, and switches when the device does, while the app is open. Light is the default the first time the app opens (concern 21). The choice is remembered in the browser and applies after a refresh or a restart, from the first paint, on the sign-in screen too (concern 14).
- **R61** Every screen, panel, table, form, side panel, dialog, menu, combobox, toast, tag, chart and tooltip follows the mode, and so do the sign-in screen, the search dropdown, the user menu and the Copilot panel (`copilot.md`). Light mode looks as it did before dark mode was added, apart from the top bar's search box and user menu and the small contrast fixes in concern 16.
- **R75** A round button at the far right of the top bar, on every page, shows the signed-in person's initials (`sign-in.md`). It opens the user menu: their display name and email, then Theme with Light, Dark and System (the current one ticked), then Sign out (R67).
- **R62** Text and chart marks meet WCAG AA contrast in both modes (concern 16).

## Design

### Frontend

**Shell (mockup B):** a top bar with the Accountable wordmark on the left, the five sections as pill tabs in a rounded holder in the panel color (active tab Midnight with white text; Sea Mist with Midnight text in dark mode), the search box (`search.md`), the Copilot button (`copilot.md`) and the user menu at the far right. The Copilot panel opens at the right, below the top bar, docked beside the page in windows 1440px wide and up and floating over it in narrower ones. Each page's main action (Add…) is a Sea Green pill button in its page heading.

**User menu:** `UserMenu`, a Radix Dropdown Menu. Its button is a 36px circle in Midnight with white initials in Instrument Sans semibold (Sea Mist with Midnight initials in dark mode), and its accessible name is "Account menu, " and the display name. The menu is a panel (14px radius, no outline): the display name in ink and the email in secondary ink at the top, then a "Theme" group of three radio items with Lucide icons (sun Light, moon Dark, monitor System) and a tick on the current one, then Sign out with a log-out icon. Groups are set apart by space, not lines. Pages sit on the page background in panels with 20px rounding. Page titles on the dashboard and pipeline use Instrument Serif at display size.

**Mode:** the mode is the `data-theme` attribute on `<html>`, `light` or `dark`. The theme choice is localStorage key `accountable-theme`: `light`, `dark` or `system`; a missing, unknown or unreadable value means light. A small inline script in `frontend/index.html` reads the key and sets the attribute before the first paint, using `prefers-color-scheme` for `system`. Choosing a theme in the menu sets the attribute and writes the key; while the choice is System, a listener on `prefers-color-scheme` changes the attribute when the device does. If localStorage can't be written, the choice still works for the visit. Nothing about the mode goes to the backend.

**Shared components:**
- `Money` (in `bits.tsx` with the tags): formats `$12,500 USD` or compact `$1.2M USD` in JetBrains Mono, tabular figures.
- `StageTag`, `StatusTag`, `LateTag`: small rounded tags in the colors below.

### Look and feel

The look follows Accountable's brand guidelines (the brand skill), which take priority over any general design guidance.

- **Color tokens:** every color is a token (a CSS custom property) defined in `frontend/src/styles/global.css`: once under `:root` for light mode and once under `:root[data-theme="dark"]` for dark mode, with the same names. Components, stage and status colors, and charts refer to tokens by name; no color values appear anywhere else, and there are no per-component dark overrides.
- **Contrast:** WCAG AA in both modes (concern 16). Where a brand color is too bright or too dark for small text on a surface, a darker or lighter text variant of it is used, as a token.
- **Type:** Instrument Sans for headings and body; Instrument Serif for the display headline on the dashboard ("Open pipeline, $567K USD") and page titles; JetBrains Mono for money, percentages, counts and dates in tables.
- **Surfaces:** panels (20px radius) and cards (14px radius) with no outlines, no single-edge borders, no gradient fills beyond at most a subtle one under the line chart.
  - Light: page `#F0F4F5`, white panels and cards, soft shadow.
  - Dark: page `#04232E`, black panels and cards; they stand apart from the page by color, with shadows kept faint. Dialogs and side panels sit over a darker scrim.
- **Ink:** light mode Midnight `#073B4C`; dark mode Sea Mist `#CDD8DB`. Secondary text is the ink at lower opacity, never below AA on its surface.
- **Stage colors:** New Cerulean (`#0E7A9E` for solid blocks and marks, concern 16), Qualified Marigold `#FFC145`, Proposal Coral `#F78C6B`, Negotiation Midnight `#073B4C` (Sea Mist in dark mode, concern 15), Won Sea Green `#06D6A0`, Lost grey (from Midnight in light mode, from Sea Mist in dark). Tags use a tint of the color with text in a readable variant: in light mode a light tint with darkened text, in dark mode a deep tint with lightened text (Sea Green and Marigold are darkened on light and lightened on dark, per the brand). On solid stage blocks, New takes white text, Negotiation white in light mode and Midnight in dark, the others Midnight.
- **Status colors:** Lead Marigold, Qualified Cerulean, Customer Sea Green, as tags in the same way as stages.
- **Alert:** Raspberry `#EF476F` only for late deals, overdue follow-ups and delete buttons, in both modes; behind white text it is the darker `#D93259` (concern 16).
- **Primary buttons:** Sea Green pills with Midnight text, in both modes. Secondary: pills in the panel color with ink text (white and Midnight in light mode, black and Sea Mist in dark).
- **Dashboard layout, pipeline layout and charts:** see `dashboard.md` and `pipeline.md`.
- **Messages:** toasts, form messages and the empty states use the same tokens, so they follow the mode.
- **Tone:** short plain labels ("Add deal", "Log activity", "Mark done"), no exclamation marks, no jargon. Dates as "27 Nov 2026", always with the year, except that "Today" and "Yesterday" stand in for those days; the dashboard's hero line names the weekday first ("Wednesday 2 Dec 2026"); times as "14:30".
- **Mockups:** three directions in `docs/mockups/`, each with a dashboard and a pipeline screenshot beside the HTML. They share the same sample figures (`shared.js`). The mockups load fonts from Google Fonts for convenience; the app bundles them (concern 1). **Mockup B, Stage band, was chosen on 2026-11-27** and is the reference for the build's layout and styling.
  - **A, Steady** (`a-steady.html`): dark Midnight sidebar, four summary tiles, line chart beside a horizontal-bar funnel, then deals won, follow-ups and recent activity in three panels. Board columns are grey lanes with a stage dot and white cards.
  - **B, Stage band** (`b-stage-band.html`): no sidebar, pill tabs across the top. The dashboard opens with a large Instrument Serif headline and a band showing each open stage's share of the pipeline, then the charts, a stepped funnel and follow-ups. Board column headers are solid stage-colour blocks, and cards have a probability bar and a Raspberry outline when late.
  - **C, Night desk** (`c-night-desk.html`): narrow icon rail. The dashboard opens with a Midnight panel holding expected revenue and the revenue line chart, followed by deals won, a tapered funnel and follow-ups. Board columns are tinted in their stage colour, and late cards have a pale Raspberry fill.
