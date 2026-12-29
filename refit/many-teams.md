# Refit across many teams

One person's refit works because one person holds the list, knows every project and gives every yes. A company has none of that. This is how the same stages hold up when each project has its own owner.

> **Not yet proven.** The stages come from one person's projects. This page is a design built on them, and nobody has run it at a company yet.

## Who does what

| Role | Does | Doesn't |
|---|---|---|
| **Refit lead**, one person | Owns the roster, the briefs, the schedule and the log. Runs the trial. | Say yes for anybody's project |
| **Project owner**, one named person per project | Answers yes, no or later for that project, and gives the word to merge and to ship | Answer for another team |
| **Reviewer** | Reviews a build they had no part in. For anything risky, a person from another team as well as an agent. | Review their own build |
| **Security contact** | Gets every hole or leaked secret directly | Read about it first in the shared records |

A project with no owner is skipped, and the records say so. Finding out that nobody answers for something is already worth knowing.

## Before the first worker starts

- **Is this model allowed to see this code?** Get that settled per repo or per class of data, by whoever decides it at your company. Until it is, give the project a `skip` reason in `roster.json`, such as "waiting for approval to use this model".
- **Give workers the least access that does the job.** A survey needs to read. It doesn't need production, customer data or a key that can push.
- **Set a budget.** Decide what a survey may cost, and stop at the trial if it gives nothing back.

## Go in waves

1. **Trial:** three projects of different kinds, with owners who want in. Improve the briefs.
2. **One team:** all of its projects, through to shipping. This is where you find out what review costs.
3. **Everyone else, a few teams at a time.** Each wave starts only when the one before it has answered its list.

**Let review set the pace.** Agents write faster than people can check. Give each team a limit on open picks, such as three, and start the next build when one lands. A pile of unreviewed pull requests is worse than no refit.

## One set of records, many owners

Keep one private records repo. Each project has its own decisions file, so teams don't edit over each other:

```
roster.json                         the lead's: every project and its owner
refits/2027-03-some-model/
  refit.json                        the lead's: the model, and who owned what this time
  surveys/invoice-mailer.md
  decisions/invoice-mailer.json     the owner's
  reviews/MAIL1.md
```

`refit check` refuses an answer, a merge or a ship from anybody but the owner in `refit.json`. It also shows how far along you are, such as "31 of 40 projects surveyed, 6 skipped". Each owner sees their own part with `refit list --owner dana`.

**Make the yes real.** The check only reads a name in a file. An approval on a pull request shows that the person gave it. On GitHub:

- **Protect the main branch** of the records repo: require a pull request, **review from Code Owners** and the check below, and dismiss approvals when something new is pushed. Without the Code Owners setting, `CODEOWNERS` only asks for reviews and blocks nothing.
- **Say who owns what** in `.github/CODEOWNERS`. The last line that matches wins, and everybody named needs write access to the repo:

  ```
  *                                     @refit-lead
  refits/*/decisions/invoice-mailer.json  @dana
  refits/*/decisions/museum-site.json     @sam
  ```

  The lead keeps the roster, every `refit.json`, and the workflow that runs the check, so nobody can change the check that judges them.
- **Have the coordinator open those pull requests** from an account of its own. Nobody can approve their own, so an owner whose login the agent uses couldn't approve.

**Run the check on every change,** and make it a required status check. With a commit of the toolkit you have looked at:

```yaml
on: pull_request
jobs:
  refit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/checkout@v7
        with: { repository: AllenBW/agentic-workflow-toolkit, ref: <commit>, path: toolkit }
      - run: node toolkit/refit/bin/refit.cjs check
```

**Limit who can read it.** It is a list of weak spots across the company.

## What to rank, and what not to

Each owner ranks and picks their own list. The lead can point out that five teams have the same problem, because that is often one fix in a shared library, with an owner of its own.

Don't rank teams by how many proposals they got or refused. A long list may mean an old project, a careful survey or a talkative model. Once the numbers are used to judge people, the records stop being honest.

## What to tell the people paying for it

One page per refit: what users got, what was refused and why, what it cost in usage and in people's review time, and what the model saw that earlier work hadn't. Say what wasn't checked. If the answer was "not much", say that, and make the next refit a trial only.

If they ask which model to buy, that is a different question. See [`compare-models.md`](./compare-models.md).
