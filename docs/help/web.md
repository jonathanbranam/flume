# The web UI

The web UI shows the documents of the flume root and of every project in the workspace: Markdown
rendered, other text and code as it is, images on their own. It only reads. `flume serve` serves it.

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
images. `--json` prints `{"url": "..."}`.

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

**What is reached this way is read-only and has no login yet.** Anyone who can reach this computer on
your tailnet can read every document the UI shows. From that address the daemon answers only the
pages and the documents; nothing sent from it changes anything.
