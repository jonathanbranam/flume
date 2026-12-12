---
id: fl-jde4
title: A task has an owner, and can be lent to a reviewer or the human who returns it
kind: feature
created: 2026-12-12
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-12T03:44:45Z
---

## The ask

A task has an owner, and can be lent to one other party (an agent or the human) who hands it back, so it is always clear who the task is waiting on, what is asked of them, and who gets it back.

## Design

- A task has an **owner** (responsible for it) and an **assignee** (who has it now). Usually they are the same.
- `flume task claim` and `flume task assign <id> <name>` make that name both. `agent start --task` does the same for the agent it launches.
- `flume task ask <id> <name> --for <what> ["<details>"]` lends the task: the assignee changes, the owner stays. The details, when given, are a comment.
- **Asked for** is a short field on the task: what the assignee is asked to give. Required when lending. The common words, listed in the help and the agents' text: `input` (a fact or thoughts), `decision` (a go or no-go, or a pick between options), `review` (findings; the comment says on what), `validation` (does it do what was asked), `action` (a step only they can do: a login, a permission, a command outside the sandbox). Any other short text (one line, 40 characters at most) is accepted; the help says to use `review`, or `<kind>-review` when the kind matters. Anything longer goes in the comment.
- `flume task return <id> "<result>"` gives it back to the owner, whoever that is. The caller does not need to know the name. The result is a comment. "Asked for" is cleared.
- Never more than two. While a task is lent, whoever has it cannot lend it on; they return it and the owner asks the next one. The human can override.
- "Waiting on" is not a mark of its own: it is the assignee, when that is not the owner. `task list` and `task show` say both, e.g. "human, for decision", and `--json` has the field.
- A task with no owner can be lent to the human too: that is "needs the human's go". Returned, it has no holder and an agent can take it.
- An external event (a deploy, a vendor) is not an assignee. The owner keeps the task and says so in a comment; a blocker that is a task uses `blocked-by`.

## Discussion (for reference, not authoritative)

From the kiln onboarding report, 2026-12-11, finding F6: no way to mark a task as waiting for the human's go; assigning it to `human` also means "yours to do". The advisor first proposed a "waiting" mark with a reason.

The human, 2026-12-11 (to the advisor, verbatim): "Does waiting always mean "on the human"? Or some external event? If not it should say who it is waiting on.

I'm not really sure about waiting. I was thinking it might be the right choice, but I thought we had talked about a task having an owner and then being assigned to a different person. I was thinking that would be the waiting-on thing.

I think if a task needs a security review, is it assigned to the security reviewer? But then how does the security reviewer know exactly the right agent to assign the task back to? That's the thing I was thinking about: I think we have this pattern where a task will bounce between two agents or the agent and a human, and we should know who gets the task back. I don't think it should be more than one person, or two between two different principles in the system."

The advisor searched flume's tickets and docs for an earlier owner and assignee discussion and found none written down.

The human, 2026-12-11 (to the advisor, verbatim): "I feel like some sort of a structured field, or at least even an unstructured field, maybe like a free text or short free text field on what we're waiting for, would be helpful. It'd be approval, review, security review, or something.

I think there should be, in addition to owner and assignee, or whichever way that goes, some sort of an indication of what is being asked for. Anything should go in the comments. Any longer text should go in the comments, but I think a short set of common nouns or verbs for what is being asked for would be really helpful."

The advisor proposed nine common words: answer, decision, approval, plan-review, code-review, security-review, validation, access, action, with any other short text accepted. The human, 2026-12-11 (verbatim): "Answer and decision feel too similar. Otherwise good." `decision` was dropped; `answer` covers it.

The human then cut the list down, 2026-12-11 (verbatim): "I'm not sure about all the reviews maybe there are too many. Code review design review security review UI review. Maybe just review and use a comment." On answer, approval, access and action: "So many A- words! Let's find synonyms. Permission maybe?" On the advisor's input, approval, review, validation, help: "Maybe decision not approval". The list is now input, decision, review, validation, help.

The human, 2026-12-11 (verbatim): "I'm not sure on help. We can have 1-2 A words here." The advisor put `action` back in its place: `help` is vague, and an agent that is merely stuck would use it. The list is now input, decision, review, validation, action.

Asked whether they were happy with the lending rules (the owner stays while a task is lent, `return` always goes back to the owner, whoever has it cannot lend it on, the human can override) and whether to ready the ticket, the human, 2026-12-11 (verbatim): "Approved".
