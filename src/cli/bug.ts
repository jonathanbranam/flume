import { packageVersion } from "../core/version.ts";
import { liveDaemon } from "../daemon/client.ts";

/**
 * The note that tells the filing project what the front matter is for. It is printed under the
 * template by `flume help bug`; it is not part of the report.
 */
export const BUG_NOTE = `About this file: the project that files the issue owns it.
- Keep this file in your repo, for example docs/issues/<slug>.md. Write it as drafted.
- When you send its text to flume, set status to submitted.
- When flume answers with its ticket ID, set task and status to accepted.
- When flume's CHANGELOG names that ticket under a version, set fixed_in to that version and
  status to fixed.
- Check the fix on that version. If it works, set status to verified. If it does not, set status
  back to drafted (same report, not fixed), or to dropped and file a fresh report, whichever
  describes it better.
- If flume declines the report or won't fix it, set status to dropped and write the reason in the
  file. A human confirms a drop before an agent makes it.
- To close a verified or dropped report: commit the file with its final status first, as its own
  commit. Then git rm it in a separate commit. Git history keeps the record:
  git log --all --full-history -- docs/issues/<slug>.md
- status is plain metadata; no flume command checks it.
Flume never edits your copy.`;

/** A bug-report template, ready to paste into an email, with its front matter filled in. */
export function bugTemplate(daemon?: string): string {
  return `---
title: "Bug: <one line>"
kind: bug                # bug or feature
status: drafted          # drafted -> submitted -> accepted -> fixed -> verified, or dropped
filed_with: flume
task:                    # flume's ticket ID, once flume answers with it
found_in: ${packageVersion()}
${daemon ? `daemon: ${daemon}\n` : ""}fixed_in:                # the flume version that fixes it, from flume's CHANGELOG
---

# Flume bug report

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
