# Intent: the web UI

The web UI is how the human reads the workspace in a browser, on this computer or from another device of theirs.

## i-5cc2 Flume is reached from elsewhere only by the human's choice

Flume answers only on this computer unless the workspace's settings name the other ways it may be reached, such as
the human's private Tailscale network. What is reached that way is read-only until there is a login. Flume never
opens itself to a network by itself.

Why: the daemon has no login and trusts whatever reaches it on this computer. Opening it further is the human's
decision, made per workspace and per machine, and must not let a device change the work.
