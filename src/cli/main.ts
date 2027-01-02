import { Command, CommanderError, type CommandUnknownOpts } from "@commander-js/extra-typings";
import { listEntries, readEntry } from "../core/agents.ts";
import { overdueIn, unreadOf } from "../core/notifications.ts";
import { version } from "../core/version.ts";
import { isAgent } from "../daemon/actor.ts";
import {
  findWorkspace,
  isOwn,
  notificationOverdueMinutes,
  pushWarning,
  workspaceOf,
} from "../daemon/index.ts";
import { agentCommand, guideCommand, primeCommand } from "./agent.ts";
import { bugText } from "./bug.ts";
import { checkCommand } from "./check.ts";
import { daemonCommands } from "./daemon.ts";
import { doctorCommand } from "./doctor.ts";
import { guideText, helpCommand, isCommandPath, topicList } from "./help.ts";
import { initCommand } from "./init.ts";
import { READ } from "./notifications.ts";
import { packCommand } from "./pack.ts";
import { outcome } from "./program.ts";
import { cloneCommand, projectCommand } from "./project.ts";
import { roadmapCommand } from "./roadmap.ts";
import { taskRootOf } from "./root.ts";
import { statuslineCommand } from "./statusline.ts";
import { taskCommand } from "./task.ts";
import { uiCommand } from "./ui.ts";
import { workflowCommand } from "./workflow.ts";

/** The same settings on every command: usage after an error, errors thrown not exited. */
function configure(cmd: CommandUnknownOpts): void {
  cmd.enablePositionalOptions().showHelpAfterError(true).exitOverride();
  for (const c of cmd.commands) configure(c);
}

/**
 * After a command of the human's (never an agent's), say why the tasks repo is not being pushed
 * (fl-ecce), on standard error. flume serve says it in its own pane.
 */
function warnPush(args: string[]): void {
  if (isAgent() || args[0] === "serve" || args[0] === "statusline") return;
  try {
    const ws = findWorkspace(process.cwd());
    const root = ws ? taskRootOf(ws) : undefined;
    const line = ws && root ? pushWarning(ws, root) : undefined;
    if (line) process.stderr.write(`${line}\n`);
  } catch {
    // A workspace too broken to look at: the command has said what it had to.
  }
}

/** After a command of the human's, say which agents have not read a notification for long (4e5c). */
function warnUnread(args: string[]): void {
  if (isAgent() || args[0] === "serve" || args[0] === "statusline") return;
  try {
    const ws = findWorkspace(process.cwd());
    if (!ws) return;
    const minutes = notificationOverdueMinutes(ws);
    const late = listEntries()
      .filter((e) => isOwn(ws, e))
      .map((e) => ({ name: e.name, n: overdueIn(unreadOf(ws, e), minutes, Date.now()).length }))
      .filter(({ n }) => n > 0);
    if (late.length === 0) return;
    const who = late.map(({ name, n }) => `${name} (${n})`).join(", ");
    process.stderr.write(
      `flume: notifications unread for more than ${minutes} ${minutes === 1 ? "minute" : "minutes"}: ${who}. See: flume agent notifications list --unread\n`,
    );
  } catch {
    // As above.
  }
}

/**
 * After a command of a named agent, say on standard error how many notifications wait for it (4e5c):
 * those of the workspace it belongs to, whatever the folder. Read from the file, as many commands ask
 * no daemon. Not after the commands that are about notifications, nor in the status line.
 */
function tellWaiting(args: string[]): void {
  const name = process.env.AGENT_NAME;
  if (!name || args[0] === "statusline") return;
  if (args[0] === "agent" && args[1] === "notifications") return;
  try {
    const e = readEntry(name);
    const ws = e && workspaceOf(e);
    const n = ws ? unreadOf(ws, e).length : 0;
    if (n === 0) return;
    const wait = n === 1 ? "1 notification waits" : `${n} notifications wait`;
    process.stderr.write(`flume: ${wait} for you. Read ${n === 1 ? "it" : "them"}: ${READ}\n`);
  } catch {
    // The command has done what it had to.
  }
}

/** Run the CLI with the given arguments; returns the exit code. */
export async function main(args: string[]): Promise<number> {
  const code = await run(args);
  tellWaiting(args);
  warnUnread(args);
  warnPush(args);
  return code;
}

async function run(args: string[]): Promise<number> {
  outcome.code = 0;
  const [serve, status] = daemonCommands();
  const program = new Command("flume")
    .description(
      [
        "a workflow tool for agents",
        "",
        "Flume keeps work as tasks: folders of Markdown files in a git repo (the tasks repo). A task has a body and any other parts an agent writes (a plan is a checklist flume can feed one group at a time); agents are given the workflow to follow as text, and where it declares steps, flume takes a task through them. A local daemon, which only the human starts with flume serve, owns the files, commits every change and pushes the tasks repo to its remote (push_tasks_repo: false in .flume/config.yaml turns that off). Agents are Claude Code sessions launched with flume agent; they claim a task and work it with flume task commands.",
        "",
        "New here? Run flume help setup. flume help lists every guide; flume help workspace and flume help tasks say how the folders and tasks work.",
      ].join("\n"),
    )
    .usage("<command>")
    .version(
      args.includes("--version") ? version() : "",
      "--version",
      "print the version and git commit",
    )
    .addCommand(initCommand())
    .addCommand(cloneCommand())
    .addCommand(projectCommand())
    .addCommand(serve as Command)
    .addCommand(status as Command)
    .addCommand(taskCommand())
    .addCommand(workflowCommand())
    .addCommand(packCommand())
    .addCommand(roadmapCommand())
    .addCommand(uiCommand())
    .addCommand(checkCommand())
    .addCommand(doctorCommand())
    .addCommand(agentCommand())
    .addCommand(primeCommand())
    .addCommand(guideCommand())
    .addCommand(statuslineCommand())
    .addCommand(helpCommand() as unknown as Command);
  configure(program);
  if (args[0] === "help" && args.length > 1 && args[1] !== "--help" && args[1] !== "-h") {
    // flume help <topic> prints a guide; flume help <command> [<subcommand>] is --help.
    const rest = args.slice(1);
    if (rest.length === 1 && rest[0] === "bug") {
      process.stdout.write(await bugText());
      return 0;
    }
    const guide = rest.length === 1 ? guideText(rest[0] as string) : undefined;
    if (guide !== undefined) {
      process.stdout.write(guide);
      return 0;
    }
    if (!isCommandPath(program, rest) || rest[0] === "help") {
      process.stderr.write(`flume: no help topic or command: ${rest.join(" ")}\n${topicList()}`);
      return 1;
    }
    args = [...rest, "--help"];
  } else if (args[0] === "help" && args.length === 1) {
    process.stdout.write(topicList());
    return 0;
  }
  outcome.argv = args;
  try {
    await program.parseAsync(args.length === 0 ? ["--help"] : args, { from: "user" });
  } catch (e) {
    if (e instanceof CommanderError) {
      return e.code === "commander.helpDisplayed" || e.code === "commander.version" ? 0 : 2;
    }
    throw e;
  }
  return outcome.code;
}
