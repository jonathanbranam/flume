// A made-up tmux for the tests of starting and ending agents: every pane shares one screen.
import { chmodSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/**
 * It works with files in the folder `st`. A test writes `panes` and `screen`, and when they are needed:
 * - `line`: what is in claude's input line, shown on the screen's last line with a prompt sign
 * - `refuse`: there when no launch can be typed
 * - `on-look`: a shell script, run once when the screen is looked at next
 * It writes `keys` (all that was pressed), `sent` (the lines sent with Enter), `windows` and `opts`.
 * The stand-in for claude notes in `keys` too that it was told to end: see `fakeLauncher`.
 */
const script = (st: string) => `#!/bin/sh
cd "${st}" || exit 1
show() {
  if [ -s line ]; then
    awk -v text="$(cat line)" '{ l[NR] = $0; if (index($0, "\u276f")) at = NR }
      END { for (i = 1; i <= NR; i++) print i == at ? "\u276f " text : l[i] }' screen
  else cat screen 2>/dev/null; fi
}
case "$1" in
  list-panes) cat panes ;;
  capture-pane)
    echo "$*" >> captures
    if [ -e on-look ]; then mv on-look looked; sh looked; fi
    # Without -e, tmux leaves the styling out.
    esc=$(printf '\\033')
    case " $* " in
      *" -e "*) show ;;
      *) show | sed "s/$esc\\[[0-9;]*m//g" ;;
    esac ;;
  send-keys)
    case "$*" in *"flume agent --name"*) [ -e refuse ] && exit 1 ;; esac
    echo "$*" >> keys
    case "$4" in
      -l) printf '%s' "$5" >> line ;;
      Enter) cat line >> sent 2>/dev/null; echo >> sent; rm -f line ;;
    esac ;;
  new-window) echo new-window >> keys; echo "$*" >> windows; echo %9 ;;
  set-option) echo "$*" >> opts ;;
  show-options)
    while [ $# -gt 1 ] && [ "$1" != -t ]; do shift; done
    while read -r id _ label; do [ "$id" != "$2" ] || echo "$label"; done < panes ;;
esac
exit 0
`;

/** Put the made-up tmux in the folder `bin`. */
export function installTmux(bin: string, st: string): void {
  writeFileSync(join(bin, "tmux"), script(st));
  chmodSync(join(bin, "tmux"), 0o755);
}

const lines = (file: string): string[] =>
  existsSync(file) ? readFileSync(file, "utf8").split("\n").slice(0, -1) : [];

/** All that was pressed, the windows opened, and each time a claude was told to end, in order. */
export const keysIn = (st: string) => lines(join(st, "keys"));
/** The same without single keys such as Enter. */
export const typedIn = (st: string) =>
  keysIn(st).filter((k) => k.includes(" -l ") || k.startsWith("SIGTERM ") || k === "new-window");
/** Where the stand-in for claude of agent `name` notes that it was told to end. */
export const noteIn = (st: string, name: string) => ({ file: join(st, "keys"), name });
/** How often a pane was looked at. */
export const looksIn = (st: string) => lines(join(st, "captures")).length;
/** What arrived as a shell's command. */
export const sentIn = (st: string) => lines(join(st, "sent"));
/** What is in the input line. */
export const lineIn = (st: string) =>
  existsSync(join(st, "line")) ? readFileSync(join(st, "line"), "utf8") : "";
/** Set one of the files above, or with undefined take it away. */
export const setIn = (st: string, file: string, text: string | undefined) =>
  text === undefined
    ? rmSync(join(st, file), { force: true })
    : writeFileSync(join(st, file), text);
