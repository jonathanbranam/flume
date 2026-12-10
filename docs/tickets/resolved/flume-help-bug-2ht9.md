---
id: fl-2ht9
title: "flume help bug: document the full report lifecycle (drafted to verified or dropped) and how to close a report"
kind: docs
created: 2026-12-10
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-10T00:55:51Z
---

## The ask

`flume help bug`'s template documents only `submitted -> fixed -> verified` and starts every new file at `submitted`, though writing a report and sending it are separate steps. It has no state for "flume answered with a ticket ID", no end for a declined report, and doesn't say when to delete a resolved file relative to committing it. Document the full lifecycle. This is a documentation and template change only. From the human's mailed report.

## Design

- **Statuses**, each with its trigger, in the template's front matter comment and in `flume help bug`:
  1. `drafted`: written, not yet sent to flume. **The template's new default.**
  2. `submitted`: actually sent to flume. Set when it is sent, not when the file is written.
  3. `accepted`: flume answered with a ticket ID. Set together with `task`.
  4. `fixed`: flume's CHANGELOG names that ticket under a version. Set together with `fixed_in` (as today).
  5. `verified`: the filer checked the fix on that version. Terminal. If the check fails: back to `drafted` (same report, not fixed), or `dropped` plus a fresh report, whichever describes it better.
  6. `dropped`: flume declined or won't fix it, with the reason written in the file. Terminal. A human confirms before an agent drops a report.
- **Closing a resolved report:** first commit the file with its final status (`verified` or `dropped`) as its own commit. Then `git rm` it in a separate commit. `docs/issues/` then holds only open reports, and git history keeps the record (`git log --all --full-history -- docs/issues/<slug>.md`).
- `status` stays plain metadata. No flume command validates it.
- Update the template's closing "About this file" lines to match. Every file has one H1 and skips no heading levels. Add or update a spec scenario for `flume help bug` output. Version: PATCH.

## Discussion (for reference, not authoritative)

The human's mail, 2026-12-09, subject "bug filing ticket workflow", attachment `document-the-full-flume-bug-report-lifecycle.md` (kept at `/home/jbranam/work/flume-work/.bridle/inbox/mail/4th0em7julndjb0e3ee1er0f8mi3lq25p1dsjto1/document-the-full-flume-bug-report-lifecycle.md`). Excerpts, verbatim:

"`flume help bug`'s template documents only a partial lifecycle (`submitted -> fixed -> verified`, \"then delete this file\") and starts every new file at `submitted`, even though writing a report and actually sending it to flume are two separately-timed actions, there's no state for flume having acknowledged a report before it's fixed, and the documented end state (\"verified, or delete the file\") doesn't say how a *declined* report ends, or when/how the delete actually happens relative to committing the final status."

"Commit the file with its final status (`verified` or `dropped`) set first, as its own commit -- so the resolution itself is recorded in git history before the file disappears. Then `git rm` the file and commit that removal separately."

"`status` is plain metadata, not validated by any flume command. This is a documentation/template change for `flume help bug`, not new CLI logic."
