import { Command } from "@commander-js/extra-typings";
import { checkProject, formatProblem, type Problem } from "../core/check.ts";
import { act } from "./program.ts";
import { findRoot } from "./root.ts";

/** Print the problems: one line each, or with --json one JSON array of {path, message}. */
export function printProblems(problems: Problem[], json: boolean): number {
  if (json) process.stdout.write(`${JSON.stringify(problems)}\n`);
  else for (const p of problems) process.stdout.write(`${formatProblem(p)}\n`);
  return problems.length === 0 ? 0 : 1;
}

/** `flume check [--json]`: one line per problem on stdout (or a JSON array); exit 1 when there are any. */
export function check(cwd: string, json: boolean): number {
  try {
    return printProblems(checkProject(findRoot(cwd)), json);
  } catch (e) {
    process.stderr.write(`flume: ${(e as Error).message}\n`);
    return 1;
  }
}

/** The `flume check` command. */
export function checkCommand(): Command {
  return new Command("check")
    .description(
      "validate the task files, workflow files, guides, roadmap and packs; one line per problem, exit 1 if any",
    )
    .option("--json", "print JSON")
    .action(function (o) {
      return act(this, () => check(process.cwd(), o.json === true));
    });
}
