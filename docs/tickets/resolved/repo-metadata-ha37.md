---
id: fl-ha37
title: "Repo metadata: mark each repo as reference only or worked on, and whether pushing and pulling matters"
kind: feature
created: 2026-12-12
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-7gay, fl-fhay, fl-9v4u]
resolved: 2027-01-01T21:18:21Z
---

**Resolved 2027-01-01**: moved to flume task haze.

## The ask

Extra metadata on every repo added to a flume project, so flume and its agents know how each one is meant to be used. From the human's words, at least:

- whether a repo is reference only (not to be edited or worked on) or one that is worked on;
- for a repo that is worked on, whether pushing and pulling matters: not essential when all development happens on one machine (as with flume), more important when it does not.

## Design

Not designed yet. To decide with the human:

- The fields and their names, where they are recorded, and the default for a repo that has none.
- What flume does with them: only tell agents, or also refuse or warn (for example, work started in a reference-only repo).
- How this fits with reference repos (fl-7gay): one list of repos with metadata, or two kinds of thing.
- Which other project metadata belongs here. The human sees several of these as "Flume project metadata enhancements".

---

## Intent

Not written yet. To be written with the human before this ticket is readied, by the guidance in fl-9v4u.

---

## Discussion (for reference, not authoritative)

The human, 2026-12-12 (to the aide, verbatim): "We need additional metadata on every repo that we add to the project. Some of them are reference only and really shouldn't be edited or worked on. Some of them, we have kind of an idea. I have this kind of idea with Flume: mostly, development happens on the same machine, but for some repos, that's not the case. Somehow, we need to tag repos where pushing and pulling is not really essential, and then tag the repos where pushing and pulling is more important."

And: "A lot of this: several of these things fall under Flume project metadata enhancements."

On writing it down now: "I do want this to end up following the guidance that's being built for Intent, but I'm afraid I'm going to forget if I don't get this written down."
