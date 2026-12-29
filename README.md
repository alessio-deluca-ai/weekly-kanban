A Kanban board that puts your own tasks, Linear and Google Calendar in one week, with an AI that plans your week and lets you decide.

![Plan my week: the AI plans the week and lets you decide. One proposal is accepted and one is refused](docs/plan.gif)

"Plan my week" with invented data: one proposal accepted, one refused. The wait for the AI is shortened.

## What it does

Click a picture to see it larger.

| | |
| --- | --- |
| **One week for everything.** Your cards, Linear tasks and calendar events, day by day. Drag a card to a day to give it a date. | <img src="docs/week.png" width="420" alt="A week with cards, Linear tasks and calendar events"> |
| **Boards with your Linear tasks.** They appear below your own cards, in the column that matches their status. Read-only: the app never changes Linear. | <img src="docs/board.png" width="420" alt="A board with cards and Linear tasks"> |
| **A plan you can check.** The AI suggests a day, a size and a reason. The app, not the AI, does the sums and says when a day is too full. | <img src="docs/plan.png" width="420" alt="The proposals next to the free and planned hours of each day"> |
| **A chat that changes cards when you ask.** "Undo AI change" brings the board back. | <img src="docs/chat.png" width="420" alt="The chat after the AI moved one card and added another"> |

## What the AI can and can't do

- **In "Plan my week" it only proposes.** A date changes when you press Accept, one card at a time.
- **In the chat it does what you ask, at once:** create, edit and move cards, set dates, rename columns. You can undo it until you change something else or leave the page.
- **It can't** delete cards, or change Linear or your calendar.
- It can be wrong, so look at what it changed.

What is sent to the Claude API, and only when you use the chat or "Plan my week":

| | Chat | Plan my week |
| --- | --- | --- |
| Your cards | The whole open board | The cards to plan with their details, and the titles and days of those already in that week |
| Linear, if switched on | ID, title, status, priority and date of your open tasks | IDs, titles and days of the tasks in that week |
| Calendar, if switched on | Busy hours and free time | Free time per day |
| The conversation | Your question and the earlier messages | Nothing |

Never the titles, places, people or notes of your calendar events.

## Try it

You need [Docker](https://docs.docker.com/get-started/get-docker/), started, and Mac or Linux. The boards and the week need no keys: the Linear tasks and the calendar are invented. The AI needs a key, see below.

```sh
git clone https://github.com/alessio-deluca-ai/pm.git && cd pm
echo "LINEAR_DEMO=1" > .env
scripts/start.sh
```

Wait a few seconds, open http://localhost:8000, sign in with `user` and `password`, open "My board" and choose "Week". The sample cards have no date yet: drag one to a day. `scripts/stop.sh` stops the app.

**The chat and "Plan my week" need a [Claude API key](https://platform.claude.com/settings/keys)**, which costs a little per question. Add `ANTHROPIC_API_KEY=your-key` to `.env` and run `scripts/start.sh` again. For your own Linear and calendar, for Windows (its scripts are not tested yet) and for all details, see the [guide](docs/GUIDE.md).

## How it was built

- **From the course:** the starting point is [ed-donner/pm](https://github.com/ed-donner/pm), from Ed Donner's course [AI Coder](https://edwarddonner.com/2026/02/17/ai-coder-vibe-coder-to-agentic-engineer/): a Kanban demo that ran only in the browser, the brief for the app with sign-in, database, Docker and AI chat, and the outline of the plan. Thank you, Ed.
- **Mine:** everything after his three commits. First the app of the brief, then what the brief does not ask for: several boards, due dates, the week, Linear, Google Calendar, "Plan my week", undo and the look.
- **With Claude Code:** it wrote the code. I decided what to build, and what to keep.
- **Tests, all passed on 29 December 2026:** 298 for the backend, 94 for the frontend, 570 in real browsers (Chromium and WebKit, the engine of Safari), and 18 that ask the real AI.

## Known limits

- The same board open in two tabs: a change in one can overwrite a change made in the other.
- Very big boards: the AI writes the whole board again for each change, so the chat gets slow and then stops. In a test one change took 10 seconds with 50 cards and 36 seconds with 200, and failed with 300. Long details probably make that sooner. The board then stays as it was.
- Text in a card can give the AI orders. In a test, one crafted card did this every time: the chat changed a second card without saying so. The same text in a Linear title did nothing, in 10 tries. Don't paste text you don't trust into a card, and check the board after each answer: "Undo AI change" works only until you change something else or leave the page.
- The AI sometimes says it changed something when it did not. The board shows what is true.
- It is made for one person on one computer. The sign-in is fixed, so do not put it on the internet.

## Licence

None yet. The course code it starts from has no licence, so please ask before you reuse this code.
