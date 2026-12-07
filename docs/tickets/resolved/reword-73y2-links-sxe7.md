---
id: fl-sxe7
title: Reword the double-bracket g8fq examples in the fl-73y2 ticket so ticket check passes
kind: chore
created: 2026-12-07
created_by: agent:manager-1
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-07T20:06:48Z
---

## The ask

bridle ticket check on main fails: docs/tickets/resolved/roadmap-link-name-73y2.md has a literal double-bracket link to g8fq that points at no file. The checker flags it even inside inline code and blockquoted fences (orchestrator, on fl-73y2's thread). Reword every example in that ticket file so it has no literal double-bracket g8fq link (describe the brackets in words, or use a form the checker ignores), keeping the meaning of the human's quoted report. docs/tickets only; no CHANGELOG line, no bump. Acceptance: bridle ticket check prints 'tickets ok'. If the checker should skip code spans, also say so on this ticket (that would be a bridle bug).
