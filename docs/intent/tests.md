# Intent: tests

Flume's tests are the ones in its own repository, which agents and the human run.

## i-1de4 Running flume's tests touches nothing real

Running flume's tests changes nothing outside the tests: no tmux pane, saved agent, daemon, workspace or task of the person or agent who runs them. They give the same result in an agent's session, in the human's shell, and in a worktree inside a workspace whose daemon is running. This holds for a test written later without its author having to think of it.

Why: agents run the tests before they hand in work, on the computer where the real work goes on. Tests that depend on their surroundings fail for reasons that are not the change's, and tests that reach out of them break other agents' work.
