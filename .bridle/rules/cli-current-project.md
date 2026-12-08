---
id: cli-current-project
severity: must
roles: [worker, manager, project-manager, orchestrator, advisor, aide]
---
A command with a project scope uses the current folder's project by default, takes `--project`
from anywhere, and `--all-projects` where it can show every project.

- Get the project from the one shared function (`src/cli/project-scope.ts`), never your own:
  `--project` / `--all-projects` / `--workspace`, then the folder's project, then a flume agent's
  registered project (`$AGENT_NAME`), then the workspace. The tmux pane's name picks no project.
- A command that changes things also takes `--workspace`.
- Its `--help` states the default, and it is listed in the cli spec (r-d6e3) with its scenarios.

Intent: `docs/intent/cli.md` (i-c3a7).

Why: the human, 2026-12-08 (via aide, verbatim; fl-r868): "Whenver I'm inside a regustered fkyne
project folder from the CLI and I run any flume command, flume should recognize that I'm inside of
that project and apply those project overlays. [...] This should apply to ALL flume commands."
