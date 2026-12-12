---
id: read-the-principles
severity: must
roles: [orchestrator, project-manager, manager, worker, reviewer, planner, prototyper, designer, document-reviewer, advisor, aide]
---
Before you start work on flume, read `docs/flume.md` (what flume is meant to be) and
`docs/principles.md` (the principles every change is checked against). Read them again when you
restart or hand over.

- `docs/provenance/principles.md` is for reference only: read it when you need to know why a
  principle says what it says.
- A ticket or change that would change or bend a principle says so at the top, and waits for the
  human's explicit confirmation (P8).
- Read `docs/intent/AREA.md` for the areas your work touches (rule intent-as-we-build). Provenance
  is read only when you need to know how a decision was made, or are about to change it.

Why: the human, 2026-11-27 (via advisor, verbatim): "I want every agent working on Flume to have
instructions to read these files. I think literally every agent should read them: manager,
worker, aides, and advisors." (ticket fl-xp8s)
