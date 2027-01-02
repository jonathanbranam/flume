# Installing flume

Flume runs its TypeScript sources directly; only the web UI is built. An install is a git checkout,
one `npm ci` and one build. You need Node 22.18 or later, and git.

At work, run the clone and `npm ci` outside the Claude Code sandbox: public package registries are
blocked there, and `npm ci` fetches through the Artifactory npm mirror.

## 1. Clone the public repo

```sh
git clone https://github.com/jonathanbranam/flume.git
cd flume
```

Stay on `main`: it is the released flume, and updates come to it.

## 2. Install the runtime dependencies and build the web UI

```sh
npm ci --omit=dev
npm run build
```

This installs the packages flume runs on and those its web UI is built from. `package.json` lists them
under `dependencies`; `package-lock.json` has every package that is fetched, with its version (those
marked `dev` are not installed). The build writes `ui/dist/`. Run both again after every clone or
update.

## 3. Put flume on your PATH

Link the program into a folder that is already on your PATH (here `~/bin`, which must exist). The
link points into the checkout, so updates need no relinking:

```sh
ln -s "$(pwd)/bin/flume.js" ~/bin/flume
```

An alias also works: `alias flume='node /path/to/flume/bin/flume.js'`.

## 4. Check it

```sh
flume --version
```

prints `<version> (<commit>)`. Put that line in any bug report (`flume help bug` prints a template to
paste into an email).

Flume keeps a cache in `~/.cache/flume` that makes it start faster; you can delete it at any time.

## Updating

Updates arrive only by `git pull` from the public repo. From the
checkout (first: `flume serve` now pushes the tasks repo; in a one-repo workspace add
`push_tasks_repo: false` to `.flume/config.yaml` before you pull, see `flume help workspace`):

```sh
git pull
npm ci --omit=dev
npm run build
```

Then restart the daemon so it runs the new code: `flume serve stop`, then `flume serve` (the human runs
`serve`). Flume's own text ships inside flume, so an update needs no refresh in your workspace. When
the form of flume's files changed, `flume serve` migrates them as it starts: first stop every `flume
serve` on the tasks repo and commit open changes (`flume help workspace`, "After an update").

## Next

`flume help setup` adopts flume for a project; `flume help usage` says what to run and when.
