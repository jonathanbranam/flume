---
id: fl-b6z4
title: "Handover notes: one note per agent in the flume root, tracked in git, read once at launch and readable again on demand"
kind: feature
created: 2026-12-05
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-05T16:06:42Z
---

## The ask

An agent (or the human) records a handover note before the agent stops. The agent's next launch picks the note up, so its work carries across a restart. Notes live in the flume root and are tracked in git, so they travel with a clone. Each agent keeps only its latest note. This is ticket 1 of the dogfooding minimum (docs/research/dogfooding.md section 5) and builds intent i-7693 (fl-acpm).

## Design

### The file

- One file per agent: `<flume-root>/agents/<agent>/handover.md`. Markdown body, YAML front matter. The per-agent folder leaves room for more files per agent later.
- Front matter:
  - `agent`: the agent's name. It repeats the file name, but it is easy to see.
  - `written`: when the note was written, an ISO 8601 UTC timestamp.
  - `machine`: the hostname of the machine it was written on. For information only; nothing acts on it.
  - `read`: empty until the note is read, then the ISO 8601 UTC timestamp of the latest read.
- Only the latest note is kept. Git keeps the earlier ones as history, and flume does nothing more for history.
- The daemon writes the file and commits each change, as it does for tasks (P6).

### States at launch

| State | What the launch does |
|---|---|
| First start, no note file | default start-up prompt |
| Note file exists, already read | default start-up prompt |
| Note file exists, unread | the note body is the first prompt; flume sets `read` and commits |
| The human gave a prompt at launch | the human's prompt wins (i-7df3); the note stays unread for the next launch |

### Commands

- `flume agent handover write [--name N] [--force] [--file PATH|-]` writes the note. The name defaults to `AGENT_NAME`, and the human uses `--name`. With an existing note it replaces the body, sets `written` and `machine`, and clears `read`. It commits.
  - If the existing note is unread, `write` refuses, changes nothing and exits 1. It prints:
    ```
    the previous handover note for <name> (written <time>) was never read.
    Read it before replacing it: flume agent handover show
    ```
    The message does not mention `--force`. `--force` replaces the unread note, and only `write --help` documents it.
- `flume agent handover show [--name N] [--json]` prints the current note.
  - Each `show` sets `read` to now and commits, the same as a launch.
  - If the note was already read, it first prints a line to stderr, "this note was already read at <previous time>", then prints the note. No flag is needed.
  - With no note it prints "no handover note for <name>" and exits 1.
  - `--json` prints the front matter fields and `body` (rule cli-json-output).
- `flume agent handover mark read|unread [--name N]` sets `read` to now (also on a note already read), or clears it, and commits. Marking an unread note unread changes nothing and says so. With no note it exits 1. So an agent or the human can put a note back for the next launch, or set it aside.
- `flume agent handover --help` says what a good note contains (state, what is in flight, next steps, open questions), so "write a handover note" works with no other instructions (P5).
- `handover` is a subcommand of `flume agent`, routed the way `list` and `show` are. A launch whose prompt is the bare word "handover" is taken as the subcommand, as with `list` and `show` today.
- Specs and tests for each (P7). `flume check` reports a note with bad front matter.

### Assumptions

- The writes go through the daemon, because it owns the files and commits. With no daemon running, `write` and `show` fail the way other daemon commands do. A launch with no daemon uses the default prompt and prints one line saying a note may be waiting.
- The machine is `os.hostname()`. There is no separate machine identity in flume yet.

## Discussion (for reference, not authoritative)

The human, 2026-12-05 (via aide, verbatim, dictated):

"Yes, we need to write and build handover notes. It's important. I feel like it's a little bit strange that all the other agent information lives in the user folder, but we might put the handover note in the workflow repo. It makes me question whether we should move.

Oh no, the agent list. Let me think this through. The agent list is in the user folder because it's system-wide. The handover note being in the workspace folder or the flume folder would technically be okay because it would live with the project itself.

The thing that I'm not sure about with the handover text is whether I want it to be version-controlled and tracked on a new machine. On one hand, I would say yes, that's preferable, like a new clone, even, of the repo. Whereas the other agent tracking is definitely machine-specific about which machine, which agents are running on this machine, and when they were last seen. That's all very, very machine-specific.

I don't know. I think the handover notes should go in the flume folder and be tracked in Git. That's really the better long-term answer. Let's just do it that way. I'm not sure about history of notes. I think we just want the latest note. I think we should use Markdown for the note with YAML front matter. That's our standard for combining structured data and free text.

The note: I think in the front matter, I want to record a number of things for traceability purposes. I think we have OneNote, a separate file for each agent, so we don't even have a folder for this. Let's also talk about the folder structure for this.

It would be OneNote for each agent, and the front matter would contain:

* I think it should just contain the agent's name again. I know it's duplicative, but then it's easy to see.
* The date and the timestamp when the note was written.
* Some indication of the machine. We don't really have machine indicators here, but that may be something we should add. If we can grab that from the system, just the hostname or something, let's put that in there. That doesn't do anything. That's just an informative thing.
* Whether the note has been read or not.

There are a couple of states when an agent begins:

* The agent's first started. There's no handover note, of course.
* Agent started again. It exists. It's resisted before, but there's no handover note for whatever reason.
* The agent wrote a handover note, and that's the next note that should be used next time this agent is run. When the agent runs and reads the handover note, we should mark it as read, but not delete it.
* When the agent writes a new handover note but one exists, we should overwrite the body of the note and, obviously, the written timestamp, and reset the read field to blank.

Agents should be able to read. Even if the handover note says it's been read, the agent should still have a command from Flume to read the note again. The command should indicate the output of running that command, or they should have to maybe pass a flag or something. We should indicate that this note says it's already been read, but the agent should be able to still read the current note if there is one.

When the agent reads it, that should add the read timestamp and commit to get. Write all this up in a ticket, and I'll look over it again. Ask me any questions here about just this one part."

("OneNote" is dictation for "one note". "resisted" is likely "existed".)

The human, 2026-12-05 (via aide, verbatim): "To follow up on the last question, the agent should be able to control. There should be a command with the handover command to mark the note as read or unread, both."

Decisions, 2026-12-05 (the human, via aide, answering the aide's questions):

- Folder: `agents/<agent>/handover.md`, chosen over the aide's suggestion `handovers/<agent>.md`.
- Command: `flume agent handover`, chosen over the aide's suggestion of a top-level `flume handover`.
- Any first read marks the note read (the launch or `show`), not only the launch.

The human, 2026-12-05 (via aide, verbatim): "For the handover note ticket, there's an edge case that I don't see handled in the design: if the agent tries to write a handover note but the previous note was not read. I think that should return, refusing to do that unless the agent passes a force command, a force parameter on the command line. It should return, I think, with the body of the previous handover note. Let's discuss that, but my inclination is to say: refuse the write and say, "The previous handover note was never read. Please read it before replacing it." Our options, I think, are two, here to discuss: 1. The CLI: the daemon would directly return the body of the previous handover note and mark it read. 2. The daemon would respond: "Please read the previous handover note using this command." Give the exact command, and then, once the agent issues the command, that will mark it as read. The other thing I'm unsure on is the read red timestamp. I don't know if that should be the first time it was read or the latest time it was read. I feel like it should be the latest time it was read."

The aide recommended option 2 (a refusal changes nothing; `show` stays the only command that reads a note) and the latest read time, noting that each `show` then makes a commit.

The human, 2026-12-05 (via aide, verbatim): "I would not include or replace it unread. I don't want to encourage that behavior at all. The agent could do that and figure that out through the CLI. It's going to be an allowed behavior because sometimes we might want it, but let's have the default behavior (the suggested correct thing we want the agent to do) be to read it first. With that change, I approve this ticket. We can start working on it."
