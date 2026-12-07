---
id: fl-87ym
title: Workspace and project overlays (workflow.md, project.md) are not found when flume runs outside the tasks repo
kind: bug
created: 2026-12-07
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-07T18:49:33Z
---

## The ask

Run from a project repo or the workspace root, `flume prime`, `prime --layers`, `check` and `guide` miss the workspace's workflow.md and the project's project.md overlays and print only flume's base text; from inside the tasks repo they work. An agent launched the documented way (`cd <work-repo> && flume agent --project <p>`) never gets its workspace or project workflow. Find the tasks repo from the workspace's `.flume/config.yaml` root wherever layers are read, as guides already do.

## Design

- Everything that reads layered documents (prime and the daemon's prime, `prime --layers`,
  `prime --first-prompt`, `guide --layers`, `task template --layers`, `check`) finds the tasks repo
  the same way from any folder in the workspace: walk up to the workspace's `.flume/config.yaml`
  and follow its `root`, as the guides lookup already does, not only up to a `flume.yaml`.
- `flume check` then validates the workspace and project overlays from any folder too.
- A test runs from a sibling project repo and from the workspace root, and sees both overlays.
- **Spec**: a requirement in design/specs/cli.md that every command finds the flume root the same
  way from any folder in the workspace (the tasks repo, a sibling project repo, the workspace root,
  a subfolder of each), with one scenario per kind of folder. The specs say "the flume root"
  today but never say how it is found from a folder outside it.
- **Test fixture in the documented layout**: a workspace folder with `.flume/config.yaml`, a
  separate tasks repo named by `root:` and a sibling project repo. The existing tests build
  fixtures where the current folder is the flume root, which is why this was never caught. Run
  prime (daemon and no-daemon), the `--layers` commands, check, guide and roadmap from each kind
  of folder in it.
- **The daemon too**: the report says the daemon-backed `flume prime` also misses the overlays.
  Find why (how `flume serve` picks its root when started in the workspace folder) and cover it
  in the same fixture.
- Seen by the aide: `findRoot` (src/cli/check.ts) walks up only for `flume.yaml` or `flume/tasks`,
  never through `.flume/config.yaml`; check, roadmap and the `--layers` commands use it.
- Unverified guess from the report: the overlay lookup walks up from the current folder for
  `flume.yaml`. The worker confirms the cause.

## Discussion (for reference, not authoritative)

The human, 2026-12-07 (to the aide, verbatim): "I don't understand how this bug exists. It leads me to have a lot of doubt about our current testing scenario, and we should have clear intent and provenance files documenting this and specifications that govern this."


Mailed by the human, 2026-12-07 (via email, subject "flume bug report"), from their RAFT
project, found in 0.5.0, daemon 0.5.0 (e48b89d8151b). The report, verbatim except the home folder
shortened to `~`:

> Workspace layout: `~/work/raft` is the flume workspace (has `.flume/config.yaml` with
> `root: raft-flume`). `raft-flume` is the tasks repo (`flume.yaml` at its root, `dir: flume`).
> Overlay files exist at `raft-flume/flume/workspace/workflow.md` and
> `raft-flume/flume/projects/raft-payment-fraud-parity/project.md`, both committed.
> `raft-payment-fraud-parity` is a sibling work repo registered as a project in `flume.yaml`.
>
> ```sh
> cd ~/work/raft/raft-payment-fraud-parity
> flume prime --project raft-payment-fraud-parity          # real path, daemon-backed
> flume prime --layers --project raft-payment-fraud-parity # no-daemon path
> ```
>
> Also tried from `~/work/raft` (the workspace root itself, where `.flume` lives) — same result.
>
> Expected: Both commands print the merged workflow/project text, including the sections added by
> `raft-flume/flume/workspace/workflow.md` and by
> `raft-flume/flume/projects/raft-payment-fraud-parity/project.md`. Per `flume help usage`: "Run
> commands from any folder inside the workspace."
>
> Actual: Both commands print only the base/built-in workflow and project text — no overlay
> sections, and `--layers`'s `<!-- from: ... -->` markers never name the workspace or project
> files, only flume's own base/workflow.md and base/project.md. The same commands, run with cwd
> anywhere inside `raft-flume` itself, correctly pick up both overlays.
>
> This also reproduces with `flume check` and `flume guide --project raft-payment-fraud-parity`:
> `flume check` never reports any error for either file (even a deliberately invalid tag,
> `## Bogus @frobnicate`, passes silently) when run from outside `raft-flume`, which suggests the
> files aren't being looked at. The project's `guides/` folder is unaffected — `flume guide
> --project raft-payment-fraud-parity` lists guides under
> `raft-flume/flume/projects/raft-payment-fraud-parity/guides/` regardless of cwd, so this looks
> specific to the `workflow.md`/`project.md` overlay resolution path.
>
> Tried setting `.flume/config.yaml`'s `root:` to an absolute path — no change.
>
> The pattern looks consistent with overlay lookup walking up from cwd looking for `flume.yaml`
> directly, rather than resolving the tasks-repo location via `.flume`'s configured `root`. Since
> the documented usage is `cd <work-repo> && flume agent --name <name> --project <project>`, an
> agent launched the documented way never receives workspace/project overlay content.
