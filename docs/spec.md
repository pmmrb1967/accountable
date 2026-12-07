# Spec: Accountable

This spec describes Accountable as it is today: the problem it solves, what it does, and how it is built. It is the reference for the product. This file is the summary and the index; the detail lives in one file per product area in `docs/specs/`. Every change updates the files it affects in the same branch, so the spec always matches the code. Each change's own reasons and plan are in `docs/changes/<branch name>/`. Tech choices follow `docs/TECH_STACK.md`; the look follows the brand skill.

Requirement numbers (R1, R2…) and concern numbers are cited by code, tests and plans. Keep them stable: give new requirements new numbers, and mark removed ones as removed rather than renumbering. The index below says which file holds each one.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance, with revenue and deals won month by month, the open pipeline and its expected revenue, a sales funnel, recent activity and the follow-ups coming up or overdue. It should be visually stunning.
- **Organizations**: the companies we do business with, each with its contacts, deals and a combined timeline.
- **Contacts**: the people we deal with, from leads to customers, with a filter by status and a timeline for each.
- **Deals**: the potential sales, with stage, value and close date; late deals stand out.
- **Pipeline**: the deals as cards on a board, one column per stage, moved by drag and drop.

It works on four kinds of record (organizations, contacts, deals and activities) and comes with realistic sample data, so every screen looks alive the first time it starts.

## Who uses it

- One salesperson, using Accountable on their own computer every day. The rest of the sales team joins later.
- No other systems are involved yet.

## Later

Not built yet, and each needs its own change: sign-in, several people sharing the same data, and a record of who did what; making Accountable available beyond the computer it runs on (Supabase for sign-in and the database, deployed to Render, per `docs/TECH_STACK.md`). Everything listed in R7 is out of scope until a change brings it in.

## Index

Read this file first, then only the area files a change touches.

| File | Area | Requirements | Concerns | Design sections |
| --- | --- | --- | --- | --- |
| `specs/platform.md` | How it runs and is built | R1–R5, R7 | 11 | Architecture, Repo layout, Scripts, Libraries, Data model (shared columns, foreign keys), API (conventions), Frontend (Routes, Data flow) |
| `specs/look-and-feel.md` | Shell, light and dark mode, colors, type, tone, mockups | R6, R60–R62 | 1, 2, 13, 14, 15, 16 | Frontend (Shell, Mode, `Money` and tags), Look and feel |
| `specs/tables.md` | What the three tables share: search, sort, forms, deleting | R13–R17, R18 (pointer), R20, R24 | | Shared components (`DataTable`, `SidePanel`, `ConfirmDialog`, comboboxes) |
| `specs/organizations.md` | Organizations | R8, R18 (Organizations), R21, R30 | | Data model, API |
| `specs/contacts.md` | Contacts | R9, R18 (Contacts), R22, R31 | 5 | Data model, API |
| `specs/deals.md` | Deals and their rules | R10, R12, R18 (Deals), R19, R23, R32, R33–R36 | 7, 8 | Data model, Business rules (`rules.py`), API |
| `specs/activities.md` | Activities, follow-ups and timelines | R11, R25–R29 | 4, 6 | Data model, API, `Timeline` |
| `specs/pipeline.md` | The board | R37–R42 | 9 | Board position, API (move), Pipeline layout |
| `specs/dashboard.md` | The dashboard | R43–R49 | 3, 10 | API, Dashboard layout, Charts |
| `specs/sample-data.md` | The sample data | R50–R54 | 12 | |
| `specs/quality.md` | Checks, hooks and tests | R55–R59 | | Testing |

R18 (the table columns) is split by table, each part in its record's file.

### Concerns

Choices the requirements had to make, each with its answer, which the rest of the spec follows. The first 13 were agreed with the user on 2026-11-27, and 14 to 16 on 2026-12-01. Each concern lives in the area file the table above names. To change one, update it there and in the section it points to.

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
