// `flume ui` (fl-zudr): the web UI's addresses. Spec: design/specs/cli.md. Which files have one, and
// the address itself, are part 1's (core/showable.ts, daemon/record.ts).
import { existsSync, realpathSync, statSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { StringDecoder } from "node:string_decoder";
import { parseEnv } from "node:util";
import { Command } from "@commander-js/extra-typings";
import { listRepos, type Repo, repoPaths, shownFile, shownFolder } from "../core/showable.ts";
import {
  daemonPort,
  findWorkspace,
  hashPassword,
  type LoginState,
  liveDaemon,
  loginState,
  NO_WORKSPACE,
  PASSWORD_HASH,
  USERNAME,
  uiAddress,
  uiUrlSetting,
  wrongLogin,
} from "../daemon/index.ts";
import { act } from "./program.ts";
import { taskRootOf } from "./root.ts";
import { readStdin } from "./stdin.ts";

/**
 * What flume serve and flume doctor say of the address set for the UI: the one to open (null when
 * ui_url is unset or cannot be read), what is wrong with the settings, and how the login stands
 * (null without an address; its message is null when it is right, and never holds a value).
 */
export function uiNotes(ws: string | undefined): {
  address: string | null;
  problems: string[];
  login: { state: LoginState["state"]; message: string | null } | null;
} {
  const setting = uiUrlSetting(ws);
  if (setting.problem) return { address: null, problems: [setting.problem], login: null };
  if (!setting.url) return { address: null, problems: [], login: null };
  const { port, problem } = daemonPort(ws);
  const unset =
    "ui_url is set and daemon_port is not: set daemon_port in .flume/config.yaml, so the daemon always listens on the same port";
  return {
    address: `${uiAddress(ws)}/docs`,
    problems: port === undefined ? [problem ?? unset] : [],
    login: loginNote(loginState(ws)),
  };
}

function loginNote(login: LoginState) {
  const message =
    login.state === "none"
      ? "no login is set: anyone who can reach the web UI's address can read every document it shows (flume help web says how to set one)"
      : login.state === "wrong"
        ? wrongLogin(login.message)
        : null;
  return { state: login.state, message };
}

interface Place {
  repo: Repo;
  /** Inside the repo, with / separators; "" is its top. */
  path: string;
}

/**
 * The repos `target` lies in, the nearest first: under the path as given, then under the one its
 * symbolic links lead to. One repo can be inside another, so the caller takes the one that shows it.
 */
function places(repos: Repo[], target: string): Place[] {
  const found: Place[] = [];
  for (const at of [target, realpathSync(target)]) {
    for (let dir = at; ; dir = dirname(dir)) {
      const real = realpathSync(dir);
      const repo = repos.find((r) => r.dir === real);
      if (repo) found.push({ repo, path: relative(dir, at).split(sep).join("/") });
      if (dirname(dir) === dir) break;
    }
  }
  return found;
}

/** The address below /docs of the file or folder `target`, or why the UI does not show it. */
function docsPath(
  repos: Repo[],
  ws: string,
  target: string,
): { path: string } | { problem: string } {
  if (!existsSync(target)) return { problem: `no such file or folder: ${target}` };
  const folder = statSync(target).isDirectory();
  const found = places(repos, target);
  for (const { repo, path } of found) {
    const paths = repoPaths(repo.dir);
    const shown = folder
      ? path === "" || shownFolder(repo.dir, path, paths)
      : shownFile(repo.dir, paths, path);
    if (!shown) continue;
    const names = path === "" ? [repo.name] : [repo.name, ...path.split("/")];
    return { path: `/${names.map(encodeURIComponent).join("/")}${folder ? "/" : ""}` };
  }
  const nearest = found[0];
  if (!nearest) {
    const inside = realpathSync(target).startsWith(`${realpathSync(ws)}${sep}`);
    return {
      problem:
        inside || realpathSync(target) === realpathSync(ws)
          ? `the web UI does not show ${target}: it is not in the flume root or a project of flume.yaml`
          : `outside the workspace: ${target}`,
    };
  }
  const { repo, path } = nearest;
  const why = path.split("/").includes(".git")
    ? "nothing under .git is shown"
    : folder
      ? "the folder holds no file it shows"
      : !repoPaths(repo.dir).has(path)
        ? "git does not list it: it is ignored, or it is in another repository"
        : "it is not Markdown, a text file or an image, or it links to a file that is not shown";
  return { problem: `the web UI does not show ${target}: ${why}` };
}

/** `flume ui link [path]`: print the address of a file or folder; reads only. */
export async function link(cwd: string, path: string | undefined, json: boolean): Promise<number> {
  const fail = (message: string) => {
    process.stderr.write(`flume: ${message}\n`);
    return 1;
  };
  const ws = findWorkspace(cwd);
  if (!ws) return fail(NO_WORKSPACE);
  const { problem } = uiUrlSetting(ws);
  if (problem) return fail(problem);

  let below = "";
  if (path !== undefined) {
    const root = taskRootOf(ws);
    if (!root) return fail("no task root: run flume init --root PATH");
    let found: ReturnType<typeof docsPath>;
    try {
      found = docsPath(listRepos(root, ws), ws, resolve(cwd, path));
    } catch (e) {
      return fail((e as Error).message);
    }
    if ("problem" in found) return fail(found.problem);
    below = found.path;
  }

  const address = uiAddress(ws) ?? (await liveDaemon(cwd))?.url;
  if (!address)
    return fail(
      "no address is configured for the web UI and no daemon is running: set ui_url in .flume/config.yaml, or ask the human to run flume serve",
    );
  const url = `${address}/docs${below}`;
  process.stdout.write(json ? `${JSON.stringify({ url })}\n` : `${url}\n`);
  return 0;
}

/** What typeHidden needs of a terminal: process.stdin, or a pretended one. */
export type TerminalInput = NodeJS.ReadableStream & { setRawMode(on: boolean): unknown };

/**
 * Ask for one line after each of `prompts`, showing nothing of what is typed. Undefined when the
 * human presses Ctrl-C, or the input ends first.
 */
export function typeHidden(
  prompts: string[],
  input: TerminalInput,
  output: NodeJS.WritableStream,
): Promise<string[] | undefined> {
  return new Promise((done) => {
    const decoder = new StringDecoder("utf8");
    const lines: string[] = [];
    let typed: string[] = [];
    const finish = (result: string[] | undefined) => {
      input.off("data", read);
      input.off("end", stop);
      input.setRawMode(false);
      input.pause();
      done(result);
    };
    const stop = () => {
      output.write("\n");
      finish(undefined);
    };
    const read = (data: Buffer | string) => {
      const text = typeof data === "string" ? data : decoder.write(data);
      if (text.startsWith("\x1b")) return; // an arrow or another key that is no letter
      for (const c of text) {
        if (c === "\x03") return stop();
        if (c === "\r" || c === "\n") {
          output.write("\n");
          lines.push(typed.join(""));
          typed = [];
          if (lines.length === prompts.length) return finish(lines);
          output.write(prompts[lines.length] as string);
        } else if (c === "\x7f" || c === "\b") typed.pop();
        else if (c >= " ") typed.push(c);
      }
    };
    input.setRawMode(true);
    input.on("data", read);
    input.on("end", stop);
    output.write(prompts[0] as string);
    input.resume();
  });
}

/** `flume ui hash-password <username>`: print the two lines of the login; writes no file. */
export async function hashPasswordLines(
  username: string,
  input: TerminalInput & { isTTY?: boolean } = process.stdin,
): Promise<number> {
  const fail = (message: string) => {
    process.stderr.write(`flume: ${message}\n`);
    return 1;
  };
  const line = `${USERNAME}=${username}`;
  if (!/^[\x20-\x7e]+$/.test(username) || parseEnv(`${line}\n`)[USERNAME] !== username)
    return fail(
      "that username cannot be used: take plain letters, digits and signs such as . _ - @, with no quotes, no # and no space at its ends",
    );
  let password: string;
  if (input.isTTY) {
    const typed = await typeHidden(["Password: ", "The same again: "], input, process.stderr);
    if (!typed) return fail("stopped: no password was taken");
    if (typed[0] !== typed[1]) return fail("the two passwords are not the same");
    password = typed[0] as string;
  } else password = readStdin().replace(/\r?\n$/, "");
  if (password === "") return fail("the password is empty");
  if (/[\r\n]/.test(password)) return fail("the password has more than one line");
  process.stdout.write(`${line}\n${PASSWORD_HASH}=${await hashPassword(password)}\n`);
  process.stderr.write("flume: these two lines go in .flume/.env, in the workspace folder\n");
  return 0;
}

export function uiCommand(): Command {
  const linkCmd = new Command("link")
    .description(
      "print the web UI's address of a file or folder, to give to the human; with no path, of its home page. Not project-scoped",
    )
    .argument("[path]", "a file or folder of the workspace, from here or absolute")
    .option("--json", 'print JSON: {"url": "..."}')
    .addHelpText(
      "after",
      "\nThe address starts with ui_url of .flume/config.yaml (with daemon_port when it names no port), else with the running daemon's on this computer. flume help web says how the UI is reached.",
    )
    .action(function (path, o) {
      return act(this, () => link(process.cwd(), path, o.json === true));
    });
  const hashCmd = new Command("hash-password")
    .description(
      "make the two lines that set the web UI's login for the human's other devices, from a password the human types. Not project-scoped",
    )
    .argument("<username>", "the username to log in with")
    .addHelpText(
      "after",
      `
It asks for the password twice without showing it, or reads it from standard input when that is not
a terminal. The lines go in the file .flume/.env of the workspace folder; to add them there, from
the workspace folder: flume ui hash-password <username> >> .flume/.env
It writes no file itself. flume help web says what the login does.`,
    )
    .action(function (username) {
      return act(this, () => hashPasswordLines(username));
    });
  return new Command("ui")
    .description("the web UI's commands")
    .addCommand(linkCmd)
    .addCommand(hashCmd);
}
