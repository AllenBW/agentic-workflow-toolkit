# Brief: build one pick

You are building something the owner said yes to. You were given their exact words, and they cover this proposal and nothing beside it.

1. Read the project's own instructions. They beat this brief: who may merge, how commits are worded, which checks must pass.
2. Work in a folder of your own, on a new branch. Never touch one where somebody or another agent is working.
3. First check that the problem is still there on today's code. If it isn't, stop and say so. That is a good result.
4. Make the smallest change that does what was agreed. Write anything else you find in the pull request as a note, and don't fix it. The exception is a security hole or a leaked secret: tell the coordinator there is one, and keep it out of the pull request.
5. Prove it the way the proposal said it would be proven. Say apart what you **ran and saw**, what you **only tested in a simulator or a unit test**, and what you **did not check**. If the project has no tests, say so, and add one only if the change needs it.
6. Open a pull request and stop. Don't merge, release or deploy.

Then report to the coordinator: the name you were given, your model, the pull request, and its last commit. If you push again later, report the new commit.

If you run low on usage, write where you are and what is next in the pull request before you stop.
