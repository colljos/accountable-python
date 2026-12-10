# Spec: Accountable

This file describes the whole of Accountable: the problem it solves, what it does (section 2) and how it's built (section 3). It's the authority on the product. A change edits this file on its own branch, so that once the change is merged, this file describes the product with that change in it. Each change's intent and plan are in `docs/changes/<branch name>/`. `docs/STATUS.md` says how much has been built so far.

The stack is in `docs/TECH_STACK.md`. The look is set by the brand skill and section 3.5.

## 1. Summary

### 1.1 Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

### 1.2 What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. For now it's a complete sales CRM for one person, running on their own computer and working without an internet connection: a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

- **Who uses it:** one salesperson, who isn't technical, on their own computer every day. Their records grow to a few thousand over time. The rest of the sales team joins later. No other systems are involved yet.
- **Sections:** Dashboard, Organizations, Contacts, Deals and Pipeline.
- **Records:** organizations, contacts, deals, and activities with follow-ups.
- **Stack:** a React frontend talks to a FastAPI backend over a JSON API. The backend keeps everything in a local SQLite file.
- **Sample data:** it starts with realistic sample data, and one command resets to it after saving a backup.

What isn't in Accountable yet is listed in section 2.12. Questions still waiting for the owner's answer are in section 4.

## 2. Requirements

### 2.1 Everywhere

- **R1. Navigation.**
  - A navigation rail down the left of every page links to the five sections. The current section is marked.
  - Every page has its own address, so refresh, the browser's back button and bookmarks all work.
  - Search, sort, page and filter are kept in the address too.
- **R2. Tables.** The organizations, contacts and deals tables each have:
  - a search box that filters as you type;
  - column headings that sort when clicked: ascending, then descending;
  - an Add button;
  - an Edit and a Delete button on each row;
  - a link on each row's name that opens the record's page;
  - pages of 50 rows, loaded from the server, with "1–50 of 1,240" and Previous and Next.

  Only these three tables have search, sort, paging, add, edit and delete. The lists of contacts and deals on record pages (R16, R18) are short linked lists, each with an Add button that fills in the link.
- **R3. Forms.**
  - Adding and editing happen in a dialog.
  - Each field has a visible label. Required fields are marked.
  - Invalid input gets a plain message under the field when Save is pressed, and focus moves to the first invalid field.
  - The server checks everything again. A rule the server rejects shows beside its field in the same way.
- **R4. Deleting.**
  - Delete always asks first.
  - When other records are in the way, the prompt lists them, each as a link, up to 10 with "and 4 more", and offers only Close.
  - When the record can go, the prompt says what goes with it, such as "This also deletes 6 activities", and offers Delete and Cancel.
  - The blocking rules are in R30.
- **R5. Formats.**
  - Dates read like 9 Dec 2026 in text, and dd/mm/yyyy in date fields, whatever language Chrome is set to.
  - Times use the 24-hour clock, like 14:30.
  - Everything shows in the computer's local time zone.
  - Money reads like $12,500. Chart axes may shorten it to $1.2M, with the full figure in the tooltip.
  - Probabilities read like 40%.
- **R6. Errors.**
  - The app never shows a raw error, a stack trace or a blank screen.
  - A failed save keeps the form open, with its message.
  - If the server can't be reached, a banner says so and how to fix it.
  - A record that no longer exists shows a "not found" page that links back to its section.
  - A page that fails to draw shows a message with a Reload button.
- **R7. Confirmations.** A save, a move or a delete gets a short toast, such as "Deal saved." It disappears on its own.

### 2.2 Dashboard

The landing page at `/`. All figures come from the current data and are fresh each time the page opens.

- **R8. Headline figures.**
  - **Revenue won, last 12 months:** the total and the number of deals. This is the dashboard's lead figure.
  - **Won this month:** revenue won this month, with the number of deals and last month's figure for comparison.
  - **Open pipeline:** the total value of open deals and how many there are (with R11).
  - **Expected revenue:** the sum of each open deal's value times its probability (with R11).
  - **Follow-ups due:** two badges at the top of the follow-ups: the overdue count, in Raspberry when it isn't zero, and the count due in the next 7 days.
- **R9. Revenue won** (bar chart). Revenue won in each of the last 12 months, the current month included. It's grouped by close date.
- **R10. Deals added and won** (line chart). For each of the last 12 months, the number of deals added and the number won.
- **R11. Open pipeline** (the pipeline visual).
  - It shows the open deals' total value, expected revenue and count.
  - Below them, one bar is split into New, Qualified, Proposal and Negotiation, in proportion to each stage's value. Each part shows its value, in the stage's colour.
  - A key under the bar gives each stage's deal count and expected revenue.
  - "View pipeline" opens the board.
- **R12. Sales funnel.**
  - It covers deals added in the last 12 months, with one bar per stage: New, Qualified, Proposal, Negotiation and Won.
  - Each bar shows the total value of the deals that reached that stage, how many deals that is, and the percentage carried on from the stage before.
  - A deal reaches New and every stage up to the furthest it has been, judged from its current stage and its stage history.
  - Lost isn't on the ladder. A lost deal counts up to the furthest stage it reached before it was lost.
- **R13. Follow-ups.**
  - The overdue follow-ups come first, oldest first. Then those due today or in the next 7 days, soonest first.
  - Each shows:
    - its type;
    - its description;
    - the contact or deal it's on, as a link;
    - when it's due, such as "3 days overdue", "Today" or "Fri 12 Dec";
    - a Done checkbox.
  - The first 4 overdue and the first 3 upcoming are listed. "Show 4 more overdue" and "Show 9 more" reveal the rest in place.
  - Ticking Done removes it from the list.
  - When there are none: "Nothing due in the next 7 days."
- **R14. Recent activity.** The 5 latest entries, newest first. These are activities that have happened, and stage changes. Each shows what happened, with its record as a link, and when, such as "Moved Website rebuild from Proposal to Negotiation" and "Today, 14:05".

### 2.3 Organizations

- **R15. Table** at `/organizations`.
  - **Columns:** Name, Industry, Website, Contacts (count), Open deals (count) and Open value.
  - **Search** matches the name, industry and website.
  - **Default sort:** name, A to Z.
- **R16. Page** at `/organizations/:id`. It shows:
  - the name, website (opens in a new tab), industry and notes;
  - the open value and the value won to date;
  - its contacts, with name, job title and status;
  - its deals, with name, stage, value and close date.

  Each list has an Add button that starts the form with this organization filled in. The page has Edit and Delete.

### 2.4 Contacts

- **R17. Table** at `/contacts`.
  - **Columns:** Name, Organization, Job title, Email, Phone and Status.
  - **Status filter:** All, Leads, Qualified and Customers, each with its count.
  - **Search** matches the name, email, phone, job title and organization name.
  - **Default sort:** name, A to Z.
- **R18. Page** at `/contacts/:id`. It shows:
  - the name, status, job title, organization (as a link), email (a mail link) and phone;
  - the deals where this person is the main contact;
  - the timeline (R26).

  It has Edit, Delete, Log activity, and Add deal. Add deal appears only when the contact has an organization, and it fills in the organization and contact.

### 2.5 Deals

- **R19. Table** at `/deals`.
  - **Columns:** Name, Organization, Main contact, Stage, Value, Probability and Close date.
  - **Filter:** All, Open, Won and Lost.
  - **Search** matches the deal name, organization name and main contact name.
  - **Default sort:** close date, latest first.
  - A late deal (R33) shows its close date in Raspberry with a "Late" badge.
- **R20. Page** at `/deals/:id`. It shows:
  - the name, stage, value, probability, expected revenue and close date, with the late badge if it applies;
  - the organization and main contact, as links;
  - a "Stage" control that moves the deal, like a drag on the board does;
  - the timeline (R26).

  It has Edit, Delete and Log activity.

### 2.6 Pipeline

- **R21. Board** at `/pipeline`.
  - There's one column per stage, in order: New, Qualified, Proposal, Negotiation, Won and Lost.
  - Won and Lost hold only deals whose close date is within the last 90 days, today included, or later.
- **R22. Cards.**
  - Each card shows the deal's name, organization, value and close date, and the late badge if it applies.
  - If the deal has a main contact, the card shows their initials. The contact's full name is the initials' tooltip and accessible name.
  - Clicking a card, or pressing Enter on it, opens the deal.
- **R23. Moving.**
  - **Between columns:** dragging a card to another column moves the deal to that stage (R29) at the spot where it's dropped.
  - **Within a column:** dragging a card up or down changes its place.
  - **Keyboard:** Space picks a focused card up, the arrow keys move it within and between columns, Space drops it, and Escape cancels. A screen reader hears each step.
  - **Persistence:** the new place and stage are saved and stay after a refresh.
  - **Figures:** the board's and the columns' figures change the moment the card lands. If the save fails, the card goes back and a toast says why.
- **R24. Figures.**
  - **Board:** the open deals' total value, expected revenue and count.
  - **Each column:** its own count, total value and expected revenue.
  - **Won and Lost:** their own count and total, for the cards shown. These aren't counted in the board's figures.
- **R25. Adding.**
  - Every column has an Add deal button. It opens the deal form at that stage.
  - The board's header has one more Add deal button, which opens the form at New.
  - The new deal goes to the top of the column.
  - A deal whose stage changes anywhere other than the board also goes to the top of its new column.

### 2.7 Activities and timelines

- **R26. Timelines.**
  - A contact's or deal's timeline lists its activities and stage changes, newest first, by when they happened.
  - A contact's timeline also includes everything on the deals where they're the main contact. Each of those entries is labelled "On Website rebuild" with a link to the deal.
  - The timeline shows 50 entries, then "Show older".
- **R27. Logging.**
  - A "Log activity" panel sits at the top of each timeline. It has:
    - **Type:** Note, Call or Email. Defaults to Note.
    - **Description:** required.
    - **When:** date and time. Defaults to now; a future time is allowed for something planned.
    - **Follow-up date:** optional.
  - The activity belongs to the contact or deal whose page it's logged on.
- **R28. Follow-ups and editing.**
  - An activity with a follow-up date shows it as a chip: due, overdue in Raspberry, or done.
  - The entry has a Done checkbox while its follow-up is open.
  - Activities can be edited, including their follow-up and Done, in a dialog, and deleted after a prompt.
  - Stage-change entries have no edit or delete.

### 2.8 Rules

- **R29. Stage changes.** When a deal's stage changes, by drag, the Stage control or the edit form:
  - **Probability:** it takes the new stage's usual probability.

    | Stage | New | Qualified | Proposal | Negotiation | Won | Lost |
    |---|---|---|---|---|---|---|
    | Probability | 5% | 20% | 40% | 70% | 100% | 0% |

    In the edit form, picking a stage fills in its usual probability. It can then be changed by hand for an open stage.
  - **Probability set by hand:** kept until the stage changes. On Won and Lost the probability is fixed.
  - **Close date:** moving to Won or Lost sets it to today. It stays editable. Moving back to an open stage leaves it as it is.
  - **Timeline:** an entry "Moved from Proposal to Negotiation" is recorded with the time. Adding a deal records no entry.
  - **Promotion:** moving to Won makes the main contact a customer (R31).
- **R30. Deleting.**
  - **Blocked:** an organization that has any contacts or deals, or a contact that's the main contact on any deal. The prompt names the records in the way.
  - **Allowed:** a contact's or deal's own activities are deleted with it, and a deal's stage history too. The prompt gives the number of activities.
- **R31. Promotion.**
  - Whenever a deal is saved at Won with a main contact who isn't a customer, that contact becomes a customer, and the toast says so: "Priya Shah is now a customer." That covers moving a deal to Won, adding a deal at Won, and setting the main contact on a deal that's already won.
  - A contact's status is never lowered automatically.
- **R32. Links.**
  - A deal must have an organization.
  - Its main contact, if set, must belong to that organization. Changing a deal's organization in the form clears a main contact who doesn't belong to the new one.
  - So a contact with no organization can't be a deal's main contact. To sell to an individual, the salesperson adds an organization named after them, such as "Sam Lee (sole trader)" (open question 2).
  - A contact who's the main contact on any deal can't move to another organization. The save is blocked, and the message names the deals, as deletes do (open question 1).
- **R33. Late.** A deal is late when it's open (New to Negotiation) and its close date is before today. The badge says "Late", and its tooltip and accessible name say "12 days late".
- **R34. Follow-up due dates.**
  - **Overdue:** the follow-up date is before today and it isn't done.
  - **Upcoming:** the date is today or in the next 7 days, today + 7 included.
  - **Later:** it isn't on the dashboard, but its timeline entry still shows it.
- **R35. Today.** "Today" is the date in the browser's time zone. Every request sends that time zone, so the server agrees with the screen.

### 2.9 Records and their fields

All text is trimmed. An empty optional field is stored as empty, not as spaces.

| Record | Field | Rule | Message when invalid |
|---|---|---|---|
| Organization | Name | Required, up to 200 characters, unique ignoring capitals | "Enter a name." / "There's already an organization called Northwind." |
| | Website | Optional, up to 300 characters, a web address such as northwind.com. `https://` is added if it's left off. | "Enter a web address like northwind.com." |
| | Industry | Optional, up to 100 characters. Earlier answers are suggested. | |
| | Notes | Optional, up to 5,000 characters | |
| Contact | Name | Required, up to 200 characters | "Enter a name." |
| | Email | Optional, a valid email address, up to 254 characters | "Enter an email address like name@example.com." |
| | Phone | Optional, up to 40 characters: digits, spaces and `+ - ( )`, with at least 6 digits | "Enter a phone number using digits, spaces and + - ( )." |
| | Job title | Optional, up to 100 characters | |
| | Organization | Optional. Picked from a searchable list. Can't change while the contact is a deal's main contact (R32). | "Choose an organization from the list." / "Priya Shah is the main contact on 2 deals at Northwind. Choose another main contact on those deals first." |
| | Status | Lead, Qualified or Customer. Defaults to Lead. | |
| Deal | Name | Required, up to 200 characters | "Enter a name." |
| | Organization | Required. Picked from a searchable list. | "Choose an organization." |
| | Main contact | Optional. Picked from that organization's contacts. | "Choose someone who works at Northwind." |
| | Stage | Required. Defaults to New, or to the column it's added in. | |
| | Value | Required, a whole number of dollars from 0 to 100,000,000. "$12,500" and "12500" are both accepted. | "Enter a whole number of dollars, 0 or more." |
| | Probability | Required, a whole number from 0 to 100. Fixed on Won and Lost. | "Enter a percentage from 0 to 100." |
| | Close date | Required, between 2000 and 2100. Defaults to 30 days from today, or to today for a deal added at Won or Lost. | "Enter a date like 09/12/2026." |
| Activity | Type | Note, Call or Email | |
| | Description | Required, up to 5,000 characters | "Describe what happened." |
| | When | Required, a date and time | "Enter a date and time." |
| | Follow-up date | Optional | "Enter a date like 09/12/2026." |
| | Done | Only when there's a follow-up date | |

### 2.10 Sample data and reset

- **R36. Contents.** The sample data portrays a B2B consultancy selling projects and retainers to mid-sized companies. Everything is fictional and dated relative to the day it's loaded, so it always looks current.
  - **Organizations:** about 30, across Software, Healthcare, Retail, Manufacturing, Financial services, Education, Logistics and Hospitality.
  - **Contacts:** about 110: around 40 leads, 30 qualified and 40 customers. About 8 have no organization.
  - **Open deals:** about 80 deals in all, valued between $5,000 and $150,000, with sales cycles of one to four months. Around 40 are open across the four open stages, with about 6 late and the rest due in the next four months.
  - **Closed deals:** about 28 won and 12 lost, spread over the past 12 months, with some in the last 90 days.
  - **Stage history:** every deal's history matches its stage.
  - **Activities:** about 450 notes, calls and emails over the past 12 months, on both contacts and deals. About 8 follow-ups are overdue, 12 are due in the next 7 days, some are later, and many are done.
  - **Repeatable:** the same names and amounts every time.
- **R37. First start.** A new database is created and filled with the sample data. An existing database is never refilled automatically, even if it's empty.
- **R38. Reset.** `npm run seed`:
  1. copies the current database to `data/backups/accountable-YYYY-MM-DD-HHMMSS.db`;
  2. prints that path;
  3. replaces all data with fresh sample data in one transaction.

  It works while the app is running. A refresh then shows the new data.

### 2.11 Quality

- **R39. Speed.**
  - With the sample data, every screen loads and every action responds in under a second on an ordinary laptop. `npm run dev` runs development servers, so the very first page load after a start can take a few seconds while the frontend is prepared. The one-second target is measured after that first load.
  - With about 2,000 organizations, 5,000 contacts, 2,000 deals and 20,000 activities, every API call answers in under 300 ms and the app still feels instant.
- **R40. Keyboard and contrast.**
  - Everything can be done with the keyboard: navigation, tables, forms, dialogs, the date picker, timelines and moving cards.
  - Focus is always visible.
  - Dialogs hold focus and give it back when they close.
  - A "Skip to content" link leads each page.
  - All text meets WCAG AA contrast: 4.5:1, or 3:1 for large text.
- **R41. Persistence.** Every change is saved to the database as it's made, and survives a refresh and a restart.
- **R42. Offline.** Nothing is loaded from the internet once installed, including fonts.
- **R43. Platforms.**
  - Runs on Mac, Linux and Windows.
  - Supports the latest Google Chrome.
  - Light mode, laid out for laptop and desktop screens 1280 pixels wide and up, and usable down to 1024. The pipeline scrolls sideways if needed.
- **R44. Privacy.** The servers listen on this computer only (`127.0.0.1`), since there's no sign-in.

### 2.12 Not in Accountable yet

The following come later, if at all:

- sign-in, user accounts, several people sharing the same data, and a record of who did what;
- reaching Accountable from anywhere but the computer it runs on;
- dark mode, and a layout for phones;
- AI features;
- email, calendar and phone integrations;
- currencies other than US dollars;
- reports beyond the dashboard;
- tags and custom fields;
- changing the pipeline stages;
- importing and exporting;
- undo;
- a timeline on organization pages;
- filters on the pipeline board.

## 3. Design

### 3.1 Architecture

```
Chrome ──> Vite dev server (127.0.0.1:5173) ──/api──> FastAPI (127.0.0.1:8000) ──> SQLite file
           React app                                   routes → services → queries
```

- **Requests:** the frontend calls `/api/...`, and Vite passes those calls to the backend, so there's one address to open.
- **Backend layers:**
  - **Routes** are thin. They check the input with Pydantic, call a service and return its result.
  - **Services** hold the rules in section 2.8 as plain functions that take a clock. They're unit-tested without a database.
  - **Queries** use SQLAlchemy Core only. There's no raw SQL and no ORM.
- **Database:** SQLite, with foreign keys on and WAL mode. The file is `data/accountable.db`, and git already ignores `*.db`.
- **Migrations:** Alembic, written with its table operations rather than SQL. They run on every start. Every database change goes through a migration, from the first release on, so the salesperson's real data survives upgrades.
- **Today:** the frontend sends `X-Time-Zone`, such as `Europe/London`, on every request, and the backend works out today's date in that zone. The `tzdata` package makes this work on Windows. When the app is deployed later, today's date will still be the user's.

Repository layout:

```
package.json            root scripts; workspaces: ["frontend"]
pyproject.toml, uv.lock
backend/
  accountable/
    main.py             app, routers, error handlers
    config.py           database path, ports (from environment variables)
    clock.py            today and now, in the request's time zone
    tables.py           SQLAlchemy Core table definitions
    rules.py            probabilities, late, follow-up buckets, promotion, funnel
    services/           organizations, contacts, deals, activities, pipeline, dashboard
    queries/            one module per table, plus timeline and dashboard queries
    api/                one router per section
    seed/               sample data, reset with backup
  migrations/           Alembic
  tests/
frontend/
  src/
    main.tsx, App.tsx, routes.tsx
    api/                typed fetch client and TanStack Query hooks
    pages/              Dashboard, Organizations, OrganizationPage, Contacts, ...
    components/         DataTable, FormDialog, DeleteDialog, Timeline, PipelineBoard, charts/
    lib/                format.ts (dates, money), stages.ts, validation
    styles/             tokens.css, global.css
e2e/
  playwright.config.ts
  tests/
data/                   accountable.db and backups/ (created on first run, ignored by git)
```

### 3.2 Libraries

The stack asks for popular, well-supported libraries in place of custom code.

| Need | Library |
|---|---|
| Routing | React Router |
| Server data, caching, instant updates | TanStack Query |
| Tables (sorting, paging with the server) | TanStack Table, rendering a plain `<table>` |
| Dialogs, menus, combo boxes, date picker, checkboxes, toasts | React Aria Components. Date fields use the `en-GB` locale so they read dd/mm/yyyy. |
| Forms and validation | React Hook Form with Zod |
| Charts | Recharts |
| Pipeline drag and drop | `@hello-pangea/dnd`, built for boards of lists, with keyboard dragging, screen-reader announcements and a virtual-list mode |
| Icons | Lucide |
| Fonts, bundled | The Fontsource packages for Instrument Sans, Instrument Serif and JetBrains Mono |
| Running both servers | `concurrently` |
| Backend | FastAPI, Uvicorn, Pydantic with `email-validator`, SQLAlchemy Core, Alembic, `tzdata` |
| Tests | Vitest with Testing Library, pytest, Playwright Test, and `@axe-core/playwright` for accessibility scans |

- **Money:** formatted with `Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })`, so it always reads $12,500, never US$12,500.
- **Dates:** formatted with `en-GB`.

### 3.3 Data model

All IDs are integer keys. `created_at` and `updated_at` are UTC timestamps on every table, ready for "who changed what" later.

**organizations**

| Column | Type | Notes |
|---|---|---|
| id | integer | primary key |
| name | text, NOCASE | not null, unique |
| website | text | nullable |
| industry | text | nullable |
| notes | text | nullable |

**contacts**

| Column | Type | Notes |
|---|---|---|
| id | integer | primary key |
| name | text | not null |
| email | text | nullable |
| phone | text | nullable |
| job_title | text | nullable |
| organization_id | integer | nullable, FK organizations, ON DELETE RESTRICT |
| status | text | `lead`, `qualified` or `customer`, CHECK |

**deals**

| Column | Type | Notes |
|---|---|---|
| id | integer | primary key |
| name | text | not null |
| organization_id | integer | not null, FK organizations, ON DELETE RESTRICT |
| main_contact_id | integer | nullable, FK contacts, ON DELETE RESTRICT |
| stage | text | `new`, `qualified`, `proposal`, `negotiation`, `won` or `lost`, CHECK |
| value | integer | whole dollars, CHECK 0–100,000,000 |
| probability | integer | CHECK 0–100 |
| close_date | date | not null |
| position | real | order within the stage, smallest at the top |

**activities**

| Column | Type | Notes |
|---|---|---|
| id | integer | primary key |
| type | text | `note`, `call` or `email`, CHECK |
| contact_id | integer | nullable, FK contacts, ON DELETE CASCADE |
| deal_id | integer | nullable, FK deals, ON DELETE CASCADE |
| description | text | not null |
| occurred_at | timestamp | UTC |
| follow_up_date | date | nullable |
| follow_up_done | boolean | not null, default false |

A CHECK makes sure exactly one of `contact_id` and `deal_id` is set.

**stage_changes**

| Column | Type | Notes |
|---|---|---|
| id | integer | primary key |
| deal_id | integer | not null, FK deals, ON DELETE CASCADE |
| from_stage | text | |
| to_stage | text | |
| changed_at | timestamp | UTC |

**Indexes**

- `contacts`: (organization_id), (status, name)
- `deals`: (organization_id), (main_contact_id), (stage, position), (close_date)
- `activities`: (contact_id, occurred_at), (deal_id, occurred_at), (follow_up_done, follow_up_date)
- `stage_changes`: (deal_id, changed_at), (changed_at)

**How the rules use the data**

- **Main contact's organization:** checked in the deal service. SQLite can't express it as a constraint.
- **Positions:**
  - A card dropped between two others gets the midpoint of their positions.
  - At the top of a column, it gets the smallest position minus 1,024. At the bottom, the largest plus 1,024.
  - If two neighbours' positions get too close to split, the column is renumbered 1,024 apart in the same transaction.
- **Funnel:** a deal's furthest stage is the highest open stage or Won found in its current stage and its stage history.

### 3.4 API

All under `/api`, as JSON.

**Lists** take `search`, `sort`, `dir` (`asc` or `desc`), `page` and `page_size` (default 50, at most 100). They return `{ items, total }`.

| Method and path | Purpose |
|---|---|
| `GET /organizations` | Table (R15) |
| `POST /organizations` | Add |
| `GET /organizations/{id}` | Page, with its contacts and deals (R16) |
| `PATCH /organizations/{id}` | Edit |
| `GET /organizations/{id}/delete-check` | What blocks deleting it, or what goes with it |
| `DELETE /organizations/{id}` | Delete; 409 with the blockers if blocked |
| `GET /organizations/options?search=` | Up to 20 matches for pickers |
| `GET /organizations/industries` | Industries already used, for suggestions |
| `GET /contacts?status=` | Table (R17), with counts per status |
| `POST`, `GET`, `PATCH`, `DELETE /contacts/{id}` | Same pattern; the page includes the deals where they're main contact |
| `GET /contacts/{id}/delete-check` | As for organizations |
| `GET /contacts/options?organization_id=&search=` | Main contact picker |
| `GET /contacts/{id}/timeline?before=` | Timeline, 50 at a time (R26) |
| `GET /deals?show=all\|open\|won\|lost` | Table (R19) |
| `POST`, `GET`, `PATCH`, `DELETE /deals/{id}` | Same pattern |
| `GET /deals/{id}/delete-check` | As for organizations |
| `POST /deals/{id}/move` | `{ stage, above_id, below_id }`: the cards it was dropped between |
| `GET /deals/{id}/timeline?before=` | Timeline |
| `GET /pipeline` | Columns with cards and figures (R21–R24) |
| `POST /activities` | Log, with `contact_id` or `deal_id` |
| `PATCH /activities/{id}`, `DELETE /activities/{id}` | Edit, mark done, delete |
| `GET /dashboard` | Every dashboard figure in one response (R8–R14) |
| `GET /health` | For startup and tests |

**Deal saves.** Every response for a deal save includes `promoted_contact` (`{ id, name }` or null), so the toast can name them.

**Errors.**

- **422:** `{ "errors": { "<field>": "<plain message>" } }`, using the messages in section 2.9. Pydantic's own messages are translated, and never shown raw.
- **404:** `{ "message": "This deal doesn't exist." }`
- **409:** `{ "message": "...", "blockers": [{ "type": "contact", "id": 4, "name": "Priya Shah" }] }`
- **500:** `{ "message": "Something went wrong. Try again." }`. The detail goes to the server's log only.

### 3.5 Visual design

The brand skill (`.claude/skills/brand`) governs, ahead of any general design guidance. This section applies it.

**Chosen design: Mockup B, "Midnight rail".** It's in `docs/mockups/mockup-b.html`, with its screenshot beside it. The owner chose it on 9 Dec 2026 over A, "Clear desk", and C, "Top bar", for two reasons:

- **The navigation rail:** the narrow bar of icons down the left.
- **The Sales funnel chart:** centred bars that narrow stage by stage, each with its value inside and the percentage carried on beside it.

Keep both as they are in the mockup. The design sets:

- a dark Midnight navigation rail on the left;
- a dashboard led by revenue, with the day's follow-ups and recent activity in a panel of their own on the right;
- the open pipeline as one bar split by stage, on the dashboard and above the board;
- pipeline columns tinted in their stage's colour.

The mockup draws its charts by hand from sample data. Where it and this section differ, this section wins. For example, the mockup's secondary text is a shade lighter than `--ink-muted` below.

**Tokens.** All colours, fonts, sizes, radii and shadows live as CSS custom properties in `frontend/src/styles/tokens.css`. Components use the tokens, never raw values, so dark mode can be added later in one place.

**Colours** (contrast measured against white):

| Token | Value | Use |
|---|---|---|
| `--page` | `#F0F4F5` | Page background |
| `--panel` | `#FFFFFF` | Panels, cards, dialogs, tables |
| `--ink` | `#073B4C` Midnight | Body text and headings (12.1:1) |
| `--ink-muted` | `#3F5F69` | Secondary text, table headings, axis labels (6.9:1; 6.2:1 on the page; at least 5.4:1 on every stage tint) |
| `--rail` | `#073B4C` Midnight | Navigation rail background |
| `--rail-ink` | `#CDD8DB` Sea Mist | Rail icons and labels (8.3:1 on Midnight). The current section's label is white (12.1:1). |
| `--line` | `#E3EAEC` | Hairlines between table rows, inside panels only |
| `--sea-green` | `#06D6A0` | Primary buttons (Midnight text, 6.4:1), New, charts |
| `--sea-green-text` | `#04775A` | Sea Green as text (5.54:1) |
| `--marigold` | `#FFC145` | Qualified, second chart series (Midnight text, 7.5:1) |
| `--marigold-text` | `#8A5A00` | Marigold as text (5.93:1) |
| `--coral` | `#F78C6B` | Proposal, third chart series (Midnight text, 5.1:1) |
| `--coral-text` | `#B4461F` | Coral as text (5.47:1) |
| `--cerulean` | `#118AB2` | Negotiation, information, large text only with white |
| `--cerulean-strong` | `#0E7396` | Links, focus ring, small white text on Cerulean (5.37:1) |
| `--raspberry` | `#EF476F` | Alerts in charts and large shapes |
| `--raspberry-strong` | `#C8234D` | Late and overdue text, error messages, Delete buttons with white text (5.52:1) |
| `--sea-mist` | `#CDD8DB` | Lost, empty states, disabled controls (Midnight text, 8.3:1) |

**Stage colours** are used for chips, column tints, the stage bar and the funnel. Wherever a label sits inside a stage colour, it uses the chip style, so Negotiation's parts use `--cerulean-strong` with white text.

| Stage | Colour | Chip style | Column tint, over the page |
|---|---|---|---|
| New | Sea Green | Midnight text | `rgb(6 214 160 / 13%)` |
| Qualified | Marigold | Midnight text | `rgb(255 193 69 / 20%)` |
| Proposal | Coral | Midnight text | `rgb(247 140 107 / 16%)` |
| Negotiation | Cerulean | White text on `--cerulean-strong` | `rgb(17 138 178 / 11%)` |
| Won | Midnight | White text | `rgb(7 59 76 / 7%)` |
| Lost | Sea Mist | Midnight text | `rgb(205 216 219 / 55%)` |

Midnight text on every tint is at least 9.4:1.

**Contact status colours:**

| Status | Colour |
|---|---|
| Lead | Marigold |
| Qualified | Coral |
| Customer | Sea Green |

Each has Midnight text.

**Type:**

- **Instrument Sans:** all headings and body text. Page titles 28px semibold; panel titles 18px semibold; body 15px; small labels 13px.
- **JetBrains Mono:** all numbers, so columns line up. That covers money, counts, percentages and dates in tables, the dashboard's lead figure at 44px, and its other headline figures at 24–28px.
- **Instrument Serif:** used sparingly, for today's date in the dashboard's header, and empty-state lines. Never for labels or figures.

**Shapes:**

- Panels and pipeline columns have 16px rounded corners, and cards 12px. Panels and cards are white, with no outline and a soft shadow (`0 1px 2px rgb(7 59 76 / 6%), 0 4px 16px rgb(7 59 76 / 6%)`).
- Controls have 8px corners. Chips are pills.
- No coloured stripe down one edge of a card or panel, and no single rule across the top of the page.
- Gradients aren't used, except perhaps a subtle one in a chart's area fill.

**Focus:** a 2px `--cerulean-strong` outline with a 2px gap, on every focusable element. It's never removed.

**Layout:**

- **Navigation rail:** fixed on the left, 88px wide, in `--rail`, and as tall as the window.
  - At the top, the Accountable mark, a Sea Green rounded square, links to the dashboard. Its accessible name is "Accountable".
  - Below it are the five sections, each a Lucide icon above an 11px label in `--rail-ink`.
  - The current section has a Sea Green pill behind its icon, with the icon in Midnight and the label in white, semibold.
- **Main area:** on the page background, with 28px padding, a page header (title, record count, primary action) and white panels.
- **Width:** content up to 1440px wide.

**Screens:**

- **Dashboard:** a header with "Dashboard" on the left and today's date on the right, then two columns.
  - **Main column:**
    - **Revenue panel:** the 12-month total as the lead figure, with Won this month below it, beside the Revenue won bar chart.
    - **Open pipeline panel:** the open value, expected revenue and open deals, with "View pipeline" at the right. The stage bar (28px tall) runs below them, with the key under it.
    - **Sales funnel** beside **Deals added and won**. The funnel's bars are centred, each with its value inside. The stage and deal count are on the left, and the percentage carried on is at the right.
  - **"Your day" panel**, 372px wide on the right: Follow-ups with their two badges, then Recent activity.

  Charts have a title, a one-line summary for screen readers, and keyboard-reachable tooltips. Chart series follow the brand order: Sea Green, then Marigold, then Coral. Every chart names its series in a legend or with labels, never by colour alone. Marigold is only 1.6:1 against white, and Coral and Marigold are hard to tell apart.
- **Tables:**
  - one white panel holding the search box, the filter where there is one, the table and the pager;
  - 48px rows, with a hover tint;
  - sortable headings that show an arrow and set `aria-sort`;
  - Edit and Delete as labelled icon buttons at the end of each row.
- **Record pages:**
  - a header with the name, chips and actions;
  - a details panel on the left, a third of the width, with the linked records below it;
  - the timeline on the right, with the Log activity panel at its top.
  - Each timeline entry shows a type icon, the description, the time, and the follow-up chip. On a contact's page, a deal label appears where it applies.
- **Pipeline:**
  - **Board header:** one white panel with the title, the open figures and an Add deal button. The same stage bar as the dashboard runs below them.
  - **Columns:** six columns with 16px rounded corners, each tinted in its stage's colour.
    - The head has the stage chip and the count, then the total value, then the expected revenue. Won and Lost say "Closed in the last 90 days" instead.
    - An Add deal button sits under the head, in translucent white.
  - **Cards:** white with a small shadow. Each card shows:
    - the name and organization;
    - a "12 days late" badge in `--raspberry-strong` when the deal is late;
    - the value;
    - the main contact's initials in a circle;
    - the close date with a calendar icon, in `--raspberry-strong` when late.

    There are no coloured edges.
  - **Dragging:** the card tilts slightly and lifts with a stronger shadow. The drop spot shows as a darker gap in the column.
- **Dialogs:** 560px wide, with the title, fields in one column, and Cancel and Save at the bottom right. Delete dialogs use a `--raspberry-strong` Delete button.

### 3.6 Words

Plain business English in sentence case, with short labels, no jargon and no exclamation marks. People aren't referred to by pronoun; their name is used instead.

**Buttons:** "Add organization", "Add contact", "Add deal", "Log activity", "Save", "Cancel", "Delete deal", "Close".

**Delete prompts:**

- **Can go:**
  - **Title:** "Delete Website rebuild?"
  - **Body:** "This also deletes 4 activities and the deal's stage history. You can't undo this."
- **Blocked:**
  - **Title:** "Northwind can't be deleted yet"
  - **Body:** "It still has 3 contacts and 2 deals. Delete them or move them to another organization first." The list follows.

**Empty and search states:**

- "No deals yet." with an Add deal button.
- "No contacts match “smith”."

**Toasts:**

- "Organization saved."
- "Moved to Won. Priya Shah is now a customer."
- "Follow-up marked done."

**Problems:**

- **Server unreachable:** "Accountable can't reach its server. Check that it's still running, then try again."
- **Not found:** "This contact doesn't exist. It may have been deleted." with "Back to contacts".
- **Page fails:** "This page couldn't be shown." with "Reload page".

### 3.7 Commands and settings

| Command | What it does |
|---|---|
| `npm install` | Once, after Node.js 24+, uv and Chrome are installed. Installs the frontend and test packages. The steps go in `docs/STATUS.md`. |
| `npm run dev` | Runs the migrations, then starts the backend and frontend together with `concurrently`. It creates and fills the database on the first start, prints "Accountable is running at http://localhost:5173" and opens it. Ctrl+C stops both. |
| `npm test` | Runs Vitest, then pytest, then Playwright, and fails if any test fails or if unit test coverage falls below 80%. Needs nothing else running. |
| `npm run check` | Runs every check and fails if any fails: Prettier and ESLint (the recommended TypeScript, React Hooks and accessibility rules) for the frontend and the end-to-end tests; `ruff format` and `ruff check` for the backend; a cyclomatic complexity of at most 15 per function (ESLint's `complexity`, ruff's `C901`); `tsc` and `ty`; gitleaks over every commit on every branch and every file in the folder, allowing only the git-ignored `.env`; then everything `npm test` runs. It carries on after a failure and lists what failed at the end. |
| `npm run check:quick` | `npm run check` without the end-to-end tests. |
| `npm run format` | Fixes the formatting with Prettier and ruff, including the order of Python imports. |
| `npm run seed` | The reset in R38. |

**Environment variables** (no `.env` file is needed):

| Variable | Default |
|---|---|
| `ACCOUNTABLE_DB_PATH` | `data/accountable.db` |
| `ACCOUNTABLE_API_PORT` | `8000` |
| `ACCOUNTABLE_WEB_PORT` | `5173` |

The tests set these to their own temporary database and their own ports.

**Hooks.** `npm install` installs a git pre-commit hook with lefthook, set up in `lefthook.yml`. It formats the staged files with Prettier and ruff and stages the result. Then it runs ESLint and `ruff check` on the staged files, `tsc` and `ty` over each project, and gitleaks over the staged changes. It skips the tests so that it stays quick. Claude Code has two hooks of its own in `.claude/settings.json`, with their scripts in `scripts/agent-hooks/`. When Claude finishes a turn, `npm run check:quick` runs, and a failure goes back to Claude to fix, at most once per turn. And Claude can't change `.env` or its variants, apart from `.env.example`, either with its file tools or with a shell command that names the file.

**Continuous integration.** `.github/workflows/ci.yml` runs one job, `check`, on GitHub's Ubuntu runner on every push to any branch. First it installs gitleaks and scans every commit on every branch and every file, so a leaked secret fails the run before anything else is installed. Then it installs Node 26 and the latest uv and runs `npm run check`, with the Google Chrome already on the runner. When a run fails, it keeps the Playwright report as an artifact. It needs no secrets.

### 3.8 Tests

**Coverage.** The unit tests cover at least 80% of the frontend's code and 80% of the backend's, by lines, statements, branches and functions. The thresholds are in `frontend/vite.config.ts` and `pyproject.toml`.

**Backend (pytest).**

- **Rules:**
  - each stage's probability;
  - a probability set by hand kept until the stage changes;
  - close date set on Won and Lost, and unchanged on reopening;
  - promotion in all three cases, and never lowering a status;
  - late and not late at the boundary;
  - follow-up buckets at yesterday, today, +7 and +8;
  - the 90-day window at the boundary;
  - the funnel's furthest stage, including lost deals and deals added mid-ladder.
- **API:**
  - add, read, edit and delete for each record;
  - every validation message in section 2.9;
  - delete blockers and cascades;
  - a main contact from another organization rejected;
  - a main contact moving organization blocked;
  - search, sort and paging;
  - timelines merging activities, stage changes and the main contact's deal entries;
  - positions after moves, including renumbering;
  - dashboard figures checked against a small known data set;
  - the time-zone header deciding today's date.
- **Seed:** first start fills an empty database; reset writes a backup, prints its path and reloads; the sample data is the same each run.
- **Speed:** with a generated volume data set at the sizes in R39, each list, page, pipeline and dashboard call answers in under 300 ms.

**Frontend (Vitest).**

- **Formatting:** dates (9 Dec 2026, 09/12/2026), money ($12,500, $1.2M), and "3 days overdue".
- **Deal form:** the stage fills in its probability, Won and Lost fix it, and changing the organization clears a main contact who doesn't belong.
- **Validation:** the messages for each form.
- **Pipeline:** totals recalculated after a move.
- **Follow-ups:** grouping.
- **Errors:** pages show friendly errors for 404, 409, 422 and a dead server.

**End to end (Playwright Test, installed Chrome, own servers and database).**

- **Start:** the app opens on the dashboard with sample data on every screen.
- **Tables:** for organizations, contacts and deals, add, search, sort, edit and delete, each still there after a reload.
- **Deleting:** blocked deletes name their blockers; allowed deletes give the activity count.
- **Contacts:** the status filter.
- **Pipeline:**
  - Drag a card to another column: stage and probability change on the board and in the deals table, and the totals change at once.
  - Drag within a column: the order stays after a reload.
  - Move a card with the keyboard alone.
  - Add a deal in a column.
  - Late badges show.
  - Won and Lost hold only the last 90 days.
- **Activities:**
  - Log an activity with a follow-up on a contact and on a deal. It shows in the timelines, the main contact's timeline included, and on the dashboard.
  - Mark it done and it leaves the dashboard.
- **Winning:** win a deal. Its close date is today, its contact is a customer, and the dashboard figures change.
- **Forms:** a bad email and a negative value show their messages.
- **Accessibility:** an axe scan of every page finds no contrast or keyboard problems, and Tab reaches every control with visible focus.
- **Console:** no errors in the browser's console on any page.
- **Speed:** each page with the sample data is ready in under a second, measured after the first load.

## 4. Open questions

The owner hasn't answered these yet. The spec already follows the proposed answer to each one, described below, until the owner confirms it or chooses otherwise.

1. **A contact who changes organization while they're a deal's main contact.** A deal's main contact must work at the deal's organization, so this move would break that link. R32 blocks the save and names the deals. The other option is to allow the move and clear the main contact on those deals.
2. **Individual leads can't be on a deal.** A deal needs an organization and its main contact must belong to it, so a contact with no organization can never be a main contact. R32 accepts this, and the salesperson adds an organization named after the person.
3. **Darker Cerulean and Raspberry for small white text.** White on Cerulean is 3.96:1 and white on Raspberry is 3.62:1, below the 4.5:1 that normal-size text needs. Section 3.5 keeps the brand colours for fills, charts and large text, and uses `--cerulean-strong` `#0E7396` (5.37:1) and `--raspberry-strong` `#C8234D` (5.52:1) wherever they carry small white text. The brand already asks for Sea Green and Marigold to be darkened for text, and section 3.5 does the same for Coral.
4. **Six stages, five brand colours.** Section 3.5 gives New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won Midnight and Lost Sea Mist grey. Raspberry stays free for alerts: late deals, overdue follow-ups and deleting.
