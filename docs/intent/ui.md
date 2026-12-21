# Intent: the web UI

The web UI is how the human reads the workspace in a browser, on this computer or from another device of theirs.

## i-68ce The human can read the workspace's documents from another device

The human can read the documents of the flume root and of every project in the workspace from their phone or
another device of theirs, rendered as they are meant to look: tables, lists, quotes, code and front matter. Their
other text files, code and images can be read there too. One
address per workspace. Reading only: nothing on these pages changes anything.

Why: the human works remotely, using Claude Code on the phone through Remote Control, and needs to open and
review the tasks and files in the flume root and the design documents of each project. Badly rendered Markdown
(tables as raw pipes) makes a document unreadable on a phone, so rendering is the primary thing.

## i-0c6d An agent can hand the human a link to any file

An agent can find the address at which the human opens any file or folder of the workspace, and give it to the
human, who opens that file directly. The address the human uses is set in the workspace's settings on this computer. The pages behave as web
pages do: back and forward go through the files and folders opened, and text can be selected, copied and pasted.

Why: the human, working from the phone, reviews what an agent points them to; a link that opens the file itself,
in a page that works like any other, saves finding it by hand on a small screen.

## i-5cc2 Flume is reached from elsewhere only by the human's choice

Flume answers only on this computer unless the workspace's settings name the other ways it may be reached, such as
the human's private Tailscale network. What is reached that way is read-only until there is a login. Flume never
opens itself to a network by itself.

Why: the daemon has no login and trusts whatever reaches it on this computer. Opening it further is the human's
decision, made per workspace and per machine, and must not let a device change the work.
