# Spec: Sample data

The realistic sample data that makes every screen look alive the first time Accountable starts. When it's loaded is R5, in `platform.md`. Part of the spec; `docs/spec.md` has the summary and the index.

## Concerns

12. **Sample data ages.** *Answer:* the seed builds its dates relative to the day it runs, so a fresh seed always has deals running late, follow-ups due soon and wins spread over the last 12 months. Data seeded long ago will drift; `npm run seed` brings it back. (Sample data)

## Requirements

- **R50** About 12 organizations across at least 6 industries (software, manufacturing, retail, healthcare, logistics, finance, hospitality).
- **R51** About 40 contacts, mostly at organizations, a few leads with none, across all three statuses.
- **R52** About 45 deals across all six stages: 15 or more Won spread over the last 12 months with uneven totals so the charts have shape, about 6 Lost, about 20 open with close dates over the next 4 months, and 3–4 open deals running late. Values from $2,000 to $180,000 USD.
- **R53** About 90 activities over the last 12 months, including stage-change entries consistent with each deal's stage, and 8–10 open follow-ups: some overdue, some today, some in the next two weeks. Some done follow-ups too.
- **R54** Names, emails and websites are plausible and made up (domains under `.example`).
- **R85** The sample data has no author: its records and activities show "Sample data" as who added them (concern 25). Supabase starts with the sample data, seeded on the first start (R77).
