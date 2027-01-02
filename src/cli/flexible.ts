/** The option and the words on flexible agents (ypqk) that `flume agent` and `flume agent stage` share. */
export const FLEXIBLE_OPTION = [
  "--flexible",
  "the agent does not keep its place: when it comes back, any pane will do",
] as const;

export const FLEXIBLE_HELP = `A flexible agent (--flexible) may come back in any pane, its old pane is
not kept for it, and it may be ended to free a place for another. An agent nobody said this of keeps
its place, and --no-flexible says so again.`;
