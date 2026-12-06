---
id: fl-ubb3
title: "flume bug: explain the front matter for an issue filed with flume from another project"
kind: fix
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-xsdn]
resolved: 2026-12-06T17:24:05Z
---

## The ask

flume bug prints a plain template. A project that files an issue with flume keeps a copy with front matter to track it (status, flume's ticket, found and fixed versions), and nothing tells it what that front matter is. flume bug should show and explain it.

## Design

- **`flume bug` prints the template with front matter on top**, filled in where flume knows the value:
  ```markdown
  ---
  title: "Bug: <one line>"
  kind: bug                # bug or feature
  status: submitted        # submitted -> fixed -> verified (then delete this file)
  filed_with: flume
  task:                    # flume's ticket ID, once flume answers with it
  found_in: 0.0.9          # filled with this flume's version
  fixed_in:                # the flume version that fixes it, from flume's CHANGELOG
  ---
  ```
  The `Command`, `Expected` and `Actual` sections follow as today. The `Version:` line goes, since `found_in` replaces it.
- **The project that files the issue owns that file.** Under the template, a short note (also in `flume bug --help`) explains this:
  - Keep this file in your repo, for example `docs/issues/<slug>.md`, and send its text to flume, for example by email.
  - When flume answers with its ticket ID, set `task`.
  - When flume's CHANGELOG names that ticket under a version, set `fixed_in` and `status: fixed`.
  - Check it on that version. Then set `status: verified`, or delete the file.
- Flume never edits the client's copy.
- The spec for `flume bug` and its test are updated.

### Assumptions

- The fields are the ones the trial workspace's issue files already use (`~/work/flume-trial-work/trial-flume/docs/issues/`). They're kept so the trial's files stay valid.
- `flume bug` stays text with no `--json`, because it's a template to paste (rule cli-json-output).

## Discussion (for reference, not authoritative)

The human, 2026-12-06 (via aide, verbatim): "Just one thing I was thinking is that the Flume bug help text should be updated, if you haven't, to explain the front matter for filing a remote ticket."

And, on who updates the client's copy: "For the trial issue files, I think it would be good to pretend like we're doing this for my work, just for the sake of experimenting with that workflow. ... let's take a step back from having you edit those files directly. We'll do a trial run of how it would really work. That means I will go in when I update. When I do the `git pull`, I'll tell an agent on the Flume trial project to verify when a fix has landed."

Later, the human will email issues, the bridle mail bridge will hand them to flume's aide, and the aide will file them as flume tickets.
