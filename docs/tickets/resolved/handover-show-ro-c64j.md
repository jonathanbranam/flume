---
id: fl-c64j
title: "Handover show is read-only: viewing a note no longer marks it read; only the launch that feeds it to the agent does"
kind: fix
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-b6z4, fl-3ubu]
resolved: 2026-12-06T17:01:34Z
---

## The ask

`flume agent handover show` prints the note and marks it read, so anyone who looks at a note (the agent checking its own note, or the human) quietly uses it up, and the next launch starts without it. Nothing errors; the context is just lost. Make `show` read-only. A note becomes read only when a launch feeds it into the new session (as today). `mark read|unread` stays for manual control.

## Design

- `flume agent handover show` (text and `--json`) prints the note and its state and changes nothing. No commit.
- A note becomes read only when a launch with no prompt gives it to the new session (unchanged, fl-b6z4), or through `flume agent handover mark read`.
- `mark read|unread` is unchanged.
- Help: `show` reads "print the handover note (does not mark it read)". The specs (`design/specs/agent.md`, `design/specs/api.md`), `docs/help/usage.md` and the tests are updated to match.
- `restart`'s check for an unread note (fl-3ubu) is unaffected. It now just stays correct after someone views the note.

### Not in this ticket

- A `show --consume` flag ("view and use up"), which the agent suggested for a flow that needs it. No such flow exists today, so it's left out (YAGNI). `show` followed by `mark read` does the same.

## Discussion (for reference, not authoritative)

Found in the human's trial workspace, 2026-12-06 ~11:35 AM ET. Agent scout wrote its handover note, ran `show` to check it worked (knowing from the help that `show` marks it read), and then had to run `mark unread` so the next launch would still pick it up. Asked by the human whether that should change, scout said (excerpt):

> "Should it change? Yes, I think so. A command named show shouldn't change state. ... Agents will check. Checking your work after writing it is the natural thing to do. Any agent that does this marks its own note read, and if it doesn't know to undo that, the next launch quietly skips the handover. Nothing errors. The context is just lost. Humans will look too. ... Read is when the next agent gets it, not when someone views it."
> Suggestion: "Make show read-only. Have the launch mark the note read when it actually feeds the note into the new session. Keep mark read / mark unread for manual control. If some flow really needs 'view and use up', add an explicit flag such as show --consume."

The human, 2026-12-06 (via aide, verbatim): "I think the agent here is correct. Please make a ticket, and we can discuss and clarify if you have further questions."
