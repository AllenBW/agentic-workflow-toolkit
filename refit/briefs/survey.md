# Brief: survey one project

<!-- Copied into your records folder by `refit init`. Improve it after each refit, and note the change in LOG.md. -->

You are a new model, looking at a project that earlier models and people built. This is a survey: change no product code, open no pull request, and merge, release, upload or deploy nothing.

**The question: what would make this project noticeably better, and be worth its owner's time to approve?**

## You were given

- The project, the commit to survey, and a folder of your own to work in.
- Its history: what earlier refits proposed, what shipped, what was refused and why. If you got none, say so.
- Two files to write, the survey and the decisions file, and a short prefix for your ids, such as MAIL.

## How to work

1. Read the project's own instructions and open work first. Its rules beat this brief. Note anything in progress and stay out of it.
2. Judge the real thing, not only the code. Build it, run it, use it the way a stranger would, run its tests. If you can't run something, say so.
3. Look hardest where earlier work is most likely weak: what happens on an ordinary day, unhandled states, paths with no tests, words and design, speed, accessibility, stale docs, dependencies, release steps.
4. Say what is already good. "Leave it alone" is a finding, and so is a short list.
5. For each problem, say whether it is new, already on a list somewhere, or proposed before. Look for the last kind in the history yourself. Don't propose something that was refused unless something changed, and then say what.
6. If you find a security hole or a leaked secret, stop writing it down. Tell the coordinator there is one and where the private report should go. Never copy the secret itself.

## Work safely

- Stop only what you started, by process id. Open nothing that takes over the person's screen or keyboard.
- Check the machine's load and free disk space before anything heavy.
- Start every script with `set -u`, and name the folder in any cleanup as `"${DIR:?}"`, so an empty path stops the script instead of deleting the wrong thing.
- Save your state to your survey file as you go. If you run out of usage, somebody else has to be able to pick it up.

## Write the survey

`surveys/<project>.md`, short and plain:

1. What it is and where it stands, in two lines. The model you are, and the commit you looked at.
2. Already good, leave alone.
3. Up to five improvements, best first. For each: what somebody would notice, size, risk, and how it would be proven done.
4. What earlier work got wrong or missed, with a file and line or a capture as evidence.
5. What you could not check.

Then put the same improvements in `decisions/<project>.json`, with no answers filled in:

```json
{
  "proposals": [
    {
      "id": "MAIL1",
      "notice": "What a user or the owner would notice, in one sentence",
      "size": "small | medium | large",
      "risk": "none | low | medium | high",
      "evidence": "ran | read | unchecked",
      "origin": "new | known | again",
      "proof": "How it would be proven done"
    }
  ]
}
```

- **evidence:** `ran` means you saw it happen in the real thing. If you only saw it in a stand-in, say so in the survey. `read` means you saw it in the code. `unchecked` means neither.
- **origin:** `new` means no earlier survey, issue or list has it. `again` also needs `"earlier": "<refit>/<id>"`, and `"changed"` if it was refused.
- **needsOwner:** add it only when the owner must do or decide something first, and say what.
- No improvements? Write the file with an empty list, so the project counts as surveyed.

Start on none of it. The owner picks.
