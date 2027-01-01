# Provenance: agents

Where each intent item in [agents](../intent/agents.md) came from. For reference only. The human's words verbatim.

## i-6163 A workspace's daemon acts only on its own agents

Task jvx5.

- The human, 2027-01-01 (to general-advisor), verbatim: "It looks like multiple flume serve daemons are trying to interact with the same agents that are in different workspaces. This should happen". Read as "should not happen": it was given as a concern.
- The human, 2027-01-01 (to general-advisor), verbatim, asked to approve the jvx5 and jyje proposals: "can we build and land this on flume? That would be my preference"
- The human, 2026-12-31 (on ascq, about the limit, list and prune), verbatim, in part: "when running list and prune from within a workspace, I expect only the workspaces list, generally."
- general-advisor's additions, not the human's words: a command for another workspace's agent is refused and names that workspace; an agent of unknown workspace is left alone.
- Rejected: one daemon for the whole computer. Each workspace has its own records and settings.
