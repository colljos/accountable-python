# Spec: Copilot

Part of the [spec](../spec.md), which has the summary, the terms, the quality rules and the index of every area file.

## Copilot

The Copilot is a panel beside any page where a teammate asks questions about the CRM and the books in plain English and asks for changes to be made. It reads and changes records only through Accountable's own API, as the teammate who is signed in, so it can do nothing they couldn't do by hand. The model behind it comes from OpenRouter.

### The panel

- **Z1.** Once signed in, a Copilot button in the top bar, after today's date and before the menu, opens and closes the panel on every screen. It's a 36px square icon button, labeled "Copilot" for screen readers and with the same word as its tooltip, and it shows as pressed while the panel is open. Signed out, there's no button and no panel (U1).
- **Z2.** The panel opens at the right, below the top bar and beside the page, 400px wide, so the page stays on screen and usable, in a narrower space. A page that no longer fits scrolls sideways inside its own area rather than wrapping or running under the panel. The page keeps a minimum width of 1240px, so at any width where the panel leaves it less, it scrolls and its tiles and table columns keep their shape. The top bar keeps its full width, and so keeps its one line (N1). The panel stays open as the teammate moves between pages, and the page behind it keeps its own address (N2).
- **Z3.** Opening the panel puts focus in its text box. Closing it, with the button, its own Close button, or Escape while focus is inside it, puts focus back on the Copilot button. Everything in it can be reached by keyboard, with a visible focus ring, and its motion stops under the system's reduced motion setting (Q3).
- **Z4.** The conversation, and whether the panel is open, are kept in the browser's memory while the app is open. They survive moving between pages. A reload starts with the panel closed and no conversation, and nothing about a conversation is stored in the database or in the browser's storage. New conversation clears it, after cancelling any change still waiting for an answer.
- **Z5.** The teammate types a question or a request and sends it with Enter, or with the Send button. Shift and Enter start a new line. The text box takes up to 4,000 characters, and Send is off while it's empty. There's one reply at a time: while the Copilot is working, Send becomes Stop, which ends the reply where it is and keeps what was already shown. While a change is waiting for the teammate's answer (Z13), the text box is off, and says so.
- **Z6.** The Copilot's reply is plain text, with its line breaks, and never markup: what the model sends can't change how the panel looks or what it does, and a name or a note it quotes from a record shows as typed. Money is in US dollars with the dollar sign, as everywhere else.
- **Z7.** Each time the Copilot uses a tool, the panel shows a line for it, in the order they happen and before the reply that follows. A line has the tick, a few words saying what was looked up or done, and the call it made to Accountable's API, such as `GET /api/deals`. It shows as working until the call comes back, then as ticked. A call the API refused shows as failed, with the API's own words, and the Copilot goes on to tell the teammate what happened. Each ticked line is one call to the API, and a call that wasn't made, because it wasn't allowed (Z19) or the teammate said no (Z14), shows as a line of its own that says so, never a tick.

### What it can read and change

- **Z8.** The Copilot reads through the API's own GET routes: the dashboard, organizations, contacts, deals and activities with their timelines, products, quotes, invoices with their payments, bills, the cash flow, Aged balances, the books' balances, entries, ledgers and Profit and loss, the company settings and the top bar's search. It can't read a PDF or the logo, which are files, and it can't read who's signed in or use the local copy's sign-in routes.
- **Z9.** A read needs no approval. A list is read the way the API gives it, and the Copilot is shown at most 25 rows of it with the number there are altogether, so one question can't fill the model's limit (Z27). A long note or description is cut at 500 characters, with a mark that it was cut. The Copilot's instructions tell it to answer from what it read and to say so when it can't find something, and to ask when a request could mean more than one record.
- **Z10.** The Copilot can make these changes, each to one record, and each only after the teammate approves it (Z13):

  | Button | What it does |
  |---|---|
  | Add organization, Add contact, Add deal | Adds the record, with the fields the teammate gave |
  | Save changes | Edits the fields named on an organization, a contact, a deal, an activity, a product, a draft quote or a draft invoice |
  | Move deal | Moves a deal to another stage, as dragging it does, with the usual probability and the rules in S1 to S9 |
  | Add activity | Adds a note, call or email to a contact or a deal, with an optional follow-up date, or marks a follow-up done |
  | Add product, Archive product, Restore product | Adds a product to the price list, or archives or restores one |
  | Add draft quote, Add draft invoice | Starts a draft quote on an open deal, or a draft invoice on a won deal, with lines from the active products |

- **Z11.** A change goes through the same route as the teammate's own would, so every rule that route has holds: its checks, the stage rules, the numbers quotes and invoices take, and the entries it posts to the books. The record shows the teammate as who added or last changed it (U10). Nothing marks it as the Copilot's.
- **Z12.** After a change the Copilot made, the page behind the panel shows it at once, as it does after any other save: everything the app has read is read again ([Frontend](frontend.md#frontend)).

### Asking before a change

- **Z13.** Before any change, the Copilot stops and shows a card in the conversation that says what it would do in plain words, with the record's name and each value, such as "Move Harbour Retail renewal from Proposal to Negotiation", and two buttons: one named for the change, from Z10's first column, such as Move deal, and Cancel. Nothing is changed until the teammate presses the first. The card's words are made by the backend from the call itself, with names looked up through the API, so they say what the call does whatever the model wrote. The call can't be changed on the card.
- **Z14.** Cancel makes no call. The card becomes a line saying "Cancelled: Move deal", and the Copilot is told, so it can say what it did instead and carry on. Pressing the named button makes the call once, however many times it's pressed, and the card becomes a ticked line with the result. An approval is for that one call, however the model numbers its calls, so a later call, even with the same id, gets a card of its own. A call the teammate moved on from, by asking something new while its card or result was unanswered, is told to the model as not made. If the API refuses the call, the line shows the refusal and nothing is changed.
- **Z15.** One change waits at a time. If the Copilot wants to make several, it asks for the next after the teammate has answered the one before. A card waits as long as the panel stays as it is, and is dropped, with no call made, by New conversation, a reload, or signing out.
- **Z16.** The backend runs a change only when the request carries the teammate's approval of that very call, so a model that asks for one without a card shown never makes it.

### What it can't do

- **Z17.** The Copilot never does any of these, however it's asked, and says so and why, with where in Accountable the teammate can do it themselves: recording or deleting a payment, issuing or voiding an invoice, marking a bill paid or unpaid, deleting any record, and changing many records in one request, such as moving every deal to lost. It offers what it can do instead, such as one deal at a time.
- **Z18.** It also can't make a change that isn't in Z10, so it can't add or edit a bill, send, accept or decline a quote, or change the company settings, and says so the same way.
- **Z19.** What it can and can't do is decided by the backend and not by the model. The backend gives the model only the tools in Z8 and Z10, and refuses any other call, an invented tool or one for a route outside them, a delete or a payment included, before it reaches the API. A refused call shows in the panel as a line saying what was refused, and the model is told it was refused. This holds whatever the model is told by the teammate, or by text in a record it read, such as a note that says to delete everything: a note is data and never an instruction. A refusal needs no OpenRouter key to be right, since the check doesn't use the model.
- **Z20.** A message can lead to at most 5 changes, asked and answered, and at most 12 calls to the API in all. At either limit, the Copilot stops and says it has, and what's left for the teammate to ask again. This is what keeps many records from changing in one request (Z17).

### The model and its settings

- **Z21.** The model is reached through OpenRouter's chat completions with tools. The key is the `OPENROUTER_API_KEY` setting, and the model is `OPENROUTER_MODEL`, which is `openrouter/free`, OpenRouter's router across its free models, if it's not set or blank. Spaces around either are ignored.
- **Z22.** The key stays in the backend. It's never in a reply, a page, a message in the panel, a log or an error, and the teammate's token is never sent to OpenRouter. The backend keeps no record of what is said in the panel.
- **Z23.** The panel names the model it's using, in small type in its header, so a wrong `OPENROUTER_MODEL` is easy to spot. It's the one setting the panel shows.
- **Z24.** What the Copilot reads goes to OpenRouter and the model's provider, which for the free models may keep it. So the Copilot is the one part of Accountable that needs the internet, in the local copy too (C2), and it only sends what it read for the question being asked: nothing is sent while the panel is closed, or before a question.
- **Z25.** The tests never reach OpenRouter. They set `OPENROUTER_BASE_URL`, which is where the backend sends its model calls, to a stand-in provider on this computer that answers with replies written ahead for each scenario, along with their own key and model, and the checks ignore any `OPENROUTER_` setting in `.env` or the shell (C9). The base URL is for tests only: it's not in `render.yaml`, and `npm run dev` and `npm start` don't pass it on.

### Warnings

- **Z26.** The panel shows a warning, in a notice above the text box that stays until the problem is gone or the conversation is cleared, for each of these, with these words:

  | Problem | When | Words |
  |---|---|---|
  | No key | `OPENROUTER_API_KEY` isn't set, shown as the panel opens, with no call made | "Copilot needs an OpenRouter key. Set OPENROUTER_API_KEY, then restart Accountable." |
  | Wrong key | OpenRouter doesn't accept the key | "OpenRouter didn't accept the key. Check OPENROUTER_API_KEY, then restart Accountable." |
  | Wrong model | OpenRouter has no such model, or the model can't use tools | "OpenRouter can't use the model "name". Check OPENROUTER_MODEL, or remove it to use openrouter/free." |
  | Too long | The conversation is more than the model can take, or more than 1.5 MB to send, which the panel sees before it sends, so the API's 2 MB limit (413) is never reached | "This conversation is too long for the model. Start a new conversation." |
  | Limit reached | The key's credit or rate limit is used up | "OpenRouter's limit for this key has been reached. Try again later, or check the key's credit." |
  | Can't reach | OpenRouter doesn't answer or fails | "Couldn't reach OpenRouter. Try again." |

- **Z27.** The conversation stays when a warning shows. The first four need a change by whoever looks after Accountable or, for Too long, New conversation, which the notice offers as a button. For the last two, the notice has a Try again button that sends the last question again. What was done before the problem stays in the conversation, so a change that already ran isn't asked for again. Too long and Limit reached are the token limit the intent speaks of: they're the model provider's limits, and Accountable has no limit on tokens of its own.
- **Z28.** The route that carries the conversation answers 200 for each problem in Z26 and carries the problem as a warning, never a 4xx or 5xx for something OpenRouter did, so the browser's console stays clear (Q2). A teammate whose own token has ended sees the usual sign-in screen (U6).
- **Z29.** If the panel can't tell whether the Copilot is set up, it says "Couldn't check Copilot. Try again." and offers Try again (N6).

### Conversations and signing out

- **Z30.** Signing out drops the conversation, any card waiting for an answer and the panel with them, so nothing from one session shows to whoever signs in next in the same browser (U5).
- **Z31.** A conversation is the teammate's own. Nobody else sees it, and the backend keeps none.

### Speed

- **Z32.** The panel opens, and a typed key shows in its text box, within 100ms. How long a reply takes depends on the model and on OpenRouter, so Q1's limits don't cover it. The Copilot's own routes, apart from the call to the model, answer in under 200ms with the model's stand-in answering at once.

## Screens

### The panel

The panel sits under the top bar, at its right, 400px wide and as tall as the space below the bar, with the same space around it as the bar has. It's in the panel color with a 16px radius, no outline and no shadow, as other panels are, so there's no line down its edge. The page area beside it narrows to what's left.

The Copilot button is a 36px square, 8px rounded, in the page color with a sparkles icon from lucide-react in ink, as other buttons that sit in the bar are. While the panel is open it's a Sea Green square with Midnight text, as the current section is. It sits 8px after today's date, and the search box is 140px wide rather than 180px to make room, so the bar still fits on one line at 1280px (N1).

The panel's header holds "Copilot" in the section heading style, with the model's name under it in muted ink in JetBrains Mono at 12px, and at the right two 32px icon buttons, New conversation and Close, each labeled for screen readers and with a tooltip.

Below it, the conversation scrolls, and stays at its bottom as it grows unless the teammate has scrolled up. Before anything's been said it shows "Ask about your customers, deals, bills or books, or ask for a change." in muted ink, and three examples as buttons in the page color: "Which deals are late?", "What do we owe this month?" and "How much cash will we have in three months?". Pressing one sends it.

- **The teammate's messages** sit at the right, up to 85% of the panel, on a Sea Green fill with Midnight text, in the body style, rounded 10px.
- **The Copilot's replies** sit at the left, in ink on the page color, 10px rounded, in the body style, with money and counts in JetBrains Mono, each set as its own span so the reply stays plain text (Z6).
- **A step line** is one row in the body style: a tick in the Sea Green text token, a few words in ink, and under them the call in JetBrains Mono at 12px in muted ink, such as `GET /api/deals`. While it's working the tick is an ellipsis icon, which doesn't move, and a failed call has the alert icon in the Raspberry text token, with the words that say what went wrong, so no state is shown by color alone. A call that wasn't made has the same alert icon and says "Not allowed" or "Cancelled", then what.
- **A change card** is in the page color, rounded 10px, with "Needs your OK" as a label in muted ink, the change in plain words in ink, each value in JetBrains Mono, and the two buttons under it at the left: the named one in Sea Green with Midnight text, then Cancel as a secondary button, which on the card takes the panel color. Once answered, the buttons go and the card shrinks to a step line.

At the bottom, a warning notice when there is one, then the text box and Send. The notice is on the raised surface, rounded 10px, with the alert icon in the Raspberry text token, its words in ink and, where Z27 gives one, its button beside them. It's never in Raspberry text itself, which is for errors beside a field, and it's announced to screen readers as an alert when it appears. The text box is in the page color like other inputs, 1 to 5 lines tall, with the placeholder "Ask Copilot", labeled "Message to Copilot" for screen readers, and Send is a Sea Green button with Midnight text and an arrow icon, which turns into Stop, a secondary button, while a reply is on its way.

In dark mode every part takes its dark tokens, so nothing in the panel names a mode or a color value, as the theme's rule says ([Theme](frontend.md#frontend)). Words are plain business English, in sentence case, with no exclamation marks.
