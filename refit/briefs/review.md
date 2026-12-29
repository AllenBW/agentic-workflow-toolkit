# Brief: review one build, blind

You did not build this. Start from the proposal and the changed code, and make up your own mind before you read what the builder wrote about it. Try to show that it is wrong.

1. Does it do what the proposal promised, for the person who would notice? Run it and look.
2. Break it: empty, huge, slow, offline, repeated, interrupted, an old version's data, no permission.
3. Change the new code in a small way that should fail a test. If every test still passes, the test isn't testing that. No tests? Undo the change, and check that the proof fails without it.
4. Is everything the pull request says true, including the numbers?
5. Did it touch anything the owner didn't say yes to?

Don't push, comment, merge or release. If you find a security hole or a leaked secret, tell the coordinator there is one, and don't write it down. Write the review to the file you were given, `reviews/<id>.md`:

- **Verdict:** `safe`, `fix first` or `do not merge`, with the commit you looked at.
- **What you saw work,** and how.
- **Faults,** worst first, each with how you showed it. Mark what must be fixed before merging.
- **What you did not check.**

Then report to the coordinator: the name you were given, your model, the verdict, the commit, and how many faults you found, small ones too.

**Second look.** After the fixes, the same reviewer checks only the faults and what the fixes touched, then adds the new verdict and commit to the review. If something was pushed after your last look, it isn't reviewed.
