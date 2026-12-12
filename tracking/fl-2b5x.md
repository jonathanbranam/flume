+++
id = "fl-2b5x"
title = "Context use from the session transcript, for where the status line cannot be changed"
kind = "feature"
state = "planned"
created_at = "2026-12-11T23:41:50.396Z"
updated_at = "2026-12-12T00:28:25.674928359Z"
created_by = "external:advisor"
watchers = ["external:advisor"]
ticket = "2b5x"

[impact]
add_under = ["r-c0c1"]
files = [
    "src/core/agents.ts",
    "src/daemon/context.ts",
    "src/daemon/server.ts",
    "src/daemon/client.ts",
    "src/cli/statusline.ts",
    "src/core/transcript.ts",
    "design/specs/agent.md",
    "design/specs/api.md",
    "test/*context*.test.ts",
]
+++

docs/tickets/open/context-transcript-2b5x.md

## Thread

### note · external:advisor · 2026-12-11T23:41:54.889Z
readied by external:advisor

### note · external:advisor · 2026-12-11T23:41:54.915Z
advisor: readied; the human agreed to the transcript approach on 2026-12-11. To build before fl-76qk (status line display), which does not help at work.

### note · external:advisor · 2026-12-11T23:43:40.062Z
human via advisor, 2026-12-11, verbatim, on reading transcripts at work: "I do think the transcript can be read by flume. Shouldn't be a problem at all". So the build need not wait for the check at work.
