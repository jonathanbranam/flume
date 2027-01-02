# Intent: the web UI

The web UI is how the human reads the workspace in a browser, on this computer or from another device of theirs.

## i-68ce The human can read the workspace's documents from another device

The human can read the documents of the flume root and of every project in the workspace from their phone or
another device of theirs, rendered as they are meant to look: tables, lists, quotes, code and front matter. Their
other text files, code and images can be read there too. One
address per workspace. The pages are for reading: the only thing the human can change on them is to answer a request that
waits on them.

Why: the human works remotely, using Claude Code on the phone through Remote Control, and needs to open and
review the tasks and files in the flume root and the design documents of each project. Badly rendered Markdown
(tables as raw pipes) makes a document unreadable on a phone, so rendering is the primary thing. What they review there they
also want to answer there, without going back to a chat.

## i-0c6d An agent can hand the human a link to any file

An agent can find the address at which the human opens any file or folder of the workspace, and give it to the
human, who opens that file directly. The address the human uses is set in the workspace's settings on this computer. The pages behave as web
pages do: back and forward go through the files and folders opened, and text can be selected, copied and pasted.

Why: the human, working from the phone, reviews what an agent points them to; a link that opens the file itself,
in a page that works like any other, saves finding it by hand on a small screen.

## i-5cc2 Flume is reached from elsewhere only by the human's choice

Flume answers only on this computer unless the workspace's settings name the other ways it may be reached, such as
the human's private Tailscale network. Once a login is set, a device that reaches flume that way is shown nothing and can
change nothing until the human has logged in on it. Without a login, what is reached that way is read-only. Flume never
opens itself to a network by itself.

Why: the daemon trusts whatever reaches it on this computer. Opening it further is the human's decision, made per
workspace and per machine, and must not let a device that the human has not logged in on change the work.

## i-af3e One login, set by the human on this computer, opens flume to their other devices

A workspace has one username and one password. The human sets them in a `.env` file among the workspace's settings on this
computer; flume keeps only a hash of the password. Workspaces may use the same ones, by the human's choice. A device the
human has logged in on stays logged in while it is used, also when flume restarts, until they log out there or change
the login, which logs out every device. A login that is only partly set, or that flume cannot read, lets no other device
in. On this computer itself the CLI, the agents and the browser need no login.

Why: flume has one user, who reads and answers from the phone; typing a password often there is a burden. A lost device
must be easy to shut out, and a mistake in the settings must not open flume to others.

## i-6644 An open page shows what is on disk now, and does not disturb the reader

An open file or folder shows what is on disk: when that changes, the page follows by itself within a few seconds, whoever
made the change and whether or not flume had a part in it. Following never takes the reader's place away: what they are
reading stays where it is on the screen, text they have selected stays selected, and the text of a file that is gone stays,
with a word that it is gone. Only what is on screen is looked at, and only while it is seen.

Why: agents change files while the human reads them, and a decision about an old text is worth nothing. The human reads on
a phone, where finding the place again is work.

## i-7145 What waits on the human is in one place, and gone once it is answered

The web UI has one page with everything in the workspace that waits on the human. Each request stands there with the text it
is about, so that the human can judge it without looking for anything, and with a way to the full document. The page always
shows how the tasks stand now: a request is there while its task waits on the human, and gone once the answer is recorded, in
whichever way it was given. Flume keeps no messages to the human that have to be read, marked or cleared.

Why: many agents ask the human at once, each in its own chat. In another tool of theirs the
requests came as messages in an inbox, which built up because they stayed there after the human had approved the work.
