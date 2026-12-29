# refit

Takes the projects you already have back through each new model, one honest list at a time. Part of the [Agentic Workflow Toolkit](../), for **Claude Code**.

A new model comes out, and it goes to work on whatever you're doing that day. Everything you built with the last one stays the way that model left it, with the problems it couldn't see. You don't know what they are, because nothing tells you. A ship goes back to the yard on a schedule, whether or not something is leaking. This does the same for your projects: the new model looks at each one, you pick what's worth doing, and the records make the next round start from what you learned.

## How it goes

| Stage | What happens | You |
|---|---|---|
| **Set up** | A list of projects, and who answers for each | Confirm it, and set a budget |
| **Trial** | Two or three projects of different kinds, to see what this model notices and to improve the brief | Go on, or stop here cheaply |
| **Survey** | One read-only worker per project. Nothing changes. | |
| **One list** | Every proposal across every project, ranked | **Yes, no or later** to each |
| **Build** | Only your picks, one pull request each | |
| **Review** | A fresh reviewer, who starts from the promise and not from the builder's story, then a second look at the fixes | |
| **Merge and ship** | One step at a time, ending with somebody looking at the live thing | Say so for each |
| **Log** | What this model saw that earlier work hadn't, what you refused, and what to change in the briefs | |

## Why it's built this way

- **A survey, not a rewrite.** Asked to improve a project, a model will change something. Asked what is worth your time, it can also say "leave it alone".
- **A trial first.** Not every new model is worth a refit. Two or three projects tell you before you've paid for all of them.
- **You pick from one list.** Side by side, a small fix in a forgotten project can beat a big one in your favourite.
- **Your exact words are the record.** A yes covers what you said yes to. Building, merging and shipping each need their own.
- **Somebody else reviews.** The builder already believes it works. The reviewer gets the promise and the pull request, and tries to break it.
- **A refusal sticks.** The next model gets your earlier answers, and something you turned down comes back only with what changed.

## Install

Clone the toolkit, then link the skill from the toolkit's folder:

```bash
mkdir -p ~/.claude/skills && ln -s "$PWD/refit" ~/.claude/skills/refit
```

Start Claude Code on the new model and type `/refit`. It only runs when you type it, because it starts workers and uses your plan. To remove it, delete the link.

No Claude Code? [`briefs/`](./briefs) and the tool below work with any agent that can read a file.

## What's in it

- **[`SKILL.md`](./SKILL.md)**: the stages, the stop points and the rules for the agent that runs the refit.
- **[`briefs/`](./briefs)**: what the survey, build and review workers get. They're copied into your records, so you can improve them after each refit.
- **[`bin/refit.cjs`](./bin/refit.cjs)**: a small tool, with no dependencies, that keeps the records honest.
- **[`many-teams.md`](./many-teams.md)**: how to run it across a company, where each project has its own owner.
- **[`compare-models.md`](./compare-models.md)**: how to tell whether a new model is better at finding your problems, or only looked at different ones.

## The records

A refit writes to a folder of its own, not to your projects. Keep it private, because it lists their weak spots.

```
roster.json                   every project, where it is, and who answers for it
LOG.md                        one section per refit
briefs/                       your copy, improved over time
refits/2027-06-model-b/
  refit.json                  the model, the budget, and which projects are in
  surveys/<project>.md        what the worker saw
  decisions/<project>.json    each proposal, your answer, and what became of it
  reviews/<id>.md
reference/<project>.json      optional, for comparing models
```

| Command | What it does |
|---|---|
| `refit init` | Starts the folder. Never overwrites anything. |
| `refit new 2027-06-model-b --model <id>` | Starts one refit from the roster |
| `refit list` | The open proposals as one ranked list, with how many projects are done. `--owner <name>` shows one person's part. |
| `refit check` | Fails when the records show something built without a yes, reviewed by its builder, merged at a commit nobody reviewed, or merged or shipped without its own go-ahead. Says which projects are still to do. |
| `refit compare` | What each refit gave you, side by side |

`refit` here is `node <path to the toolkit>/refit/bin/refit.cjs`, run inside the records folder. The skill runs it for you.

This is `refit list` on the [made-up example](./examples):

<!-- example:list -->

2 of 4 projects surveyed, 1 skipped, still to do: queue-worker.

**Ready to build on a yes (3)**

| # | Project | What you would notice | Size | Risk | Evidence | Origin |
|---|---|---|---|---|---|---|
| MAIL3 | invoice-mailer | A restart never sends the same invoice twice | medium | medium | ran | new |
| MAIL4 | invoice-mailer | Invoices get a template that screen readers can follow | small | low | ran | again: Two customers asked for it, and it looks the same |
| SITE2 | museum-site | The floor plan can be used with a keyboard | small | low | read | new |

**Needs something from the owner first (1)**

| # | Project | What you would notice | Size | Risk | Evidence | Origin |
|---|---|---|---|---|---|---|
| SITE3 | museum-site | Every painting has a caption | small | none | ran | new |

- **SITE3:** The missing captions for room four

<!-- /example -->

## What it can't do

- **The check reads the records, not your repos.** It can't tell a real yes, commit or review from an invented one. It asks for a name, a date and the exact words, so an invented yes is easy to spot when you read it. For more than that, use pull request approvals on the records, as in [`many-teams.md`](./many-teams.md).
- **The stop points are instructions to an agent.** Nothing physically stops it from going on. Keep merge and release rights where they are.
- **It costs usage.** Every project gets a worker, and every pick gets a builder and a reviewer. That is what the trial and the budget are for.
- **"New to us" isn't "better model".** See [`compare-models.md`](./compare-models.md).

## How far it has been tested

- **The method** comes from a refit run by hand across one person's projects. This module is that method written down, and the module itself hasn't been through a whole refit yet.
- **The skill** was followed by a model through every stage but shipping, on two tiny made-up projects with the owner's answers scripted. That run had no separate reviewer, and what it tripped over has been fixed.
- **The tool** has the tests below. They run on the made-up example.
- **The company version** in `many-teams.md` and the reference set in `compare-models.md` are designs. Nobody has run them for real.

## Tests

```bash
cd refit && npm test
```
