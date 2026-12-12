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

## Design

Not designed yet. Today flume has no push or pull of the tasks repo. To decide with the human:

- The debounce: 1 minute, 5 minutes or another time, and whether it is configurable.
- Pulling: whether the daemon pulls at all, and when. The aide's suggestion: start with push only, and add pulling when someone works on the same tasks repo from two machines.
- Failures: how a network or authentication failure is retried, and when it is worth telling the human. Commits stay local meanwhile, so nothing is lost.
- Conflicts: how the human is notified, and what the daemon does until they have resolved it. The aide's suggestion: never force-push, and never merge or rebase by itself.
- A tasks repo with no remote: nothing to push, and no error.
- A tasks repo that is also the project's own code repo: whether pushing its current branch automatically is wanted there.
- The setting: its name, where it lives, and how it relates to the push and pull metadata of project repos (fl-ha37).

---

## Intent

Not written yet. To be written with the human before this ticket is readied, by the rule from fl-9v4u.

---

## Discussion (for reference, not authoritative)

The human, 2026-12-12 (to the aide, verbatim): "there's another issue with push and pull, get push and pull, that I had overlooked, and that's for the Flume tasks repo itself, the Flume yard, whatever we're calling it for each project.

I think the daemon, the Flume serve, should always push that repo, and it could pull as well. It doesn't really matter. I think it could pull. What we need is some default behavior with pushing and pulling that repo, and then some configuration to control that, to turn it off if I need to turn it off for some reason.

I don't see any reason for the daemon not to push in most cases, because even at work, the daemon should most likely be able to push. There are times when maybe the network's down, or I occasionally have authentication errors, so it needs to be designed intelligently.

Anyway, record this as the ticket, though: I want that in most cases there should be automatic pushing, and I hate to push for every commit. It seems like a waste of network resources and whatnot. There should be at least some sort of 1-minute or 5-minute debounced pushing, I don't know. That's obviously going to bring up the issue of potential conflicts, which we'll have to handle somehow. At a minimum, I think for those conflicts, we should just try to push, and if there are conflicts, then somehow we notify the human."
