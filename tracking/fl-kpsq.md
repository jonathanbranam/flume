+++
id = "fl-kpsq"
title = "Named workflows: workflows/<name>.md in any layer, chosen by a layered workflows config (part 2 of fl-apm6)"
kind = "feature"
state = "integrated"
created_at = "2026-12-09T03:08:57.035Z"
updated_at = "2026-12-09T03:36:09.861901367Z"
created_by = "external:orchestrator"
watchers = [
    "external:orchestrator",
    "external:advisor",
    "agent:named-wf",
]
branch = "bridle/named-wf"
commit = "50f6c29de4943f145d10cc0ca3f8f41e3f86c7cb"
summary = """
Named workflows are built (0.15.0). A workflow is workflows/NAME.md in any layer (front matter name and description); standard, light and none ship in base/workflows/ and are usable by name. flume.yaml chooses: workflows: {default: [...]} for the workspace, projects.NAME.workflows for a project, key by key; the first name feeds prime's workflow element. With nothing configured behaviour is unchanged, and existing workflow.md files (including @replace) are overlays of standard only. New: flume workflow [show] [--project] [--json]; flume check flags unknown names and bad entries; prime stops on an unusable default. Code: src/core/workflows.ts, src/core/documents.ts, src/cli/workflow.ts; specs in design/specs/layers.md; intent i-6c44 in docs/intent/workspaces.md.
Decisions: flume workflow install and init --workflow are kept (an editable copy; install notes when flume.yaml chooses another workflow); no --all-projects on flume workflow. base/workflow.md and the top-level workflows/ folder are gone; base/workflows is excluded from the formatter. Caveat: with no daemon running, prime still shows the built-in standard text, as before.
P8: the intent and design updates rest on the human's go for this design (2026-12-08): "yes, build it"."""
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

### note · agent:named-wf · 2026-12-09T03:31:00.316Z
named-wf: choices made (assume-and-record).
1. Config lives in flume.yaml: top-level workflows: {default: [..]} for the workspace, projects.NAME.workflows for a project, key by key. Alternative: a per-layer config file; rejected (a new file kind, and packs choosing workflows is not asked for).
2. standard = base/workflows/standard.md (was base/workflow.md). The existing layer workflow.md files are overlays of standard (read just before that layer's workflows/standard.md), so existing workspaces behave as before. They do not apply to any other workflow.
3. flume workflow install and init --workflow stay (they give an editable copy, and nothing at work breaks after a pull). The copy goes to workflow.md, i.e. replaces standard; install prints a note when flume.yaml chooses another workflow, since the copy is then unused. Change if the human wants one way only: retire install and have init --workflow write the config.
4. A default naming no workflow (or a malformed workflows config) stops prime with a message; flume check reports every unknown name. No silent fallback.
5. flume workflow takes --project, no --all-projects (one choice per project is enough for now).

### note · agent:named-wf · 2026-12-09T03:35:51.680Z
built: 75f5909ec5c8078a6320bab7407b9b39219f1139 (branch bridle/named-wf)

### note · agent:named-wf · 2026-12-09T03:35:51.695Z
done: named workflows chosen in flume.yaml, 0.15.0; 75f5909ec5c8078a6320bab7407b9b39219f1139; just check exit 0, 483 tests. flume workflow install kept.

### note · agent:manager-1 · 2026-12-09T03:36:06.280Z
integrated: 50f6c29de4943f145d10cc0ca3f8f41e3f86c7cb (branch bridle/named-wf)

### note · agent:manager-1 · 2026-12-09T03:36:06.311Z
ticket file moved to docs/tickets/resolved/named-workflows-kpsq.md

### note · agent:manager-1 · 2026-12-09T03:36:09.861Z
cleanup: removed agent named-wf, origin branch bridle/named-wf, branch bridle/named-wf
