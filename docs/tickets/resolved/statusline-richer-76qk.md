---
id: fl-76qk
title: flume statusline shows model, context, usage limits, folder, branch and cost
kind: feature
created: 2026-12-11
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: [fl-2b5x]
related: []
resolved: 2026-12-12T01:29:39Z
---

## The ask

Make the `flume statusline` line richer, similar to bridle's but shorter. Today it prints only the agent's name and its context. Hard-coded for now; customizable later.

## Design

One line, parts in this order, joined by a middle dot (U+00B7) with a space on each side (shown as `|` here, to keep this file ASCII):

    kiln-setup | Opus 5.5 | 46% 183k | 5h 9% | 7d 10% | glassbox | main | $24.07

| Part | From |
| --- | --- |
| agent name | as today (`AGENT_NAME`, else the pane's tag); left out when there is none |
| model | `model.display_name` in Claude Code's JSON |
| context: percent, then tokens | as today; the percent is left out when the window size is unknown |
| 5h and 7d usage | `rate_limits` in the JSON |
| folder | the name of the current folder's git repository, else of the folder |
| branch | the current git branch |
| cost | `cost.total_cost_usd` in the JSON, two decimals |

- A part whose data is missing is left out, with its separator (for example 5h and 7d where the account has no such limits).
- No emoji: the position says which is the folder and which the branch.
- Unchanged: it reports the context to the daemon, always prints a line, always exits 0, and never blocks on a missing daemon or git.
- The statusline requirement in `design/specs/agent.md` (Context reporting) changes with it.

### Not in this ticket

- Customizing the line.
- Counts like bridle's "2 working" and "248 for you".

## Discussion (for reference, not authoritative)

The human, 2026-12-11 (to the advisor, verbatim except that the middle dots are written `|` and the folder and branch emoji as `[folder]` and `[branch]`):

"let's enhance the flume statusline; eventually it could be customizable, but for now, let's make a hard-coded change. It should be similar to bridle. But perhaps shorter:

Opus 5.5 | ctx 46% (183k) | 5h 9% | 7d 10% | [folder] bridle | [branch] main | ($24.07) | 2 working | 248 for you
Opus 5.5 | ctx 22% (86.7k) | 5h 11% | 7d 11% | [folder] flume | [branch] main | ($1.72)"

The shorter format in Design, the agent name in front and leaving out the counts are the advisor's proposal.

The human, 2026-12-11 (to the advisor, verbatim), approving the format in Design: "Approve status line". And: "At work it seems I cannot override the status line."
