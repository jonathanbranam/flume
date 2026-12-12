/**
 * What a migration changes. Paths are relative to the tasks repo, with forward slashes, and lie in
 * the flume root (or are flume.yaml).
 */
export interface Changes {
  /** Folders to move, done before the writes and deletes. A target must not exist yet. */
  moves?: { from: string; to: string }[];
  /** Files to write, whole, by their paths after the moves; an existing file is replaced. */
  writes?: { path: string; text: string }[];
  /** Files to delete, by their paths after the moves. */
  deletes?: string[];
}

/**
 * One change of flume's files from the form of release `from` to that of release `to`, the release
 * it ships in. It imports only Node, yaml and this file, and is not edited once released, except to
 * fix a bug in it (docs/release.md says how to add one).
 */
export interface Migration {
  name: string;
  from: string;
  to: string;
  /**
   * Read the files and say what to change, changing nothing. `repo` is the tasks repo, `dir` the
   * flume root in it ("flume", or "." for its top). Throws with a message for the human when the
   * files cannot be migrated.
   */
  compute(repo: string, dir: string): Changes;
}
