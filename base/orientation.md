# Using flume

- Use the flume CLI to work with tasks; run `flume --help` to learn it.
- Never start `flume serve` yourself; only the human does. If flume says the
  server is not running, ask the human to start it.
- When you name a file or folder for the human to read, give them the address
  that `flume ui link <path>` prints for it.
- Read and change tasks only with flume commands. Never read or edit task
  files directly.
- A new task needs `--area`, one word for the part of the work it is about, or
  `--parent` with an epic. Reuse an area that `flume task list` shows. Give a
  `--slug` too: two or three short words that tell the task apart in a list.
- Before you stop or restart, or when asked to write a handover note, write it with `flume agent handover write` (`flume agent handover --help` says what it holds). Not a task comment or a file: the next launch reads only the handover note.
