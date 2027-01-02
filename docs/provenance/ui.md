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

Changed by task ze2a.

- The human, 2027-01-01 (to ui-advisor): "What I'd prefer to do is to have this in the UI itself and have it managed by agents through the UI."
- The human, 2027-01-01 (to ui-advisor), asked to approve the proposal, and told that it changes this item and that answering would be the only exception: "yes".
- The human, 2027-01-01 (to ui-advisor), shown the sentences that change, with a link to the full text, and asked to approve the item: "Yes approved intents".
- Replaces a decision of 2026-12-21 (in docs/provenance/ui.md): reading only, with "comments and review on the pages" rejected as "difficult to use effectively from a mobile device". What is added now is one answer to a whole request, with one box for comments; comments on places in a document stay out.
- Rejected: other changes to a task in the UI (commenting, assigning, closing, editing). Nobody has asked for them.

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

Task htdj, which changed it:

- The human, 2026-12-21 (to the aide): "Read-only for now is completely fine, but, yes, we'll need to add login sometime soon just to keep things relatively secure."
- The human, 2027-01-01 (to ui-advisor): "It does seem like we should go ahead with the login work as a priority in this epic".
- The human, 2027-01-01 (to ui-advisor), asked to approve the proposal, "including that your other devices must log in even to read": "Yes, I approve this proposal as written."
- Rejected: refusing other devices when no login is set (considered by ui-advisor). It would take away the reading that works today; the proposal says that it stays.

## i-af3e One login, set by the human on this computer, opens flume to their other devices

Task htdj.

- The human, 2027-01-01 (to ui-advisor): "what I want is one username and password just set in a .env file. I will most likely use the same one across multiple workspaces, but that's my choice. The solution would be, I believe, the same as what Bridle does, probably the same as what the meta-notes-ui does. There would be two environment variables that would be expected to be set: the username; the hash of the password. If we need a secret to hash that, the secret would also go in the same .env file."
- The human, 2027-01-01 (to ui-advisor): "Yeah, I definitely want to be kept logged in between restarts. Yes, I approve this proposal as written."
- From the approved proposal, written by ui-advisor: changing the password logs out every device; a login partly set or unreadable lets no other device in; no login on this computer itself.
- Ui-advisor's wording, to approve with the item: "while it is used", so that a device left unused may be logged out after some time. Bridle and meta-notes-ui do so after 30 days (aide-flume, on this task).
- Rejected: a password without a username (ui-advisor's first suggestion; the human wants both). Trusting the Tailscale account (offered by ui-advisor; the human chose a username and password).

## i-6644 An open page shows what is on disk now, and does not disturb the reader

Task bnkg.

- The human, 2026-12-31: "automatic refresh when files change on disk; I think bridle does this currently; it needs to be efficient b/c many UIs will run on the same under-powered machine."
- The human, 2026-12-31 (to general-advisor), asked how soon a change must show and what refreshes: "A few seconds is fine; 30 seconds is too slow" and "this is for what is on screen. So, yes, the open file or folder."
- The human, 2026-12-31 (to general-advisor): "'git ls-files' should not be part of this solution." Made less strict by the approved proposal: it runs only after a change, and only for the open file or folder.
- The human, 2027-01-01 (to ui-advisor), asked to approve the proposal, with that and the 5 seconds named: "Yes approve bnkg."
- The human, 2027-01-01 (to ui-advisor), shown the full text of the item and asked to approve it: "yes".
- From the approved proposal, written by ui-advisor: the reader's place and selection are kept, and the text of a file that is gone stays.
- Rejected: looking at whole repositories to notice a change, which made the human's meta-notes-ui slow.
- Rejected: 30 seconds, the pace of the number of waiting requests (umn9), as too slow for the open file.

## i-7145 What waits on the human is in one place, and gone once it is answered

Task umn9.

- The human, 2027-01-01 (to ui-advisor): "What I'd prefer to do is to have this in the UI itself and have it managed by agents through the UI. This can't get stale. One of the problems we've had before on bridle is sending me messages in my inbox that just build up and don't get cleaned up after I've approved things. Everything needs to be tracked through flume and tracked in such a way that if I approve it with an agent, if I approve it through the UI, both get updated, and there's nothing left. There's no message in an inbox sitting there."
- The human, 2027-01-01 (to ui-advisor), when approving 64pz: "the main thing is to show the relevant text/section as much as possible and link to the full text in the UI for me."
- The human, 2027-01-01 (to ui-advisor), asked to approve the proposal: "approve".
- The human, 2027-01-01 (to ui-advisor), shown the full text of the item and asked to approve it: "yes approved".
- Rejected: an inbox of messages, which goes stale, as in bridle.
