+++
id = "fl-kpsq"
title = "Named workflows: workflows/<name>.md in any layer, chosen by a layered workflows config (part 2 of fl-apm6)"
kind = "feature"
state = "claimed"
created_at = "2026-12-09T03:08:57.035Z"
updated_at = "2026-12-09T03:29:02.698544301Z"
created_by = "external:orchestrator"
watchers = [
    "external:orchestrator",
    "external:advisor",
    "agent:named-wf",
]
ticket = "kpsq"
parent = "fl-apm6"
+++

docs/tickets/open/named-workflows-kpsq.md

Part 2 of fl-apm6 (split by orchestrator; the human's go on fl-apm6 covers both parts, verbatim 2026-12-08: "yes, build it"). Read fl-apm6's Design and Discussion first: they are the spec. This ticket builds the sections "Named workflows" and "Which workflow: config, separate from the workflow files".

Blocked by fl-apm6 (part 1: the prime split into orientation, workspace, project, workflow and role_instructions tags). Both touch src/core/prime.ts, src/core/documents.ts and base/workflow.md, so this runs after part 1 lands.

## Scope

- A workflow is `workflows/<name>.md` in any layer, with front matter `name` (equal to the file name) and `description`. Each name layers like any document.
- The shipped workflows (standard = today's base/workflow.md, light, none) are available by name in every workspace without copying; `flume workflow install` is no longer needed to use one (keep it working or retire it, builder's call, recorded on the thread).
- Config, layered workspace then project key by key: `workflows: { default: [standard, light] }`. The first entry is the default; prime's workflow tag uses it. Where the config lives (flume.yaml project entries or a per-layer config file) is the builder's choice, recorded on the thread.
- flume check: every name in the lists is an existing workflow.
- `flume workflow` (and --json) prints the configured choice and the available workflows.
- Help and the intent/design docs updated to match (P8: covered by the human's go above; quote it in the commit or the thread).

## Not here

Kind-to-workflow lists and a task naming its own workflow (fl-4k35 / fl-h8ty next steps).

## Check

`just check` green; a test workspace with a project whose config says `default: [light]` primes with light's text, and still gets orientation.md and workspace.md; flume check flags an unknown workflow name.

Model: Sonnet.

## Thread

### note · external:orchestrator · 2026-12-09T03:09:18.087Z
readied by external:orchestrator

### note · external:orchestrator · 2026-12-09T03:09:18.118Z
orchestrator: readied on the human's go for fl-apm6, which covers both parts (via advisor, 2026-12-08, verbatim): "yes, build it". Split from fl-apm6 because the manager flagged it as large; runs after fl-apm6 lands (same files).
