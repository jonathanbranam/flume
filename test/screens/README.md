# Screens of Claude Code

What Claude Code 2.1.358 shows, styling included, for the tests of typing into an agent's pane. Each
file is the whole screen of a pane, 100 columns wide if nothing else is said:

- `empty.txt`: an empty input line
- `hint.txt`: Claude Code's own hint while a message is queued
- `hint-words-typed.txt`: the same words, typed
- `suggestion.txt`: a suggestion of Claude Code's, the cursor on its first letter
- `half-a-sentence.txt`: a few words typed
- `one-letter.txt`: one typed letter, the cursor on it
- `second-line.txt`: text only on the second line of the input box
- `shell-mode.txt`: shell mode (`!`)
- `named.txt`: the session has a name, which the upper rule holds
- `insert.txt`: vim mode, an empty input line in INSERT mode; in NORMAL mode nothing is said of a mode
- `visual.txt`, `visual-line.txt`: the same in VISUAL and in VISUAL LINE mode
- `pasted.txt`: a context notice pasted, not sent
- `pasted-small.txt`: the same in a pane of 30 by 14: the first lines are hidden, as the upper rule says
- `pasted-cut.txt`: the same in a pane of 40 by 10: the lower rule is off the screen
- `pasted-tiny.txt`: the same in a pane of 30 by 10: both

To take them again, start `claude` in an empty folder on a tmux server of its own (`TMUX_TMPDIR` in a
temporary folder), bring it into the state and run `tmux capture-pane -e -p`. For the hint, send a
second message while it writes a long answer. For the suggestion, send a message in a session that is
not logged in (`CLAUDE_CONFIG_DIR` in a temporary folder); for the one letter, type it and press Left. For vim mode,
start it with `--settings '{"editorMode":"vim"}'`; to paste, use `tmux set-buffer` and `tmux paste-buffer -p`. Then take out what is personal: account, plan, paths,
usage figures. Change nothing between the two rules of the input box.
