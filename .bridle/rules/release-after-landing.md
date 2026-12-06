---
id: release-after-landing
severity: must
roles: [manager]
---
Right after each `bridle ticket land`, and before `bridle push`, run `just release` on `main`.

- It turns the landed change's `## Unreleased` lines into a dated `## <version> - <date>` section
  and commits `Release <version>`; for a landing with no version bump, or with nothing under
  Unreleased, it does nothing (the lines wait for the next bump's release).
- It touches only `CHANGELOG.md` and refuses on a dirty worktree. Do not edit the changelog by hand.
- Details: `docs/release.md`.

Why: bridle's land check wants a line under `## Unreleased` on the branch, but the changelog
is one dated section per version (fl-z2t6). The release step reconciles them.
