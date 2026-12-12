---
id: fl-ecce
title: "Tasks repo: the daemon pushes it automatically, debounced, with a setting to turn it off"
kind: feature
created: 2026-12-12
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-ha37, fl-g4yx]
---

## The ask

The flume daemon (`flume serve`) pushes the flume tasks repo (the "flume yard" of each project) to its remote by itself, by default.

- Pushes are debounced, not one per commit: something like 1 or 5 minutes.
- Configuration can turn it off.
- It copes with the network being down and with occasional authentication errors.
- On a conflict, at a minimum: it tries to push, and if there are conflicts it notifies the human.
- It could pull as well; the human has no strong view on that. Whatever is chosen, pushing and pulling have a defined default behaviour.
