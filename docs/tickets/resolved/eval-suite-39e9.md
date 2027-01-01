---
id: fl-39e9
title: "Acceptance tests for flume: on-demand runs in a throwaway flume setup, built under bridle"
kind: research
created: 2026-12-09
created_by: external:advisor/evalutions
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-tf7c, fl-ytzp]
resolved: 2027-01-01T21:18:21Z
---

**Resolved 2027-01-01**: moved to flume task fet3.

## The ask

Scope (the human, 2026-12-13): build some acceptance tests for flume now, for flume's own
development under bridle. Support for acceptance tests as a flume feature (a project declaring its
tests, tasks that require a run, release opt-in in flume's workflow) is separate: fl-ytzp.

Design an on-demand evaluation suite for flume: a run that builds a real, throwaway flume setup,
starts real Claude Code agents in it, has them do some work, and records what they did. Bring the
design to the human before any build ticket.

It is not part of `npm run check`, CI or any landing: the human starts it by hand, because it
takes a long time and costs real agent time.

What a run does (the human's outline):

- Make a fresh temporary folder.
- Set up a flume workspace in it, with a few local-only git repos (no remotes, no network).
- Start a few agents with flume and give them something to do.
- Observe what the agents do, and keep the record.

Following Chad Fowler's regenerative software guidance, these are flume's acceptance tests (our word
for his evaluations, docs/design/regenerative.md). They are optional and runnable at any time. Some
run with Claude, some without. The first four, with Claude:

1. Single project, fresh: create a new single-project setup, run `flume serve`, prompt Claude to make
   some change using flume, and observe the issues. Drive the Claude session through its JSON stream
   (as bridle does), not an interactive terminal.
2. Workspace, fresh: the same for a new workspace setup.
3. Single project, fixed: start from a fixed, working single project and have Claude do some tasks.
4. Workspace, fixed: the same from a fixed, working workspace.

## Design

Agreed so far with the human (2026-12-13). The rest is open: see the questions in the Discussion.

### What a test declares

Every acceptance test declares two things:

- **When it runs** (modeled on pre-commit's stages):
  - `manual`: never run automatically. The default for tests that use Claude.
  - `commit`: on every commit, like a unit test. Fast, and without Claude.
  - `merge`: before opening a PR or landing.
  - `release`: before a significant release, by opt-in only. Every landing is a release today, so
    this stage does not run on each one: a major or otherwise significant release opts in to run
    it. Who opts in and how is open (see the questions).
  - `scheduled`: nightly or weekly, to catch drift that no commit made (a new Claude Code
    version, a new model).

  CI (GitHub Actions for now) is where a stage can run, not a stage of its own. "After merging" is
  not a stage: the landed code is the code tested before landing, and CI on main covers the rest.
  Any test can still be run by hand at any time, whatever its stage.
- **The tools it needs**, for example `claude`, `tmux`, `browser` (Playwright). A run skips a test
  whose tools are missing and says which one.

### Setups

- Single project or workspace.
- Fresh (made by the run) or fixed (a working project or workspace kept as a fixture).

The first four tests use Claude: single project fresh, workspace fresh, single project fixed,
workspace fixed. Each starts `flume serve`, prompts Claude to make a change or do some tasks with
flume, and records the problems it hits. Claude is driven through its JSON stream (as bridle does),
not an interactive terminal.

### Without Claude

A test without Claude skips the Claude steps and runs flume from a context that looks like
Claude's:

- **A stand-in `claude`** goes first on the run's PATH and is launched by the real `flume agent`.
  It stays running for as long as the test wants the agent alive (liveness follows the
  `flume agent` process, which waits for it). It sets a session ID, writes a Claude-shaped
  transcript with the token counts the test chooses under the run's own `CLAUDE_CONFIG_DIR`, and
  pipes Claude-shaped JSON into `flume statusline`. It then runs the test's flume commands with the
  environment Claude gives them (`AGENT_NAME`, `CLAUDE_CODE_SESSION_ID`, `FLUME_URL`, ...). So
  context reading and liveness work through their real paths.
- The transcript format is Claude Code's own and not documented. The stand-in fixes our assumption
  about it, and the tests with Claude are the check that real Claude still matches it.
- **Back doors for tests** are `FLUME_TEST_*` environment variables, documented in one test doc.
  They are never CLI options and never shown in help (P5, and so no agent can use one to get past
  a rule). `FLUME_TEST_CLI_VERSION` and `FLUME_TEST_PUSH_*` already follow this.

### tmux

Agent management (start, stop, restart, typing into panes) needs tmux; tracking does not.

- A test that needs tmux gets a private tmux server: the run sets its own `TMUX_TMPDIR` and unsets
  `TMUX`, so it never touches the human's sessions. This works headless, in CI too.
- A setup with no tmux on PATH is a test of its own (P4): tracking, tasks and the CLI still work,
  and management fails with a clear message.
- No fake tmux: it would test the fake, not flume.

### Isolation

Each run has its own temp folder, daemon port, tmux server and `CLAUDE_CONFIG_DIR`. It never
touches the human's workspaces, daemons, tmux sessions or `~/.claude`.

---

## Intent

None yet: this is research. The build tickets that follow carry the intent.

---

## Discussion (for reference, not authoritative)

The human, 2026-12-09, verbatim: "I'm looking for an evaluation setup where it just doesn't need
to run in every landing or anything, but we have an evaluation suite that we can run. It does set
up some Flume projects and runs through prompting agents in some cases. I'd like it to observe what
the agents do."

"I don't know how to build this thing, frankly, exactly, but what I'd like it to do is create a
fresh, temporary folder somewhere, set up a Flume workspace, give it some Git repos (just local
only), and then run a few agents and have them do something."

"I don't want this to run all the time. It would have to be on demand only because it would take a
lot of time and resources. I'd like us to start at least discussing, with a ticket, what that
would look like and how we can build it."

The human, 2026-12-13 (to advisor evalutions, verbatim): "I want to describe, and document
evaluations following chad fowler regenerative software guidance; we may call these "acceptance
tests" here; I want them to be optional but runnable at any time. Some are with-claude some
without."

"With Claude single project acceptance test

1. Create a new single proejct setup and run flume serve then prompt claude to make some change and
use flume and observe issues; use the JSON stream claude abailities similar to bridle for
interacting with claude session
2. Same for workspace setup
3-4. Also have a version that starts from a fixed working project and workspace and also does some
tasks"

Advisor's note, 2026-12-13: docs/design/regenerative.md already uses "acceptance test" for the
outside-seen checks every ticket carries, which become scenarios in design/specs/ with tests run by
`npm run check`. These runs are the same idea at a larger scale but are run by hand, not on every
check. The design should say how the two relate (one term with two kinds, or a separate name for
these runs). Open: what the "without Claude" runs are (assumed: scripted runs of the same setups
that drive the flume CLI and daemon directly, with no agent).

The human, 2026-12-13, on when tests run (verbatim): "let's allow a category for them to say when
to run. at a minimum something like (model on pre-commit kind of idea IMO)

- adhoc/manual (never auto-run)
- every commit (like a unit test)
- before opening a PR or merging
- after merging?? not sure this is unique
- in CI (github actions for now)

Am I missing a state?" The advisor suggested adding `release` and `scheduled`, dropping "after
merging" and treating CI as where a stage runs, not a stage.

The human, 2026-12-13, on runs without Claude (verbatim): "runs without Claude simply skip the
claude steps and execute flume from a context that LOOKS LIKE CLAUDE, so we setup env vars and
things; and/or we add some back door options for tests such as a way to set agent contents, etc.
Some tests will actually require tmux, I realize, so we need to discuss that and if we can have a
tmux-less option for acceptance tests"

The human, 2026-12-13: "we need a way to get the context reading and liveness to work correctly
without claude running". The advisor proposed the stand-in `claude` (now in the Design).

The human, 2026-12-13: "yes, agree on a tools list for every test; this would include
browser/playwright as well"

The human, 2026-12-13 (verbatim): "release means CI right? and scheduled would be a CRON? So we
could run weekly/daily?"

Advisor's answer, 2026-12-13: not today. flume has no CI yet (no `.github/`), and a release is
not a separate event: the manager runs `just release` locally right after every landing (docs/release.md),
and no tags are cut. So `release` is the same moment as `merge` for now; the advisor suggested
dropping it until releases are batched or tagged (YAGNI). `scheduled` is a cron schedule, daily or
weekly: in GitHub Actions (`on: schedule`) for tests without Claude, and on the human's machine
(cron or a bridle schedule) for tests with Claude, which need a Claude login and cost real usage.

The human, 2026-12-13 (verbatim): "something else to consider - major releases / significant
releases should opt-in to running them". So `release` stays as a stage, run by opt-in on
significant releases, not on every landing.

The human, 2026-12-13 (verbatim): "so, on a task, the task can specify somehow that it overrides
these settings and requires a particular run of acceptance tests (all of them or a subset) - this
can be a separate ticket to work on later but it's important for flume IMO;

I guess; hmmm... yeah flume doesn't have a lot of these concepts I was thinking of bridle how it
works more; so, this is something longer term.

Let's split this work up I think; I got ahead of myself.

There are several things here:

1. build some accpetance tests for flume now, on bridle
2. build the flume solution for acceptance tests ON FLUME itself (separate work)"

So this ticket is item 1: the tests and a runner for them, run by hand, from cron, or from CI once
there is one. A task requiring a run, and stages built into flume's workflow, are fl-ytzp. Which
stages are wired up here (beyond running by hand) is for the design.

## Questions for the design (open)

- Which stages this ticket wires up now, beyond running by hand (e.g. `commit` tests in
  `npm run check`, `scheduled` from cron), and which wait for fl-ytzp.
- `release` opt-in: who opts in (the human only, or the manager on a MAJOR bump, or before 1.0 a
  MINOR one) and how (a word on the ticket, an option to `just release`)?
- Tests with Claude in CI: never (local only), or with an API key and a spend cap?

- What is a test, as a file? Likely one file per test holding its stage, tools, setup, the
  agents and their prompts (or the stand-in's script), and what to check afterwards. Plain files,
  so P6 holds.
- Where tests live and how they relate to the scenarios in design/specs/ that `npm run check`
  already runs: one term with these as a second kind, or `commit`-stage tests that are those
  scenarios.
- What is observed: the flume task files and their git history, the daemon's events, each agent's
  JSON stream, the CLI calls agents made (and their errors), the final state of each repo.
- What "pass" means: hard checks on the end state versus a report a human or a judge model reads.
  Agents are not deterministic, so likely a report plus a few hard checks for tests with Claude.
- Cost and limits: caps on turns, time and spend per run; a way to run one test.
- Where results go: a run folder kept after the run (not in the repo), with a summary.
- How the fixed project and workspace are kept and refreshed when flume's formats change (rule
  migrate-at-once).
