# Compare one model with the next

`refit compare` answers two different questions. Don't mix them up.

> **Not yet tried.** The first table comes with any refit. The reference set below is a design, checked only on made-up numbers.

## What did this refit give us?

The first table comes from your normal records: proposals, how many were new to you, how many got picked, how many builds had a fault at first review, what shipped. It tells you whether the refit was worth doing.

It does **not** tell you which model is better. The second refit works on projects the first one already improved, with a better brief, after the easy finds are gone. A better model can score lower.

## Is this model better at finding our problems?

For that, hold everything still except the model. Keep a small **reference set**:

1. **Pick three or more projects** of different kinds, and freeze a commit of each. Old enough to have real problems, and not public, or the model may have seen the fixes.
2. **Give every model the same brief,** [`briefs/reference.md`](./briefs/reference.md), with the same commit, tools, effort setting and budget. The normal survey brief won't do, because it stops at five and asks what is worth your time.
3. **Run each model the same number of times, at least three,** with no history and no sight of another run. Runs of one model differ, and that difference is your ruler.
4. **Pool the findings and strip the names.** Merge the ones that describe the same problem in other words, because that decides the score. Then have somebody judge each: real, or not. Decide by checking it, not by how well it is written. A person who knows the project is best. If a model judges, say which. Security holes are reported to the owner privately and left out of the scores, for every model alike.
5. **Score** real problems found, problems no other model found, and false alarms. A model that finds two more and raises ten false alarms may cost you more time than it saves.

```json
{
  "commit": "4f1c2ab",
  "brief": "reference.md at 9d0e7aa",
  "runs": [
    { "run": "a1", "model": "model-a" },
    { "run": "b1", "model": "model-b" }
  ],
  "findings": [
    { "what": "Export drops rows after a blank line", "real": true, "by": ["b1"] },
    { "what": "Retry loop never ends", "real": false, "by": ["a1", "b1"] }
  ]
}
```

One file per project, in `reference/<project>.json` in your records folder. `refit compare` adds the table, and says when there are too few runs or projects to compare.

## When to believe a gap

On one project, two equally good models will often look different by luck. Call one better at finding problems only when its runs clearly beat the other's **and that happens in the same direction on every project**. Anything less is "can't tell", which is a fine answer.

When a new model finds a real problem that all the others missed, the earlier scores change too, because there was more to find. That is right: the total is what you know so far, never everything there is.

## Say what the numbers can't

- A few projects and a few runs are a hint. Don't turn them into a percentage.
- It measures finding problems. Building and reviewing are different skills, and need tests of their own.
- When the brief or the tools change, older runs no longer compare. Run the old model again on the new brief, while you still can.
