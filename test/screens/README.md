# Screens of Claude Code

What Claude Code 2.1.358 shows, styling included, for the tests of what flume
sees in an agent's input line. Each file is the whole screen of a pane, 100 columns wide if nothing else
is said:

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
- `full-words-below.txt`: Claude Code's full-screen mode, 100 by 24: eight empty lines, then a word, the cursor on
  the first line; the lower rule says that two lines are hidden below (Ctrl+J eight times, `word`, Up eight times)
- `small-*.txt`: panes of 26 by 6. The end of a tall screen stays in view, so the box's upper rule goes first:
  `small-empty`, `small-words`; `small-words-hidden` (a word and four empty lines below it, which hide it);
  `small-empty-lines` (two empty lines, then a word); `small-shell` and `small-shell-words` (shell mode)
- `small-full-*.txt`: the same in Claude Code's full-screen mode, where the lower rule goes first:
  `small-full-empty`, `small-full-words`, `small-full-words-above` (five lines; the upper rule says that two are
  hidden), `small-full-empty-lines` (the word is off the screen), `small-full-shell`, `small-full-shell-words`, and
  `small-full-rule-last` (26 by 5: of the box only the upper rule shows)

To take them again, start `claude` in an empty folder on a tmux server of its own (`TMUX_TMPDIR` in a
temporary folder), bring it into the state and run `tmux capture-pane -e -p`. For the hint, send a
second message while it writes a long answer. For the suggestion, send a message in a session that is
not logged in (`CLAUDE_CONFIG_DIR` in a temporary folder); for the one letter, type it and press Left. For vim mode,
start it with `--settings '{"editorMode":"vim"}'`; for the full-screen mode with `CLAUDE_CODE_NO_FLICKER=1`.
Make a small pane with `tmux resize-window`; an empty line is Ctrl+J. Then take out what is personal: account, plan, paths,
usage figures. Change nothing between the two rules of the input box.
