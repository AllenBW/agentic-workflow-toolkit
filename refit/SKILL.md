---
name: refit
description: Take existing projects back through a new model, survey each one, let the owner pick from one ranked list, build and review the picks, and record what happened.
argument-hint: "[records folder] [projects] [new model]"
disable-model-invocation: true
---

# Refit

A new model has arrived. Take the projects this person already has through it, one stage at a time, and leave records the next refit can start from.

Asked for: $ARGUMENTS

You are the coordinator. Workers survey, build and review. You keep the list, the records and the stop points.

## Rules

- **The owner picks.** Nothing is built without a yes to that proposal. A yes to building isn't a yes to merging, and a yes to merging isn't a yes to shipping, unless they said so. If merging already makes it live, say that when you ask.
- **Never invent an answer.** If nobody answered, leave it empty. What you recommend is not an answer.
- **A project's own rules beat these.** Say so in every brief.
- **Say how you know.** Ran it, read it, or didn't check it. Never blur the three.
- **Stay out of live work.** Skip any folder where somebody or another agent is working, or survey from a clean copy.
- **The records are private.** They list weak spots. Don't put them in a public repo, and never write a secret or a security hole in them, in a review or in a pull request. Report those to the owner directly.
- **Use the records folder's `briefs/`, never the ones beside this file.** Those are the starting copies, in a repo that isn't yours to change. Improvements go into the records folder.

## The tool

`node "${CLAUDE_SKILL_DIR}/bin/refit.cjs" <command>`, run inside the records folder: `init`, `new`, `list`, `check`, `compare`. Run `check` after every change to the decisions. Fix the cause of a problem it finds, and never fill in a field only to quiet it.

Workers report, and only you write answers, builds and reviews into `decisions/<project>.json`, so two workers never overwrite each other. This is one proposal that went all the way:

<!-- record -->
```json
{
  "proposals": [
    {
      "id": "MAIL1",
      "notice": "An invoice with an accent in the name no longer bounces",
      "size": "small",
      "risk": "low",
      "evidence": "ran",
      "origin": "new",
      "proof": "A test invoice for \"Zoë\" arrives",
      "rank": 1,
      "answer": { "choice": "yes", "by": "dana", "on": "2027-01-13", "words": "Yes to MAIL1, leave the template alone" },
      "build": { "by": "builder-1, model-a", "link": "#41", "commit": "a1b2c3d" },
      "review": { "by": "reviewer-1, model-a", "verdict": "safe", "commit": "a1b2c3d", "faults": 1 },
      "merged": { "by": "dana", "on": "2027-01-14", "words": "Merge it", "commit": "a1b2c3d" },
      "shipped": { "by": "dana", "on": "2027-01-15", "words": "Ship it this morning", "seen": "Sent one to myself from production, and the name is right" }
    }
  ]
}
```
<!-- /record -->

- `choice` is yes, no or later. `by` under an answer, a merge or a ship is the person who said it. Under a build or a review it is a name for that one worker, with its model.
- `commit` under `build` and `review` is the last commit they worked on or looked at. Under `merged`, it is the pull request's last commit when it went in.
- `faults` is every fault the first look found, small ones too. It stays the same after the fixes.

## Stages

Go straight on from one stage to the next, except at a **Stop**. There, report in a few lines and wait for their answer.

**0. Set up.** Use the records folder they named, or offer to start a private one with `init`. Fill in `roster.json` with them: which projects, where they are, who answers for each, and what to skip and why.
**Stop:** confirm the roster, the model, and how much usage they want to spend. Then `new <year>-<month>-<model> --model <id>`, with the model id the session itself reports, not one you recall, and write what they said in `budget` in `refit.json`. That file keeps its own copy of the projects and owners, so from here on a change of owner or scope goes in both.

**1. Remember.** Read `LOG.md` and each project's earlier surveys and decisions. Give every survey worker its own project's history. Anything answered "later" is a candidate again. In a first refit there is none, so point workers at old audits, issues and to-do lists instead.

**2. Trial.** Survey two or three projects of different kinds. Use a worker on the new model for each, with `briefs/survey.md`, the project, the commit, the history, the two files to write, and a short prefix for its ids that no other project has. Read the results yourself and check a few of the claims at their source. Then improve the brief.
**Stop:** tell them what this model saw that earlier work, or they themselves, hadn't. If the answer is "nothing worth picking", recommend ending here. That is a real result, and it is cheap. If the trial already covered every project, go to the list.

**3. Survey the rest.** Start with two workers at once and add more only if the machine and the usage limit can take it. Run anything that needs a simulator, a device or the screen alone. A project you leave out gets a `skip` reason in `refit.json`.

**4. One list.** Check each proposal against its survey, and merge duplicates. Compare them with everything refused before, whatever the worker called them: something that was refused comes back only as `"origin": "again"`, with `earlier` and `changed`. Set `rank` by how much better the project gets for the work. `refit list` prints it. Recommend a short first batch, no longer than they can review.
**Stop:** they answer yes, no or later, in any words. Tell them which ids you took as yes, and record each answer in their words. A proposal with `needsOwner` waits until the owner has given what it needs. Then say what they gave in the answer's `words`, and take `needsOwner` out.

**5. Build.** One worker per pick, each to its own pull request. Give it `briefs/build.md`, a name, the project, the proposal and the owner's exact words.

**6. Review.** A fresh worker who hasn't seen the builder's reasoning. Give it `briefs/review.md`, a name of its own, the project, the proposal, the pull request, and the full path to write `reviews/<id>.md`. Fixes go back to the builder, and the same reviewer takes a second look at the fixes only. Don't skip this for small changes. If you can't start another worker, ask the owner to open a new session for the review. Never review what you built and call it a review.

**7. Merge and ship.** **Stop** before each merge and each ship they haven't already said yes to. Do these as separate steps, and read each answer before the next: check what is about to go out, ship it, then open the live thing and look. A saved update isn't a running one, so look at what is running. If a check fails right after shipping, try once more before calling it broken. Then fill in `merged` and `shipped`.

**8. Log.** Add a section on top of `LOG.md`: the model, what it found that earlier work hadn't, what was picked, shipped and refused, what went wrong, and what it cost. Change the briefs now, while you remember why, and note the change. Fill in `spent`, set `status` to `done`, and run `check` and `compare`.

If the new model's usage runs out partway, another model can go on from the files. Note who did what.

## More than one team

Read [`many-teams.md`](./many-teams.md) before running this for projects with different owners.

## Asked which model is better?

The records show what each refit gave them, which isn't the same question. Read [`compare-models.md`](./compare-models.md) before you answer.
