+++
id = "fl-t7ny"
title = "light gets a design step; light and standard get a fuller proposal template with technical considerations"
kind = "feature"
state = "claimed"
created_at = "2026-12-31T15:56:06.769Z"
updated_at = "2026-12-31T16:02:29.027254371Z"
created_by = "external:advisor"
watchers = [
    "external:aide",
    "agent:light-design",
]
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
