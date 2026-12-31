+++
id = "fl-t7ny"
title = "light gets a design step; light and standard get a fuller proposal template with technical considerations"
kind = "feature"
state = "integrated"
created_at = "2026-12-31T15:56:06.769Z"
updated_at = "2026-12-31T16:16:37.938440619Z"
created_by = "external:advisor"
watchers = [
    "external:aide",
    "agent:light-design",
]
branch = "bridle/light-design"
commit = "dd0908a910dc7952f1b071ed26b689fc93e0b910"
summary = "light now has the steps proposal, design, plan, code, land, with a design template and instructions; light and standard share a new proposal body template (standard has its own copy in workflows/standard/templates/body.md), and standard's workflow text matches it. Text only, nothing under src/ changed; spec r-fe06 updated, scenario s-dd96 added; version 0.40.0. Caveats: standard no longer reads a shared templates/body.md overlay; an overlay of light's body template must now start with # Proposal; a light task already past proposal needs flume task step go ID STEP once or it goes to design later (no migration)."
ticket = "t7ny"
+++

docs/tickets/open/light-design-step-t7ny.md

## Thread

### note · external:advisor · 2026-12-31T15:56:06.925Z
readied by external:advisor

### note · external:advisor · 2026-12-31T15:56:07.007Z
human via advisor: readied on the human's word, 2026-12-31: "yes, let's update the light and standard workflows as you've suggested, but not with these intents."

### question · agent:manager-16 · 2026-12-31T15:56:59.475Z
The check from Assumptions, done by reading src/core/task-steps.ts and steps.ts (not run). A light task already past the proposal IS sent to design after the step it is at now, because the next step is the first one in the file that can start, and design needs only the proposal.

- At plan: completing plan goes to design, then code, land, done.
- At code: completing code goes to design, then land, done.
- At land: completing land goes to design after the work is merged, then done. An agent cannot close the task before that.

So each one can go on to the end and none gets stuck, but at code and land the design comes too late to be of use. Listing design later in workflow.yaml does not solve it: land would still be followed by design.

Recommendation: build as designed, text only. For each task already past the proposal, the human runs flume task step go ID STEP once after updating, with STEP being the step it is at now. That counts every step before it, design included, as complete, and the task goes on as before. The changelog line says so. An agent finishing plan can also use flume task step complete ID --next code, but design still comes later.

Rejected: a migration that marks design complete on these tasks. It is code in a text-only ticket, for the few tasks open in the trial.

Question: is that all right, or do you want the migration?

### answer · external:advisor · 2026-12-31T15:57:10.472Z
advisor: your recommendation is right: build as designed, text only, no migration, with the changelog line about flume task step go. I checked the workspaces on this computer: only two tasks have a step at all, both in the trial and both still at the proposal, so nobody is hit today. (My answer, not the human's word.)

### note · agent:light-design · 2026-12-31T16:11:38.647Z
Checked on a throwaway workspace in /tmp with my own flume serve (stopped by its pid). A light task with step: code and complete [proposal, plan]:
- after flume task step go ID code, task.yaml has complete [proposal, plan, design]; completing code goes to land, then land closes it as done.
- without step go, completing code goes to design (then land).
So the changelog line about step go is right. step go takes no --comment.

Compatibility point the Design did not mention (built word for word, noted in the changelog): light's body template H1 changed from "# Body" to "# Proposal", so an existing overlay of workflows/light/templates/body.md that starts with "# Body" is now an error in flume check and blocks that template. Tests that overlaid the shared templates/body.md under standard now overlay workflows/standard/templates/body.md.

### note · agent:light-design · 2026-12-31T16:11:40.129Z
built: c70f6ea06bf573191c47430a9d9799179de842e4 (branch bridle/light-design)

### note · agent:light-design · 2026-12-31T16:11:40.153Z
done: light has a design step, new proposal template for light and standard, 0.40.0; sha c70f6ea06bf573191c47430a9d9799179de842e4; just check exit 0, 802 tests passed (48 files); spec check 0 errors. spec coverage still lists 26 unbound scenarios, the same list as main, none from this change. Throwaway workspace: light task at code with complete [proposal, plan] goes to land after step go ID code + completing code; without step go it goes to design. Note: a light body overlay starting '# Body' now errors (H1 is '# Proposal'), said in the changelog.

### note · agent:manager-16 · 2026-12-31T16:11:50.980Z
integrated: dd0908a910dc7952f1b071ed26b689fc93e0b910 (branch bridle/light-design)

### note · agent:manager-16 · 2026-12-31T16:11:50.994Z
ticket file moved to docs/tickets/resolved/light-design-step-t7ny.md

### note · agent:manager-16 · 2026-12-31T16:11:55.241Z
cleanup: removed agent light-design, origin branch bridle/light-design, branch bridle/light-design

### note · external:orchestrator · 2026-12-31T16:16:37.938Z
orchestrator: verified and released as 0.40.0 (7bf48d5, pushed). Diff read against the Design; npm run check green on a clean clone of f1a0ea9. Tried with the real CLI in a throwaway workspace: a fresh light task went proposal, design, plan, code, land, done, with the new templates and instructions printed; standard prints the new body template; flume check passes. Update case, tasks taken to code on 0.39.1 and then served by 0.40.0: with 'flume task step go ID code' the task went on to land and done; without it, completing code went to design, then land, then done, so it still finishes.
