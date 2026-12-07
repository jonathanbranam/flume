import { liveDaemon } from "../daemon/client.ts";
import { packageVersion } from "./version.ts";

/**
 * The note that tells the filing project what the front matter is for. It is printed under the
 * template by `flume help bug`; it is not part of the report.
 */
export const BUG_NOTE = `About this file: the project that files the issue owns it.
- Keep this file in your repo, for example docs/issues/<slug>.md, and send its text to flume.
- When flume answers with its ticket ID, set task.
- When flume's CHANGELOG names that ticket under a version, set fixed_in to that version and
  status to fixed.
- Check the fix on that version. Then set status to verified, or delete the file.
Flume never edits your copy.`;

/** A bug-report template, ready to paste into an email, with its front matter filled in. */
export function bugTemplate(daemon?: string): string {
  return `---
title: "Bug: <one line>"
kind: bug                # bug or feature
status: submitted        # submitted -> fixed -> verified (then delete this file)
filed_with: flume
task:                    # flume's ticket ID, once flume answers with it
found_in: ${packageVersion()}
${daemon ? `daemon: ${daemon}\n` : ""}fixed_in:                # the flume version that fixes it, from flume's CHANGELOG
---

Flume bug report

## Command

(the exact command you ran)

## Expected

(what you expected to happen)

## Actual

(what happened instead; paste the output)
`;
}

/** What `flume help bug` prints: the template, then the note. */
export async function bugText(): Promise<string> {
  const d = await liveDaemon(process.cwd());
  return `${bugTemplate(d && `${d.version} (${d.commit})`)}\n${BUG_NOTE}\n`;
}
