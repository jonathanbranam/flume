// A made-up tmux for the tests of typing into panes: every pane shares one screen and one input line.
import { chmodSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/**
 * It works with files in the folder `st`. A test writes `panes` and `screen`, and for claude's input
 * line, when it is not empty or behaves in another way:
 * - `line`: what is in it, shown on the screen's last line with a prompt sign
 * - `pasted`: the whole screen to show while there is something in it
 * - `mode`: "normal" (typed keys are lost) or "visual" (Enter does nothing); none is INSERT mode
 * - `after-escape`: the screen once Escape has ended VISUAL mode; without it Escape does nothing
 * - `paste`: "lost" or "mixed" (it lands behind the human's "hal")
 * - `enter`: there when Enter does not send
 * - `stubborn`: there when the first Ctrl-C takes nothing out
 * - `refuse`: there when no launch can be typed
 * It writes `keys` (all that was pressed or pasted), `sent` (the messages), `windows` and `opts`.
 */
const script = (st: string) => `#!/bin/sh
cd "${st}" || exit 1
mode=$(cat mode 2>/dev/null)
show() {
  if [ -s line ] && [ -f pasted ]; then cat pasted
  elif [ -s line ]; then
    awk -v text="$(cat line)" '{ l[NR] = $0; if (index($0, "\u276f")) at = NR }
      END { for (i = 1; i <= NR; i++) print i == at ? "\u276f " text : l[i] }' screen
  else cat screen 2>/dev/null; fi
}
case "$1" in
  list-panes) cat panes ;;
  capture-pane)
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
      -l) [ "$mode" = normal ] || printf '%s' "$5" >> line ;;
      Enter)
        if [ "$mode" != visual ] && [ ! -f enter ]; then
          cat line >> sent 2>/dev/null; echo >> sent; rm -f line
        fi ;;
      Escape) [ -f after-escape ] && mv after-escape screen && echo normal > mode ;;
      C-c) if [ -f stubborn ]; then rm stubborn; else rm -f line; fi ;;
    esac ;;
  set-buffer) printf '%s' "$5" > "buffer-$3" ;;
  paste-buffer)
    [ "$2 $3 $4 $6" = "-p -d -b -t" ] || exit 1
    text=$(cat "buffer-$5") || exit 1
    rm "buffer-$5"
    echo "paste $7 $text" >> keys
    case "$(cat paste 2>/dev/null)" in
      lost) ;;
      mixed) printf 'hal%s' "$text" > line ;;
      *) printf '%s' "$text" >> line ;;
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

/** All that was pressed or pasted, in order, and the windows opened. */
export const keysIn = (st: string) => lines(join(st, "keys"));
/** The same without single keys such as Enter. A paste is "paste PANE TEXT". */
export const typedIn = (st: string) =>
  keysIn(st).filter((k) => k.includes(" -l ") || k.startsWith("paste ") || k === "new-window");
/** What arrived as a message, or as a shell's command. */
export const sentIn = (st: string) => lines(join(st, "sent"));
/** What is in the input line. */
export const lineIn = (st: string) =>
  existsSync(join(st, "line")) ? readFileSync(join(st, "line"), "utf8") : "";
/** Set one of the files above, or with undefined take it away. */
export const setIn = (st: string, file: string, text: string | undefined) =>
  text === undefined
    ? rmSync(join(st, file), { force: true })
    : writeFileSync(join(st, file), text);
