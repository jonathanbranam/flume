# Screens of Claude Code

What Claude Code 2.1.358 shows, styling included, for the tests of typing into an agent's pane. Each
file is the whole screen of a pane 100 columns wide:

- `empty.txt`: an empty input line
- `hint.txt`: Claude Code's own hint while a message is queued
- `hint-words-typed.txt`: the same words, typed
- `half-a-sentence.txt`: a few words typed
- `second-line.txt`: text only on the second line of the input box
- `shell-mode.txt`: shell mode (`!`)
- `named.txt`: the session has a name, which the upper rule holds

To take them again, start `claude` in an empty folder on a tmux server of its own (`TMUX_TMPDIR` in a
temporary folder), bring it into the state and run `tmux capture-pane -e -p`. For the hint, send a
second message while it writes a long answer. Then take out what is personal: account, plan, paths,
usage figures. Change nothing between the two rules of the input box.
