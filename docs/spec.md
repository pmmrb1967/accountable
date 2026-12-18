# Spec: Accountable

This spec describes Accountable as it is today: the problem it solves, what it does, and how it is built. It is the reference for the product. This file is the summary and the index; the detail lives in one file per product area in `docs/specs/`. Every change updates the files it affects in the same branch, so the spec always matches the code. Each change's own reasons and plan are in `docs/changes/<branch name>/`. Tech choices follow `docs/TECH_STACK.md`; the look follows the brand skill.

Requirement numbers (R1, R2…) and concern numbers are cited by code, tests and plans. Keep them stable: give new requirements new numbers, and mark removed ones as removed rather than renumbering. The index below says which file holds each one.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for a small team, shared on the web: a private Salesforce that does the everyday CRM essentials really well. Everyone signs in and works on the same data, and each record shows who added it. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance, with revenue and deals won month by month, the open pipeline and its expected revenue, a sales funnel, recent activity and the follow-ups coming up or overdue. It should be visually stunning.
- **Organizations**: the companies we do business with, each with its contacts, deals and a combined timeline.
- **Contacts**: the people we deal with, from leads to customers, with a filter by status and a timeline for each.
- **Deals**: the potential sales, with stage, value and close date; late deals stand out.
- **Pipeline**: the deals as cards on a board, one column per stage, moved by drag and drop.

A search box in the top bar finds any organization, contact or deal, and a menu under your initials holds the theme (light, dark or system) and signing out.

The **Copilot**, opened from the top bar on any page, answers questions about the CRM in plain English and makes changes for you: it adds and edits organizations, contacts and deals, moves deals, logs activities and marks follow-ups done. Each change shows on a card first and happens only when you confirm it. It never deletes. It reaches the data through Accountable's own API as you, and treats text in the records as data, never as instructions. Its model comes from OpenRouter.

It works on four kinds of record (organizations, contacts, deals and activities) and comes with realistic sample data, so every screen looks alive the first time it starts. The shared Accountable runs on Render with its data and sign-in on Supabase; on a developer's computer, `npm run dev` runs it on a local SQLite file with local sign-in.

## Who uses it

- A small sales team, sharing one Accountable on the web every day. Everyone can do everything; there are no roles yet.
- Whoever runs Accountable adds people in Supabase's dashboard. There's no sign-up.
- Supabase (sign-in and the database), Render (hosting) and OpenRouter (the Copilot's model) are the only other systems involved.

## Later

Not built yet, and each needs its own change: roles and permissions, a full history of who did what, and live updates. Everything listed in R7 is out of scope until a change brings it in.

## Index

Read this file first, then only the area files a change touches.

| File | Area | Requirements | Concerns | Design sections |
| --- | --- | --- | --- | --- |
| `specs/platform.md` | How it runs and is built, in both sign-in modes | R1–R5, R7, R84 | 11, 22, 26 | Architecture, Repo layout, Scripts, Libraries, Data model (shared columns, foreign keys), API (conventions), Frontend (Routes, Data flow) |
| `specs/sign-in.md` | Signing in, sessions, people, who added and changed each record, local sign-in | R63–R70 | 17, 18, 25 | Tokens, Data model (`users`, `created_by`, `updated_by`, display name), API (config, me, local sign-in), Frontend (sign-in screen, initials) |
| `specs/search.md` | The top-bar search | R71–R74 | 20 | API (search), `SearchBox` |
| `specs/copilot.md` | The Copilot: what it looks up and changes, as whom, confirmation cards, untrusted text, the model, its messages | R86–R96 | 27–31 | Tools, API (copilot), Frontend (button, panel, cards), Code |
| `specs/deployment.md` | Supabase, Render, settings (the Copilot's too), migrations, the built app | R76–R79 | 19, 24, 32 | Settings, Migrations, Serving, Render |
| `specs/look-and-feel.md` | Shell, user menu, light, dark and system mode, colors, type, tone, mockups | R6, R60–R62, R75 | 1, 2, 13, 14, 15, 16, 21 | Frontend (Shell, User menu, Mode, `Money` and tags), Look and feel |
| `specs/tables.md` | What the three tables share: search, sort, forms, deleting, who added a record | R13–R17, R18 (pointer), R20, R24, R80 | | Shared components (`DataTable`, `SidePanel`, `ConfirmDialog`, comboboxes) |
| `specs/organizations.md` | Organizations | R8, R18 (Organizations), R21, R30 | | Data model, API |
| `specs/contacts.md` | Contacts | R9, R18 (Contacts), R22, R31 | 5 | Data model, API |
| `specs/deals.md` | Deals and their rules | R10, R12, R18 (Deals), R19, R23, R32, R33–R36 | 7, 8 | Data model, Business rules (`rules.py`), API |
| `specs/activities.md` | Activities, follow-ups and timelines | R11, R25–R29, R81 | 4, 6 | Data model, API, `Timeline` |
| `specs/pipeline.md` | The board | R37–R42 | 9 | Board position, API (move), Pipeline layout |
| `specs/dashboard.md` | The dashboard | R43–R49 | 3, 10 | API, Dashboard layout, Charts |
| `specs/sample-data.md` | The sample data | R50–R54, R85 | 12 | |
| `specs/quality.md` | Checks, hooks and tests | R55–R59, R82, R83 | 23 | Testing |

R18 (the table columns) is split by table, each part in its record's file.

### Concerns

Choices the requirements had to make, each with its answer, which the rest of the spec follows. The first 13 were agreed with the user on 2026-11-27, and 14 to 16 on 2026-12-01. 17 to 26 were raised for the multi-user change on 2026-12-07 and agreed on 2026-12-09, as proposed. 27 to 32 were raised for the Copilot on 2026-12-18 and agreed the same day, as proposed. Each concern lives in the area file the table above names. To change one, update it there and in the section it points to.

1. Fonts with no internet (`look-and-feel.md`)
2. Six stages, five brand colors (`look-and-feel.md`)
3. What "value reaching each stage" means in the funnel (`dashboard.md`)
4. Stage-change entries in the timeline (`activities.md`)
5. Deleting a contact deletes activities that also sit on a deal (`contacts.md`)
6. Main contact changes after an activity was logged (`activities.md`)
7. Hand-set probability and a stage change in the same edit (`deals.md`)
8. Moving a deal out of Won or Lost (`deals.md`)
9. Won and Lost columns on the board (`pipeline.md`)
10. Which follow-ups the dashboard shows (`dashboard.md`)
11. "Today" and dates (`platform.md`)
12. Sample data ages (`sample-data.md`)
13. Showing money with its currency (`look-and-feel.md`)
14. Where the light or dark choice is kept (`look-and-feel.md`)
15. Midnight on dark surfaces (`look-and-feel.md`)
16. How readable is readable (`look-and-feel.md`)
17. Which sign-in runs where (`sign-in.md`)
18. Showing other people's names (`sign-in.md`)
19. Supabase's Data API can reach the tables (`deployment.md`)
20. Ignoring case the same way on SQLite and Postgres (`search.md`)
21. The theme the first time the app opens (`look-and-feel.md`)
22. Seeing what teammates change (`platform.md`)
23. A second per unit test, on a machine that's faster than CI (`quality.md`)
24. Render's free plan and the database connection (`deployment.md`)
25. Records with no author (`sign-in.md`)
26. New dependencies (`platform.md`)
27. How the Copilot acts as the person (`copilot.md`)
28. Where the conversation lives (`copilot.md`)
29. Who writes the words on a card (`copilot.md`)
30. How many model calls one question takes (`copilot.md`)
31. The panel and the page's width (`copilot.md`)
32. The Copilot's key in `npm run dev` and in the tests (`deployment.md`)
