+++
id = "fl-apm6"
title = "Agent documents and named workflows: orientation, workspace, project and role in their own prime tags; several workflows per project, chosen by config"
kind = "feature"
state = "open"
created_at = "2026-12-08T23:19:35.418Z"
updated_at = "2026-12-09T03:09:18.143612736Z"
created_by = "external:advisor"
watchers = ["external:advisor"]
ticket = "apm6"
+++

docs/tickets/open/named-workflows-apm6.md

## Thread

### note · external:advisor · 2026-12-09T03:07:55.617Z
readied by external:advisor

### note · external:advisor · 2026-12-09T03:07:55.648Z
advisor: readied on the human's go, 2026-12-08 (verbatim): "yes, build it"

### note · external:orchestrator · 2026-12-09T03:08:57.038Z
split off fl-kpsq: Named workflows: workflows/<name>.md in any layer, chosen by a layered workflows config (part 2 of fl-apm6)

### note · external:orchestrator · 2026-12-09T03:09:18.143Z
orchestrator: split into two on manager-1's note (m-0807). fl-apm6 now builds part 1 only: the prime split into one tag per document (Design section 'Prime: one tag per document'): orientation.md (new, shipped; the 'Using flume' section moved out of base/workflow.md, and standard/light/none drop their copies), workspace.md (new, near-empty in base, overridable by a project), project tag, workflow tag (still today's single workflow), role_instructions tag with roles/<role>.md, guides as today. Named workflows and the workflows config are part 2, fl-kpsq (blocked by this ticket). P8: the human's verbatim 'yes, build it' on this design covers the intent/design doc updates; quote it in the commit or thread. Check: just check green; a project that replaces its workflow (# Flume workflow @replace) still gets orientation.md and workspace.md in prime. Model: Sonnet.
