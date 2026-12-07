# Spec: Dashboard

The landing page: how sales are going at a glance, with revenue and deals won month by month, the open pipeline and its expected revenue, a sales funnel, recent activity and the follow-ups coming up or overdue. Part of the spec; `docs/spec.md` has the summary and the index.

## Concerns

3. **What "value reaching each stage" means in the funnel.** *Answer:* the funnel is cumulative. A deal counts in its current stage and every open stage before it, so a Negotiation deal counts in New, Qualified, Proposal and Negotiation, and a Won deal counts in all four plus Won. Lost deals are left out, because we only know where they ended up. (Dashboard)
10. **Which follow-ups the dashboard shows.** *Answer:* every follow-up not done that is overdue, due today, or due in the next 14 days, in date order. Later ones show on their contact or deal timeline only. (Dashboard)

## Requirements

- **R43** Summary tiles: Open pipeline (total value of open deals, with count, and how many are running late), Expected revenue (sum over open deals), Won this month (revenue and count), and Follow-ups overdue (count, in Raspberry when above zero, with how many are due today).
- **R44** Line chart: revenue won per month for the last 12 months, including the current month, by close date of Won deals. Months with nothing show as zero.
- **R45** Bar chart: number of deals won per month over the same 12 months.
- **R46** Pipeline visual: a funnel of value reaching each stage, New to Won (concern 3), with each stage's value and count, in stage colors.
- **R47** Recent activity: the 10 most recent activities of any kind, including stage changes, each linking to its contact or deal and saying who added it (R81).
- **R48** Follow-ups: open follow-ups that are overdue, due today or due within 14 days, grouped as Overdue, Today, Coming up. Each can be marked done from here, and the dashboard updates.
- **R49** Every figure is computed from the data on each load, so a deal marked Won or a new follow-up shows the next time the dashboard opens.

## Design

### API

| Method and path | Does |
| --- | --- |
| `GET /api/dashboard?today=` | tiles, 12 monthly points (won count, won revenue), funnel, 10 recent activities, follow-ups grouped |

### Look and feel

- **Dashboard layout (mockup B):** a hero panel with the open pipeline headline, then expected revenue, won this month and overdue follow-ups figures, then the stage band: one block per open stage, as wide as its share of open value, showing value, count and expected revenue. Below it the revenue line chart and deals-won bar chart side by side, then the stepped funnel beside the follow-ups, then recent activity across the full width in two columns.
- **Charts:** line chart in Midnight with Sea Green points, bar chart in Sea Green with the current month in Midnight (its subtitle names Sea Mist in dark mode), funnel as stepped bars in stage colors; light gridlines, Mono axis labels, tooltips with money and counts. In dark mode Sea Mist takes Midnight's place, gridlines and axis labels use the dark ink, and tooltips use the dark panel. Charts redraw in the new colors the moment the mode changes.
