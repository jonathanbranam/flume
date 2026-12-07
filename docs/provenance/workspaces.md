
# Provenance: workspaces

Where each intent item in [workspaces](../intent/workspaces.md) came from. For reference only. Written for fl-fhay, after bug fl-87ym; the human's words verbatim.

## Scope

- 2026-12-07 (fl-87ym, to the aide): "I don't understand how this bug exists. It leads me to have a lot of doubt about our current testing scenario, and we should have clear intent and provenance files documenting this and specifications that govern this."
- 2026-12-07 (fl-fhay, to the advisor), asked whether the one-repo setup stays with fl-tf7c: "yes I still have single-repo setups they just aren't my workhorses". From fl-tf7c's ask: "The workspace is the workhorse: it is fine if the current version supports only the workspace."
- 2026-12-07 (fl-fhay, to the advisor), asked whether naming the root after the workspace (`raft-flume`; also floated: RAFT Yard, RAFT HQ, fl-84w9) belongs in the intent: "no".

## i-65b3 A workspace is one folder

- docs/flume.md (the human's description of flume): "The expected use case is for a single person working on a single workspace on a single computer (one file system)."
- Already the documented setup (flume help setup): `flume init` creates `.flume/` in the workspace, git-ignored, holding the daemon's address and the task root.

## i-7685 The flume root is a repository the workspace names

- docs/flume.md: "Flume keeps its files (tasks, workflows, configuration) in a repository the user chooses".
- 2026-12-07 (fl-84w9, to advisor/context): "I think what we're resolving here is that a context repo is distinct from the Flume HQ, whatever we're calling it, Flume Yard. I think that's the decision for this ticket."

## i-0b9b Projects are repositories beside the root

- docs/flume.md: "a project is a single git repository; a workspace is a collection of related projects."
- 2026-12-07 (fl-84w9): "For the first decision level, we don't have to treat them specially. Just treat them as any other Flume project".
- The RAFT bug report (fl-87ym, mailed by the human) describes this layout: the workspace folder with `.flume/config.yaml` naming `raft-flume`, and the project repo `raft-payment-fraud-parity` beside it.

## i-c81d The root rebuilds the workspace

- Already the documented behaviour (flume help setup): `flume clone <git-url>` "clones the tasks repo, runs init, and clones each project listed in its flume.yaml." No separate decision by the human; recorded here as part of the layout for review.

## i-6f6c Every command finds the root the same way from anywhere in the workspace

- flume help usage: "Run commands from any folder inside the workspace." Quoted by the human's bug report (fl-87ym) as the expected behaviour.
- 2026-12-07 (fl-87ym): the bug report, and the human's words above under Scope.
- The fl-xxrv audit found the lookups disagreeing beyond fl-87ym (fl-m5j7, fl-twyb, fl-dsny).

## i-91f1 The documented layout is the tested layout

- 2026-12-07 (fl-87ym): "It leads me to have a lot of doubt about our current testing scenario". The fl-xxrv audit found almost every test fixture put the workspace, the root and the current folder in one folder; fixed by fl-cdea.
