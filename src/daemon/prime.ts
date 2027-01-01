// What GET /api/prime answers: the text an agent starts with. A launch needs it, so session
// management asks for it too, before it ends or starts a session (jbzp).
import {
  documentFiles,
  joinedText,
  listGuides,
  primeDocuments,
  SEGMENT_RE,
} from "../core/index.ts";

/** The role is in no layer. A launch with it fails in any pane, as does one with a broken layered file. */
export class NoRole extends Error {}

export function primeAnswer(root: string, project: string, role: string) {
  if (
    role &&
    SEGMENT_RE.test(role) &&
    documentFiles(root, project, `roles/${role}.md`).length === 0
  )
    throw new NoRole(`no role ${role} (flume agent roles lists the roles)`);
  const { first_prompt, ...parts } = primeDocuments(root, project, role);
  return {
    text: joinedText({ ...parts, first_prompt }),
    parts,
    first_prompt,
    guides: listGuides(root, project),
  };
}
