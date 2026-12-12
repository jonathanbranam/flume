# Regenerative Software: Chad Fowler's seven primitives

Flume's own copy of the seven primitives from Chad Fowler's book, so flume work can point at
them. We update this copy as we learn more. Related: fl-xp8s (principles), fl-4k35.

This page is reference only, in Fowler's terms. What flume adopts, and the words we use for it:
[regenerative.md](../design/regenerative.md).

## Source

Chad Fowler, *Regenerative Software*, O'Reilly, ch. 3 "The Seven Primitives". This is an
O'Reilly Rough Cut (early release; no page numbers; the text may change before publication).
The text was copied by the human from the rough cut on 2026-11-22 and recorded in the notes
project at `project/agentic-dev/Regenerative Software.md`. Fowler calls them "primitives", not
"principles".

## Fowler's wording

> The following seven primitives represent the types of system knowledge that have to survive
> implementation replacement.
>
> **Intent** captures what the system must do and why.
>
> **Compilation** is the architecture that generated code compiles into: boundaries, ownership,
> communication primitives, runtime choices, framework constraints, and operational constraints,
> specified mostly by humans so generated code doesn't have to figure them out.
>
> **Evaluations** define executable ways to determine whether behavior survived replacement (or
> even initial generation).
>
> **Provenance** preserves the lineage of decisions, constraints, incidents, rejected
> alternatives, and generated artifacts.
>
> **Pace** matches replacement velocity to architectural position.
>
> **Deletion** makes it safe to remove or replace components without breaking hidden
> dependencies.
>
> **Compaction** keeps regeneration from accumulating complexity.
>
> Each primitive exists because replacement destroys something unless that thing has been
> preserved somewhere else. Intent preserves purpose; compilation, architectural shape;
> evaluations, behavioral truth; provenance, reasoning; pace, stability; deletion, safety;
> compaction, comprehensibility. They form a loop.

(Bold on the names is ours, for scanning; the words are Fowler's.)

## Writing good intent

Fowler's wording, ch. 3:

> Good intent usually has three parts:
> 1. Scope: where the requirement applies
> 2. Invariant: what must remain true
> 3. Reason: why the invariant matters

## Overview

A summary in our words; text in quotation marks is Fowler's, from the posts listed at the end.

**The main idea.** AI makes code cheap to write, so code is disposable. What lasts is the knowledge
needed to write it again and to tell whether the result is right. "The problem is no longer
producing code. The problem is replacing it safely." The unit to regenerate is a component, not a
whole application.

| Primitive | Preserves | The question it answers |
|---|---|---|
| Intent | purpose | What must the system do, and why? |
| Compilation | architectural shape | What structure must any implementation fit into? |
| Evaluations | behavioral truth | How do we know a new implementation behaves correctly? |
| Provenance | reasoning | How did we get here, and what did we reject? |
| Pace | stability | How often should this part change? |
| Deletion | safety | Can this part be removed or replaced without surprises? |
| Compaction | comprehensibility | Is the system still small enough to understand? |

### Intent

What the system must do and why, stated so that it outlives any implementation. Good intent has a
scope, an invariant and a reason (above).

### Compilation

The name is an analogy. Many programming languages compile to one processor instruction set, so
programs can change while the machine stays the same. In the same way, many implementations can
"compile to" one system architecture: "the architecture becomes the compilation target. Code
becomes a build artifact produced to satisfy architectural constraints."

A framework is not an architecture. It does not say how components communicate, who owns data,
how behavior is verified or how a part is replaced. Four constraints make replacement safe:

1. **Communication**: a small number of predictable ways for components to interact.
2. **Data ownership**: one component alone may change each set of data.
3. **Grain**: components small enough to replace safely, large enough to avoid coordination
   overhead. A natural seam is where a part owns its data and can be verified on its own.
4. **Evaluation surfaces**: places where behavior can be checked independently of the code.

### Evaluations

Runnable checks at the boundary of a component (inputs, outputs, contracts, invariants) that any
implementation must pass. Tests of internals die with the code; boundary tests survive it.

### Provenance

The record of decisions, constraints, incidents and rejected alternatives. Fowler also includes
the lineage of generated code: which specification and which evaluations produced it, and what
triggered it. "It captures causation, not sequence."

### Pace

Parts of a system should change at different speeds (from Stewart Brand's pace layers). Fast parts,
such as UI and glue, can be regenerated often. Slow parts, such as protocols, data models and
security boundaries, change rarely and with care. To place a part, follow its blast radius, its
recovery time and its dependencies. "Regeneration frequency should match layer pace."

### Deletion

The deletion test: "If I deleted this codebase and regenerated it from scratch, what would I rely
on to decide whether the result was correct?" If the answer is the old code, the knowledge is in
the wrong place. The test is a diagnostic, not a recommendation to delete.

### Compaction

Keeps repeated regeneration from piling up complexity. Our sources have only the one-line
definition above; we have not read the book's chapter on it.

## The earlier, shorter list

His blog series "The Phoenix Architecture" had four primitives: specification, evaluation, context
boundary and provenance. In the book, specification became intent and context boundary grew into
compilation; pace, deletion and compaction are new. (This mapping is our reading.)

## Sources for the overview

All at https://chadfowler.com/regenerative-software/:

- Compile to Architecture, 2026-03-06 (3mgfsrk75ac2l)
- The Phoenix Primitives, 2026-04-13 (3mjfruwwuck2d)
- Pace Layers and AI Integration, 2025-12-23 (3maob46kbz22v)
- Through the notes project, not read directly: Evaluations Are the Real Codebase, 2025-12-29
  (3mb526js42k26); The Deletion Test, 2026-01-24 (3md5ftetaes2e)
