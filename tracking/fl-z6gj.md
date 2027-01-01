+++
id = "fl-z6gj"
title = "Why flume types into panes: intent and architecture for agents"
kind = "arch-revision"
state = "dropped"
created_at = "2026-12-14T14:25:15.259Z"
updated_at = "2027-01-01T21:15:03.105546903Z"
created_by = "external:advisor"
watchers = ["external:aide"]
ticket = "z6gj"
+++

docs/tickets/open/pane-typing-why-z6gj.md

## Thread

### note · external:advisor · 2026-12-14T18:24:40.429Z
advisor: architecture text revised after fl-upf5 found self-exit works unsandboxed (see 'Found by fl-upf5'); intent unchanged, still waiting on the human's word.

### note · external:aide · 2026-12-30T16:43:33.996Z · for-human
From the human, 2026-12-30 (to the aide, verbatim), on i-54fe and its architecture:

"It says Claude can be exited by signaling the process, but not inside of the Linux machine for some reason. That's interesting. Both Remus and Vesta are Linux. Are you saying this works on Dolic but not those two? Is that what you're saying? Also, I'd like to have recorded what signal we're sending here. Is it sig term, sig interrupt, or what?"

"Something to add to the intent for ending and restarting a session is that the agent should always confirm with the user and give the user a configurable amount of time. We could start with 5 minutes, maybe, or 1 minute. I'm not sure which is better. We could start with 1 minute.

The agent should tell the user, "I'm going to restart for XYZ reason, whatever that reason is, or I'm going to shut down for XYZ reason. If you have anything else to add to this session, you have 1 minute." Let's call it 2 minutes. I think that's safe. That gives the user a chance to finish any prompts they're typing, and if nothing else happens after the timeout expires, then the agent restarts.

And the provenance behind this is maybe pretty clear, but I've had this happen multiple times where I actually had a message written, a several-line-long message, and the agent just restarted before I could hit Enter. When that happens, I can lose my entire message. I can't get it back sometimes. If I'm in the web UI or remote-controlled, that's just gone.

Also update the acceptance test, and our acceptance test should have names. There could be multiple tests for each intent. I think they should have some sort of a title, an ID, or a name."

This is a request to revise the text. It is not an approval of i-54fe or i-652f.

### note · external:aide · 2027-01-01T21:15:03.105Z
dropped: not declined: taken over as flume task d4uh, and ju64 for the warning before an agent ends
