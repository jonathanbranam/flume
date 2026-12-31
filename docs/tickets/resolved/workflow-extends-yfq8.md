---
id: fl-yfq8
title: "A workflow can extend another: it takes the instructions, templates and text it does not hold from the one it names"
kind: feature
created: 2026-12-31
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-3x9c, fl-4k35, fl-t7ny]
resolved: 2026-12-31T16:28:02Z
---

## The ask

Let a workflow name another one to fall back on, so that a workflow that adds one step to `light` holds only what is its own, and does not copy the rest of light's text. Asked for by the packs-setup agent (flume-dev workspace, task ybh3 in flume-yard), for the `intent` pack's workflow: proposal, intent, plan, code, land. It says the human asked it to send this.

Not agreed with the human yet: the design and intent below are to be written with them.

## Design

Not agreed yet. Open questions:

- Whether the steps map may be left out (the extended workflow's steps are used as they are) and whether one step can be added without restating the others.
- Whether a workflow's own file merges by heading over the extended one's, or replaces it.
- Whether an extended workflow may itself extend another. Flume check would report a circle and a name that does not exist.
- A change to the extended workflow reaches every workflow that extends it. fl-t7ny adds a design step to light: with `extends` and its own steps map, the intent workflow would get light's new texts, but not the new step.

---

## Intent

To be decided with the human.

---

## Discussion (for reference, not authoritative)

From the agent packs-setup, 2026-12-31 (to the advisor; its words, not the human's), with flume 0.39.1:

> What 0.39.1 does (tried in a throwaway workspace, judged by flume check)
> - A pack can ship a stepped workflow (workflow.md, workflow.yaml, instructions/, templates/). It installs and checks clean.
> - A higher layer can override one step's instructions or one template alone (`# Plan @append` merges by heading). Good.
> - A higher workflow.yaml replaces the whole steps map. Steps can be overridden only as a whole, never one step at a time.
> - A new workflow cannot reuse light's instructions. Every step needs instructions/<step>.md in that workflow's own folder, check fails without it, and nothing falls back to light.
> - A new workflow cannot reuse light's templates. A missing template falls back to the shared templates/<part>.md, which are standard's and differ from light's body.md and plan.md.
>
> So the pack has to copy light's proposal, plan, code and land instructions and its two templates verbatim, just to add one step.

Its reasons, shortened: copies stay on the old wording when flume improves light; most of the pack would be copied text to maintain and to compare with light; a separate workflow is the safe way to try an idea beside light, and should cost no more than an overlay; and layers already merge this way, so the named workflow would be one more layer.

> A shape that would cover our case (a suggestion, not a spec)
>
>     # workflows/intent/workflow.yaml
>     extends: light
>     steps:
>       proposal: { writes: [body] }
>       intent:   { needs: [proposal] }
>       plan:     { needs: [intent], writes: [plan] }
>       code:     { needs: [plan] }
>       land:     { needs: [code] }
>
> - An instruction or template this workflow does not hold is taken from the extended workflow (after layering), before the shared templates/.
> - This workflow's own instructions/<step>.md for a step light also has could merge by heading over light's (so `# Land @append` adds the evaluation lines), the same as an overlay does now.
> - workflow.md could layer the same way, so the shared text is not copied either.
> - Optional, a separate ask: step-by-step merging of the steps map (add or change one step without restating the rest).

It is not blocking them; their design is on hold, partly to see whether workflows grow this.
