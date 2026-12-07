# Spec: Pipeline

The deals as cards on a board, one column per stage, moved by drag and drop. The deal rules a move applies are in `deals.md`. Part of the spec; `docs/spec.md` has the summary and the index.

## Concerns

9. **Won and Lost columns on the board.** The board has one column per stage, so six columns. *Answer:* the board's header totals cover open deals only (R40). Each column shows its own count, total value and expected revenue, so Won shows its value at 100% and Lost shows $0 USD expected. (Pipeline)

## Requirements

- **R37** Six columns in stage order: New, Qualified, Proposal, Negotiation, Won, Lost.
- **R38** Each card shows the deal name, organization, value, probability, and close date. A late card has a Raspberry "Late" tag and close date.
- **R39** Dragging a card to another column changes its stage (R33, R34, R29 apply). Dragging within a column changes its place. A card can be dropped anywhere in a column and stays exactly there, after a refresh too.
- **R40** The board header shows the open deals' count, total value and expected revenue. Each column header shows its count, total value and expected revenue. All of them update the moment a card is dropped, before the server replies; if the save fails, the card goes back and a short message says so.
- **R41** Each column has an "Add deal" button that opens the deal form with that stage set; the new deal goes to the top of the column.
- **R42** Clicking a card opens the deal page.

## Design

### Board position

`position` orders cards within a stage, lower first. Dropping a card between two others sets its position to the midpoint of its neighbours; at the top, the first card's position minus 1; at the bottom, the last plus 1; in an empty column, 0. If two neighbours get closer than 1e-6, the server renumbers that column 0, 1, 2… in the same transaction. New deals go to the top.

### API

| Method and path | Does |
| --- | --- |
| `POST /api/deals/{id}/move` | body `{ stage, before_id, after_id }`; sets stage (with rules) and position in one transaction; returns the deal |

### Look and feel

- **Pipeline layout (mockup B):** board totals beside the serif title; each column headed by a solid block in its stage color showing count, value and expected revenue; cards with a probability bar in the stage color; late cards with a Raspberry outline and "Late" tag; Add deal at the foot of each column.

The optimistic update on drop is described under Data flow in `platform.md`.
