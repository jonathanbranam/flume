# Provenance: CLI

Where each intent item in [cli](../intent/cli.md) came from. For reference only. Written for fl-gk9s; the human's words verbatim.

## i-fe74 CLI output is for a human; --json is for machines

- 2026-12-07 (fl-gk9s, to the aide): "i'm still not sure on the \"no header row\" really. I feel like JSON is for the agent/computer and the list is for a human... IDK. I think of `docker ps` or just `ps` or `docker images` and they all have header rows. Sure, those are annoying to parse and filter sometimes, so having a --no-header option is great, but... IDK. also one of my agents said \"I don't know what these columns are\" from the output of the commands."
- An agent's words, as relayed by the human in the message above: "I don't know what these columns are". They reached the aide only through that message; no agent session or ticket is known for them.
- The aide agreed and proposed (as recorded on fl-gk9s, not verbatim): a header row and aligned columns by default, `--no-header`, and `--json` for parsing, for every list command, written into the rule cli-json-output, as a separate ticket from fl-zc33; it asked: every list command and the rule, or only task list?
- 2026-12-07 (fl-gk9s), in answer: "yes, and please make sure the intent is updated and we record my words and the agents as provenance for this decision"
- 2026-11-17 (via advisor, the words that started rule cli-json-output): "all output commands should have a --json option though for sure. | jq is super useful" and "right, anything I might want to pipe through jq or anything an agent might want to read or pipe through jq should support --json; your list looks good; write this as a bridle rule for this project's CLI commands as well".
- 2026-12-07 (via aide, on the wording of this item): "Thank you. Yes, I approve that."

## i-c3a7 Flume knows the project you are in

- 2026-12-08 (fl-r868, to the aide): "also - bug report - I ran `flume guide` from within a project folder from my CLI and it seems like it only shows workspace guides. How can I list the project guides? This behavior seems to be endemic in flume and totally not expected. Whenver I'm inside a regustered fkyne project folder from the CLI and I run any flume command, flume should recognize that I'm inside of that project and apply those project overlays. Didn't we just fix this for flume tasks? This should apply to ALL flume commands. Also, the fix for tasks should apply to everything in flume. I should be able to specify the --project to scope the command to that project specifically from anywhere. If --all-projects makes sense for a command, then it should also be supported"
- 2026-12-08 (fl-r868, via aide, on the wording of this item): "yes, I approve that"

## i-733d Few top-level commands

From fl-qnvy.

- The human, 2026-12-21 (to the aide): "we need to avoid too many top-level commands in the CLI; this is related to an agent, so it should go into agents."
- Earlier, on fl-fbg6: "i'm not sure, but i don't like a huge amount of top-level commands"
- Rejected: `flume role list`, a new top-level command, which the aide had proposed.
