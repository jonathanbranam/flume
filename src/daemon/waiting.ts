// What waits on the human (umn9), worked out from the tasks at each look: design/specs/documents.md,
// "What waits on the human". A look starts no process; only the texts ask git.
import { type Lines, sectionsOf, type WaitingRequest, waitingRequests } from "../core/requests.ts";
import { filesAt, type Repo, readText } from "../core/showable.ts";
import { requireCurrentForm } from "../migrations/format.ts";
import { version } from "./changes.ts";

/** How long a look is used again for the number, however many pages ask. */
const KEPT_MS = 1000;

/** What is said when this flume cannot read the files; the reason would name a folder. */
export const OTHER_FORM =
  "the tasks are in another form than the running flume reads: restart flume serve, which says what to do";

interface Look {
  version: string;
  requests: WaitingRequest[];
}

interface ShownRequest extends WaitingRequest {
  repo: string;
  /** Left out when there is no document, or when it cannot be shown. */
  text?: string;
  truncated: boolean;
  /** Empty for the whole document. */
  sections: Lines[];
}

/** Both give undefined when the files are in another form than this flume reads. */
export interface Waiting {
  /** How many requests wait, and the version that `all` would give. */
  number(): { waiting: number; waiting_version: string } | undefined;
  /** Every request with its text; `repo` is the flume root. */
  all(repo: Repo): { version: string; requests: ShownRequest[] } | undefined;
}

export function createWaiting(root: string): Waiting {
  let kept: { at: number; look: Look } | undefined;

  const look = (): Look | undefined => {
    kept = undefined;
    try {
      requireCurrentForm(root, { daemon: true });
    } catch {
      return undefined;
    }
    const requests = waitingRequests(root);
    const found = { version: version("waiting", requests), requests };
    kept = { at: performance.now(), look: found };
    return found;
  };

  return {
    number() {
      const now = kept && performance.now() - kept.at < KEPT_MS ? kept.look : look();
      return now && { waiting: now.requests.length, waiting_version: now.version };
    },
    all(repo) {
      // Before the texts are read, so that a change meanwhile shows at the next question.
      const now = look();
      if (!now) return undefined;
      const files = filesAt(repo.dir, [...new Set(now.requests.map((r) => r.path))]);
      const requests = now.requests.map((r) => {
        // Without a hash it is gone or cannot be read.
        const file = r.sha256 === "" ? undefined : files.get(r.path);
        const more = { ...r, repo: repo.name };
        if (!file) return { ...more, truncated: false, sections: [], sha256: "" };
        const { text, truncated } = readText(file);
        return { ...more, text, truncated, sections: sectionsOf(text, r.request.headings) };
      });
      return { version: now.version, requests };
    },
  };
}
