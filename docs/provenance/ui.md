# Provenance: the web UI

Where each intent item in [ui](../intent/ui.md) came from. For reference only; the human's words verbatim.

## i-68ce The human can read the workspace's documents from another device

Ticket fl-yatv.

The human, 2026-12-21 (to the advisor, verbatim), on the why: "the human works remotely using mobile claude code
over remote control and needs to be able to open and review tasks and files in the flume repo as well as various
design documents from each code repo."

The human, 2026-12-21 (to the aide, verbatim): "One thing I'd like to prioritize is some form of flume UI that I
can reach from my phone over tailscale to review documents in the flume repo itself, and also documents in a
project hosted by the flume workspace; ideally both would be possible." And: "one address per workspace is fine,
the issue with bridle is that i work across many repos that can't be combined." And: "it needs to render markdown
properly, is the primary thing, and look at bridle's solution for how that has been implemented."

The human, 2026-12-21 (to the advisor, verbatim): "it should show common text file types and code as well,
unstyled for now: yaml, json, csv, python, typescript, txt, things like that. Ideally also allow viewing images by
opening them separately, doesn't have to be embedded, could just open separately."

Rejected: a separate project (the human chose flume, served by the daemon); one site for every workspace as in
bridle's gateway ("bridle is a multiple-machine solution and flume is not that yet and may never will be");
comments and review on the pages ("difficult to use effectively from a mobile device"); pages the daemon renders
as plain HTML with no build step, proposed by the aide and the advisor to keep flume free of a build (the human,
2026-12-21: "nah, there's no reason for that. just add a build step" and "flume ui is going to be a full-featured
solution eventually, no reason to short-change it now").

## i-0c6d An agent can hand the human a link to any file

Ticket fl-yatv.

The human, 2026-12-21 (to the advisor, verbatim): "Agents should be able to determine the URL (configured in the
repo) that the human can open. This URL should deep link directly to a file for the human to open and review.
Files should support normal system selection for copying and pasting.

The UI should use the browser history and forward and backward buttons should work properly and open previous
files or folders."

Rejected: a list of allowed host names (`ui_allowed_hosts`, the advisor's first draft), for one address that both
lets the phone in and builds the links; the address in the flume root's `flume.yaml`, in git (it differs from
computer to computer; i-48be).

## i-5cc2 Flume is reached from elsewhere only by the human's choice

Ticket fl-yatv.

The human, 2026-12-21 (verbatim): "Read-only for now is completely fine, but, yes, we'll need to add login
sometime soon just to keep things relatively secure."

Rejected: the daemon listening on the network address itself (Tailscale serve in front keeps it on localhost);
reaching flume from a host name with no setting.
