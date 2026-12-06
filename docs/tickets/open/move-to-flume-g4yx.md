---
id: fl-g4yx
title: "Move flume to its own tasks: a flume root in the flume repo, a stable daemon install, the open tickets moved with their IDs, bridle tickets retired for this repo"
kind: chore
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-v7pe, fl-jz9b]
---

## The ask

Move flume's own development from bridle tickets to flume tasks. Set up a flume root inside the flume repo (`flume/`), run the daemon from a stable install, move the open tickets keeping their IDs, and stop using `bridle ticket` for this repo. Because the tasks are in the repo, the bridle gateway shows them, so the human can still read everything from the phone. This is ticket 3 of the dogfooding minimum (docs/research/dogfooding.md section 5), after fl-b6z4 (landed) and fl-v7pe.
