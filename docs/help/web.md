# The web UI

The web UI shows the documents of the flume root and of every project in the workspace: Markdown
rendered, other text and code as it is, images on their own. The one thing you can change there is to answer
what waits on you. `flume serve` serves it.

On the pages of a task, a line that stays at the top links to the task's parts.
On any file, `< Prev` and `Next >` lead to the files before and after it in its folder; images are
passed over.

An open file or folder follows the disk: a change shows within a few seconds, and what you are reading
stays where it is on the screen. While text is selected the page waits. When the file is gone, its last
text stays under a line that says so. The files changed most recently do not follow.

"Waiting" at the top of every page leads to what waits on you: each request of an agent to you, in any
project, with the text it is about and a link to the whole document. The number beside it says how many
there are. An answered request goes away by itself, wherever you answered.

## Answer a request

Answer under the text of the request, or tell an agent: both leave the same record on the task. When an
agent asks for approval there are three buttons:

- **Approve**: the agent goes on.
- **Approve with these comments**: it takes your comments into account and goes on, without asking again.
- **Submit comments**: this is no approval. The agent deals with them and asks again.

For a question or a favour there is one button, "Send answer". An answer counts only for the text you
were shown: when that changed meanwhile, the page shows the new one and asks you to go on with it. What
you typed stays in the browser's tab, also after a reload or a new login, until you send or discard it.

The line after your answer says whether flume can tell the agent. "Agents that do not know yet", at the
top of the page, lists those that have not read your answer: one that is not running gets it when it is
started, and for one that flume cannot wake there is a line to copy into its chat.

On the computer flume runs on, open the address `flume serve` prints, with `/docs` added.

## Build it

The UI is built in the flume folder, after you install or update flume (`flume help install`):

```sh
npm ci --omit=dev
npm run build
```

When it is missing or older than its source, the pages and `flume doctor` say so. The rest of flume
works without it.

## Links to a file

`flume ui link <path>` prints the address of a file or folder of the workspace, so that an agent can
hand it to you; with no path, the home page. It uses `ui_url` (below), else the running daemon's
address on this computer. The UI does not show what git ignores, `.git`, or binary files other than
images. Files and folders whose name starts with a dot are not listed, and open by their address.
`--json` prints `{"url": "..."}`.

## From your phone, over Tailscale

This is off until you set it up, on each computer. The daemon still listens on 127.0.0.1 only;
`tailscale serve` stands in front of it.

1. Add two settings to `.flume/config.yaml` in the workspace folder. They are this computer's, not in
   git:

   ```yaml
   daemon_port: 4517                          # a free port; each workspace its own
   ui_url: https://your-machine.tailnet.ts.net   # this computer's Tailscale name
   ```

   When `ui_url` names no port, flume adds `daemon_port` (unless it is 80 or 443). A port written in
   `ui_url` is used as written.
2. Restart `flume serve`. It prints the address to open on the phone; `flume doctor` does too.
3. Type this once, yourself, with the same port in both places:

   ```sh
   tailscale serve --bg --https=4517 http://127.0.0.1:4517
   ```

Flume never runs Tailscale. To stop, turn it off with `tailscale serve --https=4517 off` and remove
`ui_url`.

**What is reached this way is read-only, but for your answers to requests, which need a login (below).**
With no login set, nothing sent from that address changes anything, but anyone who can reach this
computer on your tailnet can read every document the UI shows.

## Set a login for your other devices

One username and password, asked for once on each device. This computer itself needs none. In the
workspace folder:

```sh
flume ui hash-password <username> >> .flume/.env
```

Then let no other user of this computer read the file:

```sh
chmod 600 .flume/.env
```

The first command asks for the password twice and adds two lines, `FLUME_UI_USERNAME` and
`FLUME_UI_PASSWORD_HASH`.
The file holds the password's hash, not the password, and is never in git. The login takes effect at
once. Each workspace has its own; you can use the same one in several.

To change it, run the first command again, and only then remove the two older lines. The later lines
count, so the new login holds at once. Do not remove the old lines first: with no login set, every
device that can reach this computer could read the documents until the new lines are there.

When something is wrong with the file, no other device is let in; `flume doctor` and `flume serve`
say what it is. To go back to no login, remove the lines.

A device stays logged in until 30 days pass without use. To log out:

- **One device**: press "Log out" at the top of its pages.
- **All devices**, for example when you lost one: change the password, as above. Making a new hash of
  the same password does it too.

**A raw forward is served with no login.** `tailscale serve --tcp` or an SSH tunnel to the daemon's
port looks to flume like this computer itself, and then it takes writes too. Use `--https`, as above.
