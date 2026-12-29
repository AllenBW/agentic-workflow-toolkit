# readback

Makes **Claude Code** show how it read you before it acts on it, and helps you find the times it read you wrong. Part of the [Agentic Workflow Toolkit](../).

Pilots repeat an instruction back to the tower, so a misheard word surfaces while it is still cheap to fix. Coding agents mostly don't. You say "tidy this function", the agent decides you meant "refactor the module", and you find out from the diff. How it read you is one more piece of state the default experience hides, and this module puts it where you can see it.

## The rule

> When my words could mean two things and a wrong guess would cost work, ask me before starting. Otherwise repeat my key words back exactly, say how you read them, and carry on. A question isn't a go-ahead, and don't ask again for a yes I've already given.

It covers three different failures, because no single fix covers them all:

| What goes wrong | Made-up example | What catches it |
|---|---|---|
| The agent has a doubt and guesses | "Clean up the old tests" and they are deleted, not tidied | **One question** before the work |
| The agent swaps a word and has no doubt | "Simplify" becomes "rewrite" | **Your words repeated back**, where you can spot the swap |
| The agent asks for a yes it already has | "Yes, merge it" gets "Should I merge it?" and the work waits | **Not asking twice** |

That is why the rule isn't "ask me more". A question can't catch the second kind, because the agent doesn't know there is anything to ask, and more questions make the third kind worse.

## What's in it

- **[`rule.md`](./rule.md)**: the rule. If you want nothing else, paste it into your `CLAUDE.md` and stop here.
- **A prompt hook** (`UserPromptSubmit`): puts the rule beside every message, so it stays close in a long session. It costs roughly 60 tokens a message, and they stay in the conversation.
- **A handoff check** (`PreToolUse` on `Agent`): your words get lost most easily when one agent briefs another. When Claude briefs a subagent in its own words only, the brief goes back once with your last message attached. A quote is four of your words in a row.
- **An audit skill** (`/readback-audit`): goes back over your saved sessions and looks for the misreadings, above all the ones you let go.

## Install

Clone the toolkit, then:

```bash
bash readback/install.sh
```

It adds both hooks to `~/.claude/settings.json`, backs that file up first, links the skill into `~/.claude/skills/`, and changes nothing when you run it again. Everything runs from your clone, so re-run it if you move the repo. `bash readback/install.sh --uninstall` takes the hooks and the skill out. It leaves the messages it remembered and the audits you saved, and says where they are.

## Run the audit first

The misreadings you corrected are only the ones you noticed. Before you change how you work with an agent, find out what it gets wrong with you:

```
/readback-audit
```

It takes the last three weeks unless you give it dates. It puts what you said beside what came back, sorts out what you corrected and what you let go, and has a second agent check the missed ones without seeing the first one's verdicts. Then it says which of the three failures you get most, which tells you what to change.

It works just as well between people. Take a few weeks of what you asked a team for, put it beside what came back, and look for the ones nobody mentioned.

Do it again every month or so, and compare the rate, not the count. The agent is grading itself, so treat the number as an estimate.

Reading three weeks of sessions uses a fair amount of your plan. To see how much there is first, without a model: `node readback/audit/pairs.cjs --from YYYY-MM-DD --count`.

## Set your own threshold

How sure should an agent be before it acts without you? That is yours to set. Copy [`rule.md`](./rule.md) to `.claude/readback.md` for one project or `~/.claude/readback.md` for all of them, and change it there. It replaces the default, and the project's file wins.

Change one sentence at a time and keep the others, because each covers a different failure:

| If your audit is mostly | Change this | To something like |
|---|---|---|
| guesses that needed one question | "When my words could mean two things and a wrong guess would cost work, ask me before starting." | "When my words could mean two things, ask me before starting, even when the guess would be cheap to undo. One question, with the reading you'd pick." |
| swapped words | "Otherwise repeat my key words back exactly, say how you read them, and carry on." | "Before you change anything, repeat my key words back exactly, limits like 'only' included, and put your reading beside them. Leave out anything they don't say." |
| yeses asked for twice | "When my words could mean two things and a wrong guess would cost work, ask me before starting." | "Ask me only when a wrong guess can't be undone." |

## How it behaves

- **It never blocks your work.** If a hook fails, it stays silent and the session carries on. The handoff check sends back one brief per message, or a few if Claude sends several at the same moment, and the next try always goes through.
- **It remembers your last five messages per session,** and always the last one long enough to quote, to compare briefs against. They stay on your machine in `~/.local/state/readback/`, readable only by you, and a session's file is cleared after a week without use. Long messages are cut at 20,000 characters. Set `READBACK_STATE_DIR` to move them.
- **With [shift](../shift):** nobody may be there to answer during a run, so the agent is told to pick the reading that is easiest to undo and append both to `.shift/log.md`.

## What it can't do

- **It checks for a quote, not for understanding.** A brief can quote you and still get you wrong. The quote gives you something to check it against.
- **The rule is guidance.** Only the handoff check is enforced, and only once per message.
- **It covers subagents, not every handoff.** A prompt you paste into another tool, a plan file, or a follow-up message to a running subagent isn't checked. A forked subagent isn't either, because it already has the whole conversation.
- **It needs a message of four words or more.** "Go" and "yes" turn up in any brief, so they don't count as a quote, and with nothing longer to go on it lets the brief through. The same goes for languages written without spaces.
- **A project's own wording comes with the project.** If you clone a repo that has a `.claude/readback.md`, that file replaces your rule there.
- **Some messages aren't yours.** Scheduled tasks and other sessions can also arrive as prompts, and the check may count them as your words.
- **The audit reads Claude Code's own session files,** whose format can change. It prints how many messages it found and how many it left out, so compare that with what you remember.

## What has been tested

- **Hooks and installer:** the tests below, and runs through Claude Code 2.1.358 with a scripted stand-in for the model. The rule arrived with the message, a brief with none of the person's words came back once with their message attached, and the second try went through.
- **The audit:** a model followed an earlier wording of the skill on a made-up set of sessions with misreadings planted in it, without a second reader, and what it tripped over has been fixed. It hasn't been run on a long real history yet.
- **Not measured:** how much the rule lowers the number of misreadings. The audit is how you would find out for yourself.

> **Hook contract:** written against the [Claude Code hooks docs](https://code.claude.com/docs/en/hooks) as of December 2026. `UserPromptSubmit` returns `additionalContext`, and `PreToolUse` returns `permissionDecision: "deny"` with a reason that Claude reads.

## Related work

Other projects use the same word. [readback](https://www.skillsdirectory.com/skills/iurysza-readback) is a skill that restates a request and waits for you to confirm it. [readback-gate](https://www.pkgstats.com/pkg:readback-gate) scores each prompt for clarity and asks for a restatement when the score is low. This module differs in that it checks subagent briefs for your words, tells the agent not to ask again for what you've approved, and looks back for what you missed.

Others have counted how often they correct their agents, such as [Viktor Tr's seven kinds of mistake](https://hackernoon.com/i-counted-every-time-i-corrected-my-coding-agents-here-are-the-7-mistakes). A [study of coding-agent sessions](https://arxiv.org/html/2605.29442v1) lists misread intent as a problem of its own.

## Tests

```bash
cd readback && npm test
```
