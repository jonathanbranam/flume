import { readFileSync } from "node:fs";
import { Command, type CommandUnknownOpts } from "@commander-js/extra-typings";

/** The guides `flume help` prints, in order: name and one-line summary. Files are docs/help/<name>.md. */
export const topics: [name: string, summary: string][] = [
  ["install", "clone, install and update flume"],
  ["setup", "adopt flume for a project; run the daemon; the status line"],
  ["workspace", "the workspace folder and its layout; the flume root; which files the CLI commits"],
  ["usage", "who runs what; the daemon; agents, roles and handover; checks and the roadmap"],
  ["tasks", "a task's fields, kinds, parts and plans; holding, closing and relating tasks"],
  ["notifications", "what flume tells agents, how it wakes them, and who has read what"],
  ["layers", "how your workflow files merge (layers, tags); checking them; writing a guide"],
  ["packs", "what a pack is; installing, updating and removing packs; writing a pack"],
  ["web", "read documents in the web UI, also from the phone over Tailscale"],
  ["bug", "print a bug-report template to paste into an email"],
  ["changelog", "what changed in each version of flume (CHANGELOG.md)"],
];

const dir = new URL("../../docs/help/", import.meta.url);
const changelog = new URL("../../CHANGELOG.md", import.meta.url);

/** The topic list printed by `flume help`. */
export function topicList(): string {
  const width = Math.max(...topics.map(([n]) => n.length));
  return [
    "flume help topics:",
    "",
    ...topics.map(([n, s]) => `  ${n.padEnd(width)}  ${s}`),
    "",
    "flume help <topic> prints a guide; flume help <command> is flume <command> --help.",
    "",
  ].join("\n");
}

/** The text of one guide, or undefined when `name` is not a topic. (bug is built by bugText.) */
export function guideText(name: string): string | undefined {
  if (!topics.some(([n]) => n === name)) return undefined;
  if (name === "changelog") return readFileSync(changelog, "utf8");
  return readFileSync(new URL(`${name}.md`, dir), "utf8");
}

/** Whether `names` is a command (and subcommand) path of `program`. */
export function isCommandPath(program: CommandUnknownOpts, names: string[]): boolean {
  let cmd = program;
  for (const name of names) {
    const next = cmd.commands.find((c) => c.name() === name || c.aliases().includes(name));
    if (!next) return false;
    cmd = next;
  }
  return true;
}

/** The help command, so it is listed; main() answers `flume help ...` before it parses. */
export function helpCommand(): Command<[string[]]> {
  return new Command("help")
    .description(
      "detailed help on using flume: install, setup, workspace, usage, tasks, notifications, layers, packs, web, bug, changelog; flume help <command> is flume <command> --help",
    )
    .argument("[topic-or-command...]");
}
