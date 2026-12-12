# What flume adopts from Regenerative Software

Status: approved by the human, 2026-12-12.

How flume's own development uses the seven primitives in Chad Fowler's *Regenerative Software*, and
the words we use for them. His concepts in his own terms are in
[the reference page](../research/regenerative-software.md).

## Summary

| Fowler's term | Our term | Now? | Where it lives |
|---|---|---|---|
| Intent | intent | yes | `docs/intent/` |
| Compilation | **architecture** | next | `docs/architecture.md`, to be written |
| Evaluations | **acceptance tests** | yes | the ticket; then scenarios in `design/specs/` and their tests |
| Provenance | provenance | yes | `docs/provenance/` |
| Deletion | deletion test | later | one trial on one small part |

Fowler's other two, pace and compaction, are left out: we have not settled our own words for them.

## Adopted now

**Intent, provenance and acceptance tests.** Written in the ticket with the human before a worker sees
it. When the ticket is completed, its intent and provenance are copied to `docs/`. How: rule intent-as-we-build (fl-9v4u).

**Acceptance tests**: our word for evaluations, from Dave Farley. "Evaluations" already means
something else in work with AI agents: running the same prompt many times and scoring the answers.
An acceptance test:

- says what flume does, never how, in the words of someone using it;
- uses only what can be seen from outside: commands and their output, files, the API, the UI;
- would still pass, unchanged, against a flume rewritten in another language.

Tests of internals are useful, but they are not acceptance tests and do not survive a rewrite. In
flume an acceptance test starts as plain text in the ticket and becomes a scenario in
`design/specs/` with a test bound to it (rules specs-for-every-surface and
specs-implementation-agnostic).

## Adopted next

**Architecture.** Intent says what flume must do and why; the architecture says what shape any
implementation must have. Without it, each worker infers the shape from the code it happens to
read.

- **The word**: we say architecture, not compilation. Compilation is an analogy that has to be
  explained each time.
- **One short page**, `docs/architecture.md`, which holds:
  - the parts of flume and what each one owns;
  - how the parts communicate;
  - which parts are meant to stay fixed and which are free to change;
  - the limits of the environments flume runs in.
- **Intent is the same in every environment; the architecture may differ per environment.**
- **The human approves it.** A ticket that changes the architecture says so and waits for the
  human's word, as for intent.
- It gathers what is already decided (the stack and daemon pages here, and the project rules).
  New decisions it turns up go to the human.

## Later

**Deletion test.** The specs already say only what can be seen from outside, so that a second
implementation could be checked against them (P7). We have not tested that. Once the architecture
page exists: give a fresh agent the specs, intent and architecture for one small part, have it
rebuild that part without the old code, and treat each failure as a gap in what we wrote down.

## How this was decided

The human, 2026-12-12 (to the advisor, verbatim), after the advisor's assessment of the seven
(architecture next; the deletion test tried once, later):
"I agree with your assessment here" and "yes, i agree that architecture is a better word IMO than
compilation and it's the most interesting one".

On acceptance tests, the human, the same day: "I do prefer acceptance tests, I think, over
evaluations. [...] I think David Farley has me convinced. We do need to be clear about what
acceptance tests are and that they should be as system-agnostic as possible."

On what to leave out, the human, the same day: "For our terms that map to Fowler's terms, just remove
the ones we haven't really decided." And: "I'm not a big fan of the term "pace." I wouldn't use that
here. "Deletion test" seems fine to me. "Compaction," I think, is weird too. I really think there's a
better term that we can find than "compaction.""
