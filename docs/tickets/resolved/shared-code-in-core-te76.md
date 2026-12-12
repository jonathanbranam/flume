---
id: fl-te76
title: Move the shared version and git code into core
kind: chore
created: 2026-12-12
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-12T16:35:37Z
---

## The ask

Move the code that several parts of flume share into `src/core/`, so that each part depends only on the parts the architecture page says it does. The human, 2026-12-12: "I'd be happy to do that code cleanup that you described as a task ticket."

## Design

No behaviour changes: no spec, help text or output changes, and the tests pass with only their import paths changed.

- `src/cli/version.ts` moves to `src/core/version.ts`. Used by `cli/`, `daemon/` and `migrations/`. It finds `package.json` from its own location; that must still work.
- `src/daemon/git.ts` moves to `src/core/git.ts`. Used by `daemon/`, `migrations/` and `cli/` (which gets it through `src/daemon/index.ts`; import it from `core/` instead).
- Afterwards nothing in `core/` imports from another folder, and nothing in `daemon/` or `migrations/` imports from `cli/`. `migrations/` imports nothing from `daemon/`.
- In `docs/architecture.md`, section "The implementation today": remove the last paragraph ("Not as it should be"), and make the list of folders true again.

### Not in this ticket

- Any other move or tidying.
- A check that enforces the folder dependencies.

---

## Intent

None.

---

## Discussion (for reference, not authoritative)

Found while writing `docs/architecture.md` (2026-12-12): `daemon/` and `migrations/` import flume's version from `cli/`, and `migrations/` and `cli/` take their git functions from `daemon/`.
