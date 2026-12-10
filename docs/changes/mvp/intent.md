# Intent: the Accountable MVP

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Proposed outcome

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. This first version, the MVP, is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

### Five sections

- **Dashboard**, the landing page: how sales are going at a glance. Deals won and revenue won month by month, the open pipeline and its expected revenue (each deal's value times its probability of close), a sales funnel showing how much value reaches each stage, recent activity, and follow-ups: the overdue ones, then those due today or in the next 7 days. It should be visually stunning, with at least a line chart, a bar chart and a visual of the pipeline. Which figures each one shows, and how, is the designer's call.
- **Organizations**: the companies we do business with. Open one to see its contacts and deals.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization and a timeline of everything that has happened with them. The timeline includes what happened on deals where they're the main contact, with each of those entries labelled with its deal.
- **Deals**: the potential sales, with each one's stage, value and close date. Open one to see its details and its timeline. A deal still open after its expected close date stands out, in the table and on its pipeline card.
- **Pipeline**: the deals as cards on a board, one column per stage. The Won and Lost columns show only the deals closed in the past 90 days, so they don't grow forever. Drag a card to another column to change the deal's stage, or within a column to change its place; a card can be dropped anywhere in a column, and it stays where it was dropped. A new deal can be added straight into a column, at that stage. The board shows the total value and expected revenue of the deals still open, and each column shows its own. Won and Lost show their own totals, but they don't count toward the board's open figures. The figures change as soon as a card moves.

Every table has a search box, columns you can sort by clicking their headings, a way to add a new record, and edit and delete on each row. That's how we add a new deal, a new lead or a new customer. Deleting asks first. A record can't be deleted while other records depend on it: an organization while it has contacts or deals, or a contact while it's the main contact on a deal. The prompt names the records in the way, so they can be deleted or moved first. A contact's or deal's own activities don't block deleting it: they're deleted along with it, and the prompt says how many.

From any contact or deal you can log an activity (a note, call or email) and give it a follow-up date. A follow-up shows on the dashboard as a task until it's marked done. Activities can be edited and deleted too. When a deal moves to another stage, including Won or Lost, an entry such as "Moved from Proposal to Negotiation" appears in its timeline and in the dashboard's recent activity by itself. When a deal is won, its main contact becomes a customer if they aren't one already. A contact's status is never lowered automatically.

### Four kinds of record

- **Organization**: a company we do business with. Name, website, industry and notes. An organization has many contacts and many deals.
- **Contact**: a person we deal with. Name, email, phone, job title, the organization they belong to (optional, since some leads are individuals), and a status (lead, qualified or customer). A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal**: a potential sale. Name, the organization it is with (required), its main contact (optional, but if set, one of that organization's contacts), its stage (New, Qualified, Proposal, Negotiation, Won or Lost), its value in US dollars, its probability of close, and its expected or actual close date. Each stage has a usual probability of close: New 5%, Qualified 20%, Proposal 40%, Negotiation 70%, Won 100% and Lost 0%. A deal takes its new stage's probability when it moves; a probability set by hand is kept until the stage changes. Moving a deal to Won or Lost sets its close date to today, which becomes its actual close date. That date can still be edited, and moving the deal back to an open stage leaves it as it is.
- **Activity**: something that happened, or needs to happen, with a contact or deal. Type (note, call or email), the one contact or one deal it relates to, a description and when it happened, and optionally a follow-up date and whether it's done.

### Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts. It portrays a B2B services business: a consultancy or agency selling projects and retainers to mid-sized companies, with deals of about $5,000 to $150,000 and sales cycles of one to four months. It has organizations across several industries, contacts at every status, deals at every stage (including deals won and lost over the past months, deals expected to close in the months ahead and a few running late), and activities with some follow-ups due soon and some overdue.

### Look and feel

The look follows Accountable's brand guidelines, which take priority over any general design guidance. The MVP is light mode, designed for a laptop or desktop screen. Dates are shown UK/European style, such as 9 Dec 2026 or 09/12/2026, in the computer's local time zone. Money is in US dollars, shown as $12,500.

## Affected users and systems

- One salesperson, who isn't technical, using Accountable on their own computer every day. Their records grow to a few thousand over time. The rest of the sales team joins later.
- No other systems are involved yet.

## Constraints

- The technology in `docs/TECH_STACK.md`.
- Node.js 24 or later, uv and Google Chrome are installed once beforehand, following short steps in `docs/STATUS.md`. After that, it runs locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to use.
- It supports the latest Google Chrome only.
- It stays instant with up to about 2,000 organizations, 5,000 contacts, 2,000 deals and 20,000 activities.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch. It first saves a timestamped copy of the current database and says where that copy is, so nothing is lost by accident.
- Not in the MVP: sign-in, user accounts or several users; a dark mode or a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Success criteria

1. Someone non-technical, with Node.js, uv and Chrome installed as `docs/STATUS.md` describes, can start Accountable with the one documented command, open it in Chrome and land on the dashboard, with sample data on every screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted, edited and deleted from their tables, and every change is still there after a refresh and after a restart. Deleting asks first, and a record that others depend on can't be deleted until those records are deleted or moved. The reset command saves a copy of the current data, then brings back the sample data.
3. Contacts can be filtered by status, and each record's page shows the records it's linked to.
4. Dragging a deal to another column on the pipeline changes its stage and its probability of close, and the deals list shows both. A card dropped anywhere in a column, including higher or lower in its own column, stays there after a refresh. The board's and the columns' totals and expected revenue change as soon as the card moves. A deal added in a column starts at that stage, late deals stand out, and the Won and Lost columns show the deals closed in the past 90 days.
5. An activity or follow-up logged on a contact or deal appears in its timeline, newest first, and so does an entry for each change of stage. A contact's timeline also shows the entries of the deals where they're the main contact. Follow-ups show on the dashboard until they're marked done: as overdue, or as upcoming when they're due in the next 7 days.
6. The dashboard's figures match the data, and they reflect a deal marked won or a new follow-up. A deal marked won or lost takes today as its close date, and winning a deal makes its main contact a customer.
7. Every screen is sharp, modern and professional, and follows the brand. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline.
8. Every form catches invalid input, such as a malformed email or a negative value, with a plain message next to the field. The app never shows a raw error or a blank screen.
9. Every action can be done with the keyboard, focus is always visible, and text meets WCAG AA contrast.
10. With the sample data, every screen loads and every action responds in under a second on an ordinary laptop.
11. Before it's called done, someone has used it end to end in a real browser, the way a salesperson would: every section and every action above, each screen checked by eye, with no errors in the browser's console. Passing tests is necessary, but it isn't enough.

## Open questions

- Sign-in, several people sharing the same data, and a record of who did what are for a later intent.
- Making Accountable available to people beyond the computer it runs on is for later too.
