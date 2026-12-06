---
id: fl-z2t6
title: "Changelog like meta-notes: a dated section per version at each landing, short user-facing lines, no Unreleased list"
kind: chore
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-xsrg]
---

## The ask

Flume's CHANGELOG.md puts every landing under one `## Unreleased` heading, because version headings are cut only at a release and none has been cut. The entries are also long and internal. The human wants a changelog like meta-notes': each landing adds its own dated version section, newest first, with one or two short lines a user can act on. That lets a client (like the trial workspace) see which version fixed its issue.
