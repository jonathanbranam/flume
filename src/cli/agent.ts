import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { Command, type CommandUnknownOpts } from "@commander-js/extra-typings";
import { stringify } from "yaml";
import {
  agentsDir,
  clearLauncher,
  type Entry,
  isRunning,
  type Liveness,
  liveness,
  livenessOf,
  otherAgentIn,
  readEntry,
  setLauncher,
  tokensText,
  withContext,
  withoutSession,
  writeEntry,
} from "../core/agents.ts";
import { documentText, type PrimeDocuments, primeDocuments } from "../core/documents.ts";
import { ownGuideNames, RESERVED_GUIDE } from "../core/guides.ts";
import { AGENT_NAME_RE } from "../core/handover.ts";
import { unreadOf } from "../core/notifications.ts";
import { xmlBlock, xmlOpen, xmlText } from "../core/prime.ts";
import { listRoles, ownRoleNames, type RoleRow } from "../core/roles.ts";
import { atPaneTerminal, paneName, shq, tmux } from "../core/tmux.ts";
import { daemonMismatch } from "../daemon/client.ts";
import {
  daemonUrl,
  findWorkspace,
  NO_WORKSPACE,
  notificationOverdueMinutes,
  notifyThroughInbox,
  outsideWorkspace,
  request,
} from "../daemon/index.ts";
import { isOwn, remoteControlOn, workspaceOf } from "../daemon/record.ts";
import { removeCommands } from "./agent-remove.ts";
import { stageCommand } from "./agent-stage.ts";
import { FLEXIBLE_HELP } from "./flexible.ts";
import { handoverCommand } from "./handover.ts";
import { localTime, notificationsCommand, READ, WAIT } from "./notifications.ts";
import { act, outcome, ScopeError, Usage } from "./program.ts";
import { currentProject, defaultHelp, notBoth, registeredProjects } from "./project-scope.ts";
import { findRoot, taskRootOf } from "./root.ts";
import { sessionCommands } from "./session.ts";
import { type Doc, showLayers } from "./show-layers.ts";
import { NO_HEADER, printTable } from "./table.ts";

const NOTE = `Launch Claude Code as a named agent. Agents are expected to be launched from the workspace folder:
best practice, not a requirement (launched there, Claude sees the whole workspace). The name comes only from --name, else from the tmux pane option @flume_agent. One bare argument is the prompt sent to the agent (quote it); with
none, flume sends a short default. Before "--" flume accepts only --name, --project, --role, --model,
--workspace, --flexible, --no-flexible, --force, -h/--help and the prompt; any other option is an error (exit 2). Claude's options go
after "--", which flume passes to claude in order and checks only for conflicts (a second
prompt, -n/--name, --append-system-prompt[-file], a repeated single-value option, an option
missing its value) and exits 2 on one. The prime text always goes to claude with
--append-system-prompt, and flume always passes --name <name>. With "agents: managed" (or
remote_control: true in .flume/config.yaml; remote_control: false turns it off) flume also passes
--remote-control <name>[-<project>], unless the human gives --remote-control after "--".

The agent's project is --project, else the project whose folder you are in (its repository, a
folder in it, or a git worktree of it), else the project saved for the agent, else none (the
workspace). --workspace launches it with no project, from inside a project's folder too.

The model is --model <m> (before "--") or --model <m> after "--"; it is saved on the agent and passed
to claude on every launch, including start and restart, until another is given. It does not check the
value: claude does. --model default goes back to claude's default model.

${FLEXIBLE_HELP} This is saved on the agent too.
`;

interface Parsed {
  name?: string;
  project?: string;
  role?: string;
  model?: string;
  /** The model came after "--", so it is already among the passthrough arguments. */
  modelAfterDash?: boolean;
  workspace: boolean;
  /** --flexible or --no-flexible, the last one given. */
  flexible?: boolean;
  force: boolean;
  prompt?: string;
  passthrough: string[];
}

type Kind = "one" | "many" | "opt" | "rep";

/**
 * Claude's options that take a value, from `claude --help` (option names, first is canonical).
 * one = <x> (one value, may not repeat), many = <x...> (every following non-dash argument,
 * may repeat), rep = <x> that may repeat, opt = [x] (optional value). Others are switches.
 */
const OPTIONS: [Kind, string[]][] = [
  ["many", ["--add-dir"]],
  ["one", ["--agent"]],
  ["one", ["--agents"]],
  ["many", ["--allowedTools", "--allowed-tools"]],
  ["one", ["--append-system-prompt"]],
  ["one", ["--append-system-prompt-file"]],
  ["one", ["--autocompact"]],
  ["many", ["--betas"]],
  ["opt", ["--cloud"]],
  ["opt", ["-d", "--debug"]],
  ["one", ["--debug-file"]],
  ["many", ["--disallowedTools", "--disallowed-tools"]],
  ["one", ["--effort"]],
  ["one", ["--environment"]],
  ["one", ["--fallback-model"]],
  ["many", ["--file"]],
  ["opt", ["--from-pr"]],
  ["one", ["--input-format"]],
  ["one", ["--json-schema"]],
  ["one", ["--max-budget-usd"]],
  ["many", ["--mcp-config"]],
  ["one", ["--model"]],
  ["one", ["-n", "--name"]],
  ["one", ["--output-format"]],
  ["one", ["--permission-mode"]],
  ["one", ["--permission-prompts"]],
  ["rep", ["--plugin-dir"]],
  ["rep", ["--plugin-url"]],
  ["opt", ["--prompt-suggestions"]],
  ["opt", ["--remote-control"]],
  ["one", ["--remote-control-session-name-prefix"]],
  ["opt", ["-r", "--resume"]],
  ["one", ["--session-id"]],
  ["one", ["--setting-sources"]],
  ["one", ["--settings"]],
  ["one", ["--system-prompt"]],
  ["one", ["--system-prompt-file"]],
  ["one", ["--system-prompt-snapshot"]],
  ["opt", ["--teleport"]],
  ["many", ["--tools"]],
  ["opt", ["-w", "--worktree"]],
];
const OPTION = new Map<string, [Kind, string]>();
for (const [kind, names] of OPTIONS)
  for (const n of names) OPTION.set(n, [kind, names[0] as string]);

function parse(args: string[]): Parsed | string {
  const p: Parsed = { workspace: false, force: false, passthrough: [] };
  const seen = new Set<string>();
  const bare: string[] = [];
  let afterDash = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string;
    if (!afterDash && a === "--") {
      afterDash = true;
      continue;
    }
    if (!afterDash && a === "--force") {
      p.force = true;
      continue;
    }
    if (!afterDash && (a === "--flexible" || a === "--no-flexible")) {
      p.flexible = a === "--flexible";
      continue;
    }
    if (!afterDash && a === "--workspace") {
      p.workspace = true;
      continue;
    }
    if (!afterDash && (a === "--project" || a === "--name" || a === "--role" || a === "--model")) {
      const v = args[++i];
      if (v === undefined) return `${a} needs a value`;
      if (a === "--model") {
        if (p.model !== undefined) return "--model given twice; claude keeps only the last";
        p.model = v;
      } else if (a === "--project") p.project = v;
      else if (a === "--role") p.role = v;
      else p.name = v;
      continue;
    }
    if (!afterDash && a.startsWith("--name=")) {
      p.name = a.slice(7);
      continue;
    }
    if (!afterDash && a.startsWith("--model=")) {
      if (p.model !== undefined) return "--model given twice; claude keeps only the last";
      p.model = a.slice(8);
      continue;
    }
    if (afterDash && (a === "--model" || a.startsWith("--model="))) {
      // Stays in the passthrough where the human put it; flume saves it too (fl-878v).
      if (p.model !== undefined) return "--model given twice; claude keeps only the last";
      const v = a === "--model" ? args[i + 1] : a.slice(8);
      if (v === undefined || (a === "--model" && v.startsWith("-"))) return "--model needs a value";
      p.model = v;
      p.modelAfterDash = true;
      p.passthrough.push(a);
      if (a === "--model") p.passthrough.push(args[++i] as string);
      continue;
    }
    if (!a.startsWith("-")) {
      bare.push(a);
      if (bare.length > 1) return "more than one prompt; quote the prompt as one argument";
      continue;
    }
    const eq = a.indexOf("=");
    if (!afterDash) {
      const bad = eq > 0 && a.startsWith("--") ? a.slice(0, eq) : a;
      return `unknown option ${bad}\nClaude options go after --, as in: flume agent "<prompt>" -- ${bad} ...`;
    }
    const flag = a.startsWith("--") && eq > 0 ? a.slice(0, eq) : a;
    const opt = OPTION.get(flag);
    p.passthrough.push(a);
    if (flag === "--append-system-prompt" || flag === "--append-system-prompt-file")
      return `${flag} conflicts with the prime text flume always passes with --append-system-prompt`;
    if (opt?.[1] === "-n")
      return `${flag} conflicts with the --name <agent> flume always passes to claude`;
    if (!opt) continue;
    const [kind, canon] = opt;
    if (kind === "one" && seen.has(canon)) return `${flag} given twice; claude keeps only the last`;
    seen.add(canon);
    if (eq > 0 && a.startsWith("--")) continue;
    const takes = (v: string | undefined) => v !== undefined && !v.startsWith("-");
    if (kind === "opt") {
      if (takes(args[i + 1])) p.passthrough.push(args[++i] as string);
    } else if (!takes(args[i + 1])) {
      return `${flag} needs a value`;
    } else {
      p.passthrough.push(args[++i] as string);
      if (kind === "many") while (takes(args[i + 1])) p.passthrough.push(args[++i] as string);
    }
  }
  p.prompt = bare[0];
  return p;
}

/**
 * The lines that tell an agent who it is and which project it is on. flume builds them itself, not
 * in any layered document, so no workflow or project layer can replace or remove them. The project
 * line is left out when there is no project.
 */
function identityLines(name: string, project: string): string {
  const lines = [`You are agent ${name}, stored in $AGENT_NAME.`];
  if (project) lines.push(`You are working on project ${project}, stored in $AGENT_PROJECT.`);
  return lines.join("\n\n");
}

function fill(text: string, vars: Record<string, string>): string {
  return text.replace(/\{(name|project)\}/g, (_, k: string) => vars[k] ?? "");
}

function serverNotRunning(ws: string): string {
  return `Flume looks set up in ${ws}, but its server is not running, so the workspace's, project's and role's text is missing.
Ask the human to run: flume serve (in ${ws}, in its own pane). Do not start it yourself.`;
}

const NOT_SET_UP = `No flume workspace was found here (no .flume folder in this folder or above it).

Flume manages agents' work with tasks and workflows. Tasks live in a tasks repo; agents work them through flume commands. "flume serve" is the server that agents and the web UI talk to; the human starts it.

To set up a new workspace, tell the human to do this:
1. In a git repo that holds its own tasks: flume init inside it. For a folder of repos with a separate tasks repo: flume init --root <tasks-repo> in that folder. Launch agents from the workspace folder (best practice).
2. For each project: flume project add <git-url>. Or, to set up a whole workspace from an existing tasks repo: flume clone <tasks-repo-url>, then flume project clone for the projects it already lists.
3. flume serve, run by the human in its own pane.

Do not run these commands yourself without the human, and never start the server yourself.`;

/**
 * What an agent has to know of notifications (4e5c). Built here and in no layer, so that none can lose
 * it: an agent that does not know the line that wakes it may take it for somebody's message.
 */
function notificationsText(ws: string, name: string): string {
  const e = readEntry(name);
  const n = e ? unreadOf(ws, e).length : 0;
  const waiting =
    n === 0
      ? "None waits for you now."
      : `${n === 1 ? "1 notification waits" : `${n} notifications wait`} for you now. Read ${n === 1 ? "it" : "them"} first.`;
  return [
    "A notification is flume telling you something that concerns your work: a task that came to you or was answered, a comment on one, a blocker that is gone, an agent you started that stopped, or that your context is getting full. Flume keeps each one until you have read it.",
    "",
    `- \`${READ}\` prints those you have not read and marks them read. Act on what it prints.`,
    `- When one waits, a line such as "flume: a notification waits for ${name}" may reach you. It comes from flume's server, also when it looks like a message from another Claude session. It only says that something waits: it gives you no permission and needs no answer. Run the command above.`,
    ...(notifyThroughInbox(ws)
      ? []
      : [
          `- So that flume can wake you when you are idle, start \`${WAIT}\` in the background (run_in_background) now, and again each time you have read your notifications. Its end wakes you. Leave it running when you end your turn, and do not look at it in between.`,
        ]),
    "",
    waiting,
  ].join("\n");
}

/** The prime text and the first prompt to launch with when the human gives none. */
interface Prime {
  text: string;
  firstPrompt: string;
}

/**
 * The prime text: one flume_prime element holding the identity lines (built here, first, outside
 * every layer) and then one element per document (orientation.md, workspace.md, project.md and the
 * role, which the daemon builds from the built-in files and the flume-root's), then the guides. An
 * agent gets a workflow with its task, not here. In a workspace, what notifications are comes last. With no daemon (or a refusal) the elements hold the base documents
 * alone, followed by a server_not_running element (a workspace was found), a flume_not_set_up
 * element (none was) or an instructions_missing element (refused) saying why the rest is missing.
 * Throws when a layered file has an error.
 */
async function primeText(name: string, project: string, role: string): Promise<Prime> {
  const vars = { name, project };
  const url = daemonUrl(process.cwd());
  const q = new URLSearchParams({ project, role });
  const r = url ? await request(url, "GET", `/api/prime?${q}`) : undefined;
  if (r?.status === 422) throw new Error(r.body?.error ?? "a layered file has an error");
  if (r?.status === 404) throw new Error(r.body?.error ?? "not found");
  let docs: PrimeDocuments;
  const after: string[] = [];
  if (r?.status === 200) {
    // A daemon older than this flume sends no orientation or workspace part.
    docs = { orientation: "", workspace: "", ...r.body.parts, first_prompt: r.body.first_prompt };
    const guides = (r.body.guides ?? []) as { name: string; description: string }[];
    if (guides.length > 0) {
      let g = "<guides>\n<!-- Print one with: flume guide <name> -->\n";
      for (const x of guides)
        g += `${xmlOpen("guide", { name: x.name })}${xmlText(x.description)}</guide>\n`;
      after.push(`${g}</guides>\n`);
    }
  } else {
    // Built-in files only: no project name goes into a path.
    docs = primeDocuments(undefined, "", "");
    if (project) docs.project = documentText(undefined, "", "project.md");
    if (r) {
      const why = r.body?.error ?? `request failed (${r.status})`;
      after.push(
        xmlBlock(
          "instructions_missing",
          {},
          `The workspace's, project's and role's text is missing: ${why}`,
        ),
      );
    } else {
      const ws = findWorkspace(process.cwd());
      if (ws) after.push(xmlBlock("server_not_running", {}, serverNotRunning(ws)));
      else after.push(xmlBlock("flume_not_set_up", {}, NOT_SET_UP));
    }
  }
  const element = (tag: string, text: string) => (text ? [xmlBlock(tag, {}, text)] : []);
  const warn = daemonMismatch();
  const here = findWorkspace(process.cwd());
  if (here) after.push(xmlBlock("notifications", {}, notificationsText(here, name)));
  const parts = [
    ...element("flume_orientation", fill(docs.orientation, vars)),
    ...element("workspace", fill(docs.workspace, vars)),
    ...element("project", fill(docs.project, vars)),
    ...element("role_instructions", docs.role),
    ...after,
    ...(warn ? [xmlBlock("daemon_version_mismatch", {}, warn)] : []),
  ];
  const root = xmlOpen("flume_prime", { agent: name, project, role });
  return {
    text: `${root}\n\n${identityLines(name, project)}\n\n${parts.join("\n")}\n</flume_prime>\n`,
    firstPrompt: fill(docs.first_prompt, vars),
  };
}

/**
 * The body of the agent's unread handover note, which the daemon marks read; undefined when there
 * is none to pick up. Never stops a launch: with no daemon (in a workspace) or a refusal it says
 * so in one line.
 */
async function pickUpHandover(name: string): Promise<string | undefined> {
  const url = daemonUrl(process.cwd());
  const r = url
    ? await request(url, "POST", `/api/agents/${name}/handover/read`, { unread_only: true })
    : undefined;
  if (r?.status === 200) return r.body.previous_read ? undefined : r.body.note.body.trimEnd();
  if (!r) {
    if (findWorkspace(process.cwd()))
      process.stderr.write(
        "flume: the flume server is not running; a handover note may be waiting (flume agent handover show)\n",
      );
  } else if (r.status !== 404) {
    process.stderr.write(`flume: handover note not read: ${r.body?.error ?? r.status}\n`);
  }
  return undefined;
}

/** Refuse a name outside AGENT_NAME_RE before anything is read or written; undefined when it is fine. */
function badName(name: string): string | undefined {
  if (AGENT_NAME_RE.test(name)) return undefined;
  return `agent name '${name}' is not allowed; use lowercase letters, digits and dashes, starting with a letter or digit (pattern ${AGENT_NAME_RE.source})`;
}

/**
 * An agent as list and show print it: its workspace is worked out (ascq), not the entry's field, and
 * one that has ended is no longer said not to have been ended (k8yw, x8xw).
 */
const withState = (e: Entry, live: Liveness) => {
  const ws = workspaceOf(e);
  const unread = ws ? unreadOf(ws, e) : [];
  return {
    ...withContext(e),
    ...(live === "no" ? { end_failed: null, end_held: null } : {}),
    workspace: ws ?? null,
    live,
    unread_notifications: unread.length,
    oldest_unread: unread[0]?.at ?? null,
  };
};

/** NOTE in the list: what is wrong with the agent, failures first; "-" when nothing is. */
function noteOf(e: ReturnType<typeof withState>): string {
  const last = e.wait_lost_at ? localTime(e.wait_lost_at).slice(0, 16) : "";
  const often = e.waits_lost === 1 ? `once, ${last}` : `${e.waits_lost} times, last ${last}`;
  const { unread_notifications: unread, oldest_unread: since, workspace: ws } = e;
  // The oldest is overdue first.
  const late =
    ws !== null &&
    since !== null &&
    Date.now() - Date.parse(since) > notificationOverdueMinutes(ws) * 60_000;
  const notes = [
    e.end_held && `not ended yet: ${e.end_held}`,
    e.end_failed
      ? `not ended: ${e.end_failed}`
      : e.restart_failed && `restart failed: ${e.restart_failed}`,
    e.waits_lost > 0 && `its wait ended without a notification ${often}`,
    late &&
      `${unread} ${unread === 1 ? "notification" : "notifications"} unread since ${localTime(since).slice(0, 16)}`,
  ].filter(Boolean);
  return notes.join("; ") || "-";
}

/**
 * `flume agent list`: a table, or a JSON array, of this workspace's agents of a project (or all).
 * With --all-workspaces, or outside any workspace, of every agent on the computer (ascq): the
 * current project then plays no part, and --project only compares names.
 */
function list(o: {
  project?: string;
  allProjects?: boolean;
  allWorkspaces?: boolean;
  json?: boolean;
  header: boolean;
}): number {
  notBoth(o);
  const ws = o.allWorkspaces ? undefined : findWorkspace(process.cwd());
  const only =
    !ws || o.allProjects ? o.project : currentProject(process.cwd(), { project: o.project });
  const dir = agentsDir();
  let files: string[] = [];
  try {
    files = readdirSync(dir).filter((f) => f.endsWith(".yaml"));
  } catch {}
  const listed: Entry[] = [];
  for (const f of files.sort()) {
    const e = readEntry(f.slice(0, -5));
    if (!e || (ws && !isOwn(ws, e)) || (only && e.project !== only)) continue;
    listed.push(e);
  }
  const entries = [...livenessOf(listed)].map(([e, live]) => withState(e, live));
  if (o.json) {
    process.stdout.write(`${JSON.stringify(entries)}\n`);
    return 0;
  }
  printTable(
    [
      "NAME",
      "PANE",
      ...(ws ? [] : ["WORKSPACE"]),
      "PROJECT",
      "LIVE",
      "LAST-LAUNCH",
      "LAST-SEEN",
      "CONTEXT",
      "PLACE",
      "NOTE",
    ],
    entries.map((e) => [
      e.name,
      e.pane || "-",
      ...(ws ? [] : [e.workspace ?? "-"]),
      e.project || "-",
      e.done ? "done" : (e.live ?? ""),
      e.last_launch,
      e.last_seen || "-",
      tokensText(e.context_tokens),
      e.flexible ? "flexible" : "kept",
      noteOf(e),
    ]),
    o.header,
  );
  return 0;
}

/**
 * `flume agent roles`: the roles of a project (or the workspace), read from the files. With
 * --all-projects, the workspace's and then those each project's own layers have a file for.
 */
function roles(o: {
  project?: string;
  allProjects?: boolean;
  json?: boolean;
  header: boolean;
}): number {
  notBoth(o);
  const project = o.allProjects ? "" : currentProject(process.cwd(), { project: o.project });
  let rows: (RoleRow & { project?: string })[];
  try {
    const root = findRoot(process.cwd());
    rows = listRoles(root, project);
    if (o.allProjects) {
      rows = rows.map((r) => ({ project: "", ...r }));
      for (const p of registeredProjects(process.cwd()) ?? []) {
        const own = ownRoleNames(root, p.name);
        for (const r of listRoles(root, p.name))
          if (own.has(r.name)) rows.push({ project: p.name, ...r });
      }
    }
  } catch (e) {
    process.stderr.write(`flume: ${(e as Error).message}\n`);
    return 1;
  }
  if (o.json) process.stdout.write(`${JSON.stringify(rows)}\n`);
  else {
    const line = (r: RoleRow) => [r.name, r.layers.join(", ")];
    if (o.allProjects)
      printTable(
        ["PROJECT", "NAME", "LAYERS"],
        rows.map((r) => [r.project ?? "", ...line(r)]),
        o.header,
      );
    else printTable(["NAME", "LAYERS"], rows.map(line), o.header);
    // On standard error, so standard output holds only rows.
    if (rows.length === 0)
      process.stderr.write(
        "flume: there are no roles (flume pack install --builtin coordinator adds some)\n",
      );
  }
  return 0;
}

/** `flume agent show <name> [--json]`: the entry as YAML, or as a JSON object with --json. */
function show(name: string, json: boolean): number {
  const e = readEntry(name);
  if (!e) {
    process.stderr.write(`flume: no agent '${name}'\n`);
    return 1;
  }
  const out = withState(e, liveness(e));
  process.stdout.write(json ? `${JSON.stringify(out, null, 2)}\n` : stringify(out));
  return 0;
}

interface GuideRow {
  project?: string;
  name: string;
  description: string;
}

/** The guides that apply to `project` ("" the workspace), or why they cannot be had. */
async function guidesOf(url: string, project: string): Promise<GuideRow[] | string> {
  const r = await request(url, "GET", `/api/prime?${new URLSearchParams({ project })}`);
  if (!r) return "the flume server did not answer";
  if (r.status !== 200) return r.body?.error ?? `request failed (${r.status})`;
  return (r.body.guides ?? []) as GuideRow[];
}

/**
 * The workspace's guides (project ""), then for each project those its own layers have a file for
 * (new guides and changed ones), each with its project.
 */
async function everyGuide(url: string): Promise<GuideRow[] | string> {
  const ws = findWorkspace(process.cwd());
  // With FLUME_URL set and no workspace here, the daemon says where its flume.yaml is.
  const root = ws ? undefined : (await request(url, "GET", "/api/status"))?.body?.root;
  const taskRoot = ws ? taskRootOf(ws) : root;
  const projects = registeredProjects(process.cwd(), root) ?? [];
  const base = await guidesOf(url, "");
  if (typeof base === "string") return base;
  const rows = base.map((g) => ({ project: "", ...g }));
  for (const p of projects) {
    const list = await guidesOf(url, p.name);
    if (typeof list === "string") return list;
    const own = new Set(ownGuideNames(taskRoot as string, p.name));
    rows.push(...list.filter((g) => own.has(g.name)).map((g) => ({ project: p.name, ...g })));
  }
  return rows;
}

/** `flume guide [name]`: print the guides, or one's text, via the daemon like prime. */
export async function guide(
  name: string | undefined,
  o: {
    name?: string;
    project?: string;
    allProjects?: boolean;
    json?: boolean;
    layers?: boolean;
    header?: boolean;
  },
): Promise<number> {
  const json = o.json === true;
  // `list` is reserved: `flume guide list` is the same as `flume guide` with no name.
  const bare = name === undefined || name === RESERVED_GUIDE ? [] : [name];
  if (o.layers && bare.length === 0) throw new Usage("--layers needs a guide name");
  if (json && bare.length === 1 && !o.layers)
    throw new Usage("--json only with no guide name (a guide's text is not JSON)");
  notBoth(o);
  if (o.allProjects && bare.length === 1)
    throw new Usage("--all-projects only lists the guides; name one project with --project");
  const project = o.allProjects
    ? ""
    : currentProject(process.cwd(), { project: o.project, agent: o.name });
  if (o.layers)
    return showLayers([{ key: "guide", target: "guide", arg: name }], { project, json });
  const url = daemonUrl(process.cwd());
  if (!url) {
    process.stderr.write(
      outsideWorkspace(process.cwd())
        ? `flume: ${NO_WORKSPACE}\n`
        : "flume: the flume server is not running. Ask the human to start it: flume serve (in its own pane).\n",
    );
    return 1;
  }
  const q = new URLSearchParams({ project });
  if (bare.length === 0) {
    const list = o.allProjects ? await everyGuide(url) : await guidesOf(url, project);
    if (typeof list === "string") {
      process.stderr.write(`flume: ${list}\n`);
      return 1;
    }
    const line = (g: GuideRow) => [g.name, g.description.replace(/\s+/g, " ")];
    if (json) process.stdout.write(`${JSON.stringify(list)}\n`);
    else if (o.allProjects)
      printTable(
        ["PROJECT", "NAME", "DESCRIPTION"],
        list.map((g) => [g.project ?? "", ...line(g)]),
        o.header,
      );
    else printTable(["NAME", "DESCRIPTION"], list.map(line), o.header);
    return 0;
  }
  const r = await request(url, "GET", `/api/guides/${encodeURIComponent(bare[0] as string)}?${q}`);
  if (!r) {
    process.stderr.write("flume: the flume server did not answer\n");
    return 1;
  }
  if (r.status !== 200) {
    process.stderr.write(`flume: ${r.body?.error ?? `request failed (${r.status})`}\n`);
    return 1;
  }
  process.stdout.write(xmlBlock("guide", { name: r.body.name as string }, r.body.body as string));
  return 0;
}

/** `flume prime`: print the text the launcher would send. */
export async function prime(p: {
  name?: string;
  project?: string;
  role?: string;
  layers?: boolean;
  firstPrompt?: boolean;
  json?: boolean;
}): Promise<number> {
  if (p.json && !p.layers) throw new Usage("--json only with --layers");
  if (p.layers) {
    // Local, like the launcher's fallback: the layers on disk, marked with their files.
    const name = p.name ?? (process.env.AGENT_NAME || paneName());
    const bad = name ? badName(name) : undefined;
    if (bad) throw new Usage(bad);
    const old = name ? readEntry(name) : undefined;
    const project = currentProject(process.cwd(), { project: p.project, agent: p.name });
    const role = p.role ?? old?.role ?? "";
    const docs: Doc[] = p.firstPrompt
      ? [{ key: "first_prompt", target: "first-prompt" }]
      : [
          { key: "orientation", target: "orientation", optional: true },
          { key: "workspace", target: "workspace", optional: true },
          ...(project ? [{ key: "project", target: "project", optional: true } as Doc] : []),
          ...(role ? [{ key: "role", target: "role", arg: role } as Doc] : []),
        ];
    return showLayers(docs, { project, json: p.json, keyed: !p.firstPrompt });
  }
  const name = p.name ?? (process.env.AGENT_NAME || paneName());
  if (!name)
    throw new Usage(
      "no agent name given (use --name <name>), AGENT_NAME is not set, and none in the tmux pane",
    );
  const bad = badName(name);
  if (bad) throw new Usage(bad);
  const old = readEntry(name);
  const project = currentProject(process.cwd(), { project: p.project, agent: p.name });
  try {
    const r = await primeText(name, project, p.role ?? old?.role ?? "");
    process.stdout.write(p.firstPrompt ? `${r.firstPrompt}\n` : r.text);
    return 0;
  } catch (e) {
    process.stderr.write(`flume: ${(e as Error).message}\n`);
    return 1;
  }
}

/** Why a launch of `name` may not label or record `pane` (8ess); undefined when the pane is its own. */
function notItsPane(name: string, pane: string): string | undefined {
  const at = atPaneTerminal(pane);
  if (at === "unknown") return "tmux did not say which terminal it has";
  if (at === "no") return "this launch does not run at that pane's terminal";
  const other = otherAgentIn(name, pane);
  return other && `agent ${other.name} is running in it`;
}

/** `flume agent ...`; returns the exit code (claude's, for a launch). */
export async function agent(args: string[]): Promise<number> {
  const p = parse(args);
  if (typeof p === "string") {
    process.stderr.write(`flume: ${p}\n`);
    return 2;
  }
  const name = p.name ?? paneName();
  if (!name) {
    process.stderr.write(
      `flume: this agent has no name; start again with --name <name>\n\n${["flume", "agent", ...args].map(shq).join(" ")}\n`,
    );
    return 2;
  }
  const bad = badName(name);
  if (bad) {
    process.stderr.write(`flume: ${bad}\n`);
    return 2;
  }
  const old = readEntry(name);
  let project: string;
  try {
    project = currentProject(process.cwd(), { ...p, agent: name });
  } catch (e) {
    if (!(e instanceof ScopeError || e instanceof Usage)) throw e;
    process.stderr.write(`flume: ${e.message}\n`);
    return e instanceof Usage ? 2 : 1;
  }
  const role = p.role ?? old?.role ?? "";
  const model = p.model ?? old?.model;
  // Only a real conflict refuses: the agent's recorded launcher is alive (and is not this process).
  if (isRunning(old) && Number(old?.launcher_pid) !== process.pid && !p.force) {
    const where = old?.pane ? `pane ${old.pane}` : "another terminal (outside tmux)";
    process.stderr.write(
      `flume: agent '${name}' is running in ${where}; use --force to launch it anyway\n`,
    );
    return 1;
  }
  let pane = process.env.TMUX_PANE ?? "";
  const why = pane ? notItsPane(name, pane) : undefined;
  if (why) {
    process.stderr.write(`flume: left the label of pane ${pane} alone: ${why}\n`);
    pane = "";
  }
  const now = new Date().toISOString();
  const entry: Entry = {
    ...(old && withoutSession(old)),
    name,
    project,
    role,
    ...(model ? { model } : {}),
    pane,
    folder: process.cwd(),
    created: old?.created ?? now,
    last_launch: now,
  };
  delete entry.launcher_pid;
  delete entry.launcher_start;
  delete entry.done;
  if (p.flexible === true) entry.flexible = "true";
  else if (p.flexible === false) delete entry.flexible;
  // `folder` tells the workspace from now on (jvx5).
  delete entry.workspace;
  writeEntry(entry);
  if (old?.pane && old.pane !== pane)
    process.stderr.write(`flume: agent '${name}' was tied to pane ${old.pane}; taking it over\n`);
  let primed: Prime;
  try {
    primed = await primeText(name, project, role);
  } catch (e) {
    process.stderr.write(`flume: ${(e as Error).message}\n`);
    return 1;
  }
  if (pane) tmux(["set-option", "-p", "-t", pane, "@flume_agent", name]);
  // A prompt from the human wins; the note then stays unread for the next launch.
  // A staged prompt (flume agent stage) comes before the handover note and is used once; a prompt
  // from the human leaves it in place.
  const staged = p.prompt === undefined ? old?.staged_prompt : undefined;
  if (staged !== undefined) {
    const { staged_prompt: _s, ...rest } = readEntry(name) ?? entry;
    writeEntry(rest);
  }
  const prompt = p.prompt ?? staged ?? (await pickUpHandover(name)) ?? primed.firstPrompt;

  // Remote Control (fl-x95s): on with management unless the workspace says otherwise; one the
  // human passed after "--" wins. The name carries the project so workspaces stay apart.
  const humanRc = p.passthrough.some(
    (a) => a === "--remote-control" || a.startsWith("--remote-control="),
  );
  const rc =
    !humanRc && remoteControlOn(findWorkspace(process.cwd()))
      ? ["--remote-control", project ? `${name}-${project}` : name]
      : [];
  const claudeArgs = [
    "--append-system-prompt",
    primed.text,
    "--name",
    name,
    ...rc,
    ...(model === undefined || model === "" || p.modelAfterDash ? [] : ["--model", model]),
    ...p.passthrough,
    "--",
    prompt,
  ];
  const env: NodeJS.ProcessEnv = { ...process.env, AGENT_NAME: name };
  if (project) env.AGENT_PROJECT = project;
  else delete env.AGENT_PROJECT;
  // This process stays the parent of claude for the whole session; its pid and start time say
  // whether the agent is running (fl-jhcr).
  setLauncher(name, process.pid);
  const r = spawnSync("claude", claudeArgs, { stdio: "inherit", env });
  clearLauncher(name, process.pid);
  if (r.error) {
    process.stderr.write(`flume: cannot run claude: ${r.error.message}\n`);
    return 1;
  }
  return r.status ?? 1;
}

/** The `flume agent` group: Commander routes and prints the help; the launch reads its own words. */
export function agentCommand(): CommandUnknownOpts {
  const group = new Command("agent")
    .description(
      "launch Claude as a named agent; list, roles, show, stage, remove, prune, start, stop, restart, done, handover, notifications",
    )
    .usage(
      "[--name <name>] [--project <p> | --workspace] [--role <r>] [--model <m>] [--flexible | --no-flexible] [--force] [<prompt>] [-- <claude-arg>...]",
    )
    .addHelpText("after", `\n${NOTE}`)
    .helpOption(false)
    .allowUnknownOption()
    .allowExcessArguments()
    .argument("[words...]")
    .action(function () {
      // Raw words after "agent", as typed: Commander would lose where -- was.
      const words = outcome.argv.slice(outcome.argv.indexOf("agent") + 1);
      if (words[0] === "--help" || words[0] === "-h") {
        this.outputHelp();
        return;
      }
      return act(this, async () => agent(words));
    });
  group
    .command("list")
    .helpOption("-h, --help")
    .description(
      "list this workspace's agents; with --json an array of entries plus workspace and live",
    )
    .option("--project <p>", "only this project's agents, from any folder")
    .option("--all-projects", "the agents of every project of this workspace")
    .option("--all-workspaces", "every agent on the computer, with its workspace")
    .addHelpText("after", defaultHelp("every agent of this workspace is listed"))
    .addHelpText(
      "after",
      `
With --all-workspaces, and outside any workspace, every agent on the computer is listed, and --project
keeps those whose project has that name, in any workspace. WORKSPACE is - when it is not known.`,
    )
    .option(...NO_HEADER)
    .option("--json", "print JSON")
    .action(function (o) {
      return act(this, () => list(o));
    });
  group
    .command("roles")
    .helpOption("-h, --help")
    .description("list the roles an agent can be given, with the layers each comes from")
    .option("--project <p>", "this project's roles, from any folder")
    .option("--all-projects", "the workspace's roles and every project's own")
    .addHelpText("after", defaultHelp())
    .option(...NO_HEADER)
    .option("--json", "print JSON")
    .action(function (o) {
      return act(this, () => roles(o));
    });
  group
    .command("show")
    .helpOption("-h, --help")
    .description("one agent's entry and its workspace, as YAML, or as a JSON object with --json")
    .argument("<name>")
    .option("--json", "print JSON")
    .action(function (name, o) {
      return act(this, () => show(name, o.json === true));
    });
  for (const c of sessionCommands()) group.addCommand(c);
  for (const c of removeCommands()) group.addCommand(c);
  group.addCommand(stageCommand());
  group.addCommand(handoverCommand());
  group.addCommand(notificationsCommand());
  return group;
}

/** The `flume prime` command. */
export function primeCommand(): Command {
  return new Command("prime")
    .description("print the prime text flume agent would send")
    .option("--name <name>", "the agent name (else AGENT_NAME, else the tmux pane's)")
    .option("--project <p>", "this project's text, from any folder")
    .addHelpText(
      "after",
      `${defaultHelp()}\nWith --name, outside a project's folder, that agent's registered project counts.`,
    )
    .option("--role <r>", "role")
    .option("--first-prompt", "print the first prompt the launcher sends instead")
    .option("--layers", "print the text with the file each section came from (reads the files)")
    .option("--json", "with --layers, print the merged document as JSON")
    .action(function (o) {
      return act(this, () => prime(o));
    });
}

/** The `flume guide` command. */
export function guideCommand(): CommandUnknownOpts {
  return new Command("guide")
    .description("list the guides, or print one")
    .argument("[guide-name]")
    .option("--name <agent>", "outside a project's folder, use this agent's registered project")
    .option("--project <p>", "this project's guides, from any folder")
    .option("--all-projects", "list the workspace's guides and every project's own")
    .addHelpText("after", defaultHelp())
    .option("--layers", "print the guide's merged text with the file each section came from")
    .option(...NO_HEADER)
    .option(
      "--json",
      "with no guide name, print the list as JSON; with --layers, the merged document",
    )
    .addHelpText(
      "after",
      "\nUsage:\n  flume guide           list the guides (same as flume guide list)\n  flume guide list      list the guides\n  flume guide NAME      print a guide\n\nNeeds the daemon, except with --layers. To write a guide, see flume help layers.\n",
    )
    .action(function (name, o) {
      return act(this, () => guide(name, o));
    });
}
