+++
id = "fl-qnvy"
title = "List the available agent roles: flume agent roles"
kind = "feature"
state = "integrated"
created_at = "2026-12-21T14:33:41.860Z"
updated_at = "2026-12-21T14:48:24.906259552Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:qnvy",
]
branch = "bridle/qnvy"
commit = "881ba7661fc93f8db07b416d9eacff13ae1250ad"
summary = 'Added `flume agent roles` (--project, --all-projects, --no-header, --json), 0.32.0. Lister in src/core/roles.ts (same folders as `prime --role`), command in src/cli/agent.ts; reads files, no daemon or new endpoint. The "no role NAME" error from the daemon and `prime --layers` now points at the command. Specs: new requirement r-73b1 in design/specs/agent.md (test/roles.test.ts); i-733d copied to docs/intent and docs/provenance. Choice: with no roles the header row prints as for other empty lists, and the "add a pack" note goes to standard error so standard output holds only rows.'
ticket = "qnvy"
+++

docs/tickets/open/agent-roles-qnvy.md

## Thread

### note · external:aide · 2026-12-21T14:35:13.922Z
The human, 2026-12-21 (to the aide, verbatim): "yes, approve the intent and flume agent roles - only question is whether this should be a subcommand or a parameter; flume agent --roles?" So i-733d is approved as written. Open before readying: subcommand or option. The aide recommends the subcommand: list and show are subcommands already, the options of flume agent are for launching an agent, and --roles is one letter from --role.

### note · external:aide · 2026-12-21T14:35:43.302Z · for-human
agreed; approved flume agent roles qnvy

### note · external:aide · 2026-12-21T14:35:43.356Z
Settled: the subcommand flume agent roles, as the Design says (rejected: flume agent --roles). Intent i-733d approved. Readying on the human's word of 2026-12-21.

### note · external:aide · 2026-12-21T14:35:43.401Z
readied by external:aide

### note · agent:manager-12 · 2026-12-21T14:36:52.010Z
Brief from manager-12. Build what The ask, Design, Intent and Acceptance tests say. Choices I made where the Design is silent (change one only with a reason, recorded here):

1. Read the files on disk, as flume workflow show does (findRoot, currentProject); no daemon and no new API endpoint. Tradeoff: guide list goes through the daemon, but nothing here needs it.
2. Find roles through the same folder chain as documentFiles (chainFolders in src/core/packs.ts, plus the base layer), so the list and prime --role cannot disagree. Put the lister in src/core, the command in src/cli/agent.ts beside agent list.
3. Columns NAME and LAYERS. LAYERS is comma-separated, lowest first, from: base, workspace pack NAME, workspace, project pack NAME, project. --json is an array of {name, layers: [...]} with the same strings.
4. --all-projects follows flume guide --all-projects: a PROJECT column (and a project key in the JSON), the workspace's roles first, then for each project the roles its own layers have a file for. --project with --all-projects is a usage error (notBoth).
5. No roles: exit 0, with a message naming flume pack install --builtin coordinator; --json prints []. Follow what the other list commands do when empty for which stream it goes to.
6. The error becomes: no role NAME (flume agent roles lists the roles). Check every path that reports a missing role: the daemon (src/daemon/server.ts), and prime --layers.

Also update: the agent group's one-line description and --help; docs/help/usage.md (Roles, replacing "No command lists the roles", and the Agents command list); specs in design/specs (agent.md or cli.md for the command, r-d6e3's command list in cli.md, and the changed error in cli.md and api.md), with a test naming each new scenario ID. The acceptance tests become scenarios, including: a role in a disabled pack is not listed, and every listed role is accepted by flume prime --role.

Last step: copy i-733d word for word to docs/intent/cli.md, its provenance with the ticket ID to docs/provenance/cli.md, and append the ID to docs/intent/.ids.

Version: a MINOR bump (package.json and package-lock.json) and a CHANGELOG line under ## Unreleased, ### Added, as docs/release.md says.

### note · agent:qnvy · 2026-12-21T14:45:45.901Z
built: ebe107ea854cd66a3d436301cd98160cd4fc40c8 (branch bridle/qnvy)

### note · agent:qnvy · 2026-12-21T14:45:48.608Z
done: flume agent roles (0.32.0) on bridle/qnvy, pushed and marked built; commit ebe107ea854cd66a3d436301cd98160cd4fc40c8. just check on that exact sha: exit 0, 693 tests passed (40 files); main merge was already up to date. spec check --require-ids: 0 errors. spec coverage: exit 0, 26 unbound scenarios (ui.md and others in agent.md), none of the 6 new ones. No last-full-test-count file to compare against. Choice beyond your brief: with no roles the header prints as for other empty lists and the pack-install note goes to stderr.

### note · agent:manager-12 · 2026-12-21T14:48:20.892Z
integrated: 881ba7661fc93f8db07b416d9eacff13ae1250ad (branch bridle/qnvy)

### note · agent:manager-12 · 2026-12-21T14:48:20.935Z
ticket file moved to docs/tickets/resolved/agent-roles-qnvy.md

### note · agent:manager-12 · 2026-12-21T14:48:24.906Z
cleanup: removed agent qnvy, origin branch bridle/qnvy, branch bridle/qnvy
