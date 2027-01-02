import { taskOwner } from "./0.28.0-task-owner.ts";
import { taskFolders } from "./0.29.0-task-folders.ts";
import { workflowFolders } from "./0.36.0-workflow-folders.ts";
import { idQuotes } from "./0.56.0-id-quotes.ts";
import type { Migration } from "./types.ts";

export interface MigrationSet {
  /** In the order of their versions; each from is the to of the one before. Never empty. */
  migrations: Migration[];
  /** The last flume with the migrations that were deleted; set when the first one is. */
  lastWithOlder?: { version: string; commit: string };
}

/** The migrations this flume has (docs/release.md says how to add one, and when to delete one). */
export const MIGRATIONS: MigrationSet = {
  migrations: [taskOwner, taskFolders, workflowFolders, idQuotes],
};
