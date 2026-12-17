# Intent: copilot

## Problem

Finding something in Accountable, or changing it, means knowing which page holds it and clicking through to it. A question such as "which deals are late?" or "what do we owe this month?" takes several pages, and a change such as moving a deal means finding it first.

## Proposed outcome

A Copilot button in the top bar opens a panel beside whatever page is showing. In it, a teammate asks questions about the CRM and the books in plain English and asks for changes to be made.

- The panel shows each tool the Copilot uses as a ticked line. Each line is one call to Accountable's own API.
- Before any change, the Copilot says what it is about to do and waits until the teammate presses the button for it, such as Move deal. Nothing changes until then.
- Some changes are never made by the Copilot, such as marking a bill paid or moving every deal to lost. It says it can't, and why.
- The model comes from OpenRouter. The key is `OPENROUTER_API_KEY` in the `.env` file, and the model is `OPENROUTER_MODEL`, which is `openrouter/free`, OpenRouter's router across its free models, if it isn't set.
- The panel shows a warning if the key or the model is wrong, or if the model's token limit is reached.

## Constraints

- The Copilot reaches the data only through Accountable's own API, acting as the signed-in teammate, with that teammate's token. It never touches the database, and can do nothing the teammate couldn't do by hand.
- The OpenRouter key stays in the backend. It never reaches the browser.
- The panel follows the brand and the quality rules: no console errors, keyboard reachable with a visible focus ring, and reduced motion respected.
- Tests never call OpenRouter. They run against a local stand-in for the model provider that gives pre-canned replies for each scenario.
- Every unit test, old and new, runs in under a second on this computer, because CI runs on a much slower machine.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Any change the Copilot is never allowed to make (see the decisions).
- Limits of Accountable's own on tokens or usage. Only the model provider's limits are reported.
- Saving conversations in the database, or keeping one across a reload.
- Other model providers than OpenRouter, or choosing the model in the app.
- The Copilot on a phone layout, which Accountable doesn't have yet.
- Reading or changing the `.env` file from the app.

## Success criteria

1. `npm run check` passes.
2. From any page, the Copilot button opens the panel beside it, and the page stays usable.
3. A read-only question is answered from the API, and each call it made shows as a ticked line.
4. A change waits for the teammate's approval. Without it nothing changes, and with it the change is made as that teammate.
5. A change the Copilot may not make is refused in the panel with the reason, and nothing changes.
6. A wrong key, a wrong model and a reached token limit each show their own warning in the panel.
7. End-to-end tests cover each of those scenarios against the local stand-in provider, with no network.

## Decisions

- The Copilot never makes these changes, however it is asked: recording or deleting a payment, issuing or voiding an invoice, marking a bill paid or unpaid, deleting any record, or one request that changes many records at once, such as moving every deal to lost. It says so and why, and offers to do what it can, such as one deal at a time.
- Everything else it may do, one record at a time, after the teammate approves it: moving a deal, adding or editing organizations, contacts, deals, activities, products and draft quotes and invoices.
- The token limit is the model provider's: a conversation too long for the model, or the key's credit or rate limit used up. The panel warns and says which. Accountable sets no limit of its own.
- The conversation lives in the browser's memory while the app is open, so it stays as the teammate moves between pages. A reload starts a fresh one. Nothing about it is stored in the database.
