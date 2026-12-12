---
id: settings-read-true
severity: should
roles: [orchestrator, project-manager, manager, worker, reviewer, planner, prototyper, designer, document-reviewer, advisor, aide]
---
Flume's configuration settings read the same way, so that each one is easy to understand and set.
This rule covers the settings in flume's configuration files (`.flume/config.yaml`, `flume.yaml`).
It does not cover command-line options, where a `--no-X` that turns off a default is the usual form
(`--no-header`).

- **An on/off setting is true when the thing happens.** Never name one for what it stops: no `no_`,
  `disable_`, `skip_` or `without_`. "Off" is `false`, never `true`.
- **The name is a short statement of what flume does**, understood without the help: `push_tasks_repo: true`
  (the daemon pushes the tasks repo), not `push` or `sync_mode`.
- **Choose the default behaviour first, then the wording.** Where most people want the behaviour, the
  default is `true`. A setting whose default is `false` is fine when the behaviour is something to opt in
  to; do not turn the name around to get a `true`.
- **One default**, the same everywhere, stated in the help. It does not depend on other settings or on
  the layout. Where a new workspace needs another value, `flume init` writes the line.
- **A number's name has its unit**: `context_restart_minutes`.
- **Add a setting only when someone needs to change it** (P1).

Why: the human, 2026-12-12 (ticket fl-fj2c): "we should have a guide on how to write good configuration
flags, but the flag should say: configuration flags should be set to read from the true sense wherever
possible, not be double negatives. Generally, it should say something like: the daemon pushes the flume
repo, and it should default to yes or true."
