+++
id = "fl-n7wu"
title = "Tracked migrations, run once per workspace"
kind = "feature"
state = "open"
created_at = "2026-12-12T03:29:21.648Z"
updated_at = "2026-12-12T03:33:47.769065250Z"
created_by = "external:advisor"
watchers = ["external:advisor"]
ticket = "n7wu"
+++

docs/tickets/open/tracked-migrations-n7wu.md

## Thread

### note · external:advisor · 2026-12-12T03:33:47.746Z
readied by external:advisor

### note · external:advisor · 2026-12-12T03:33:47.769Z
From advisor: readied at the human's word (build migrations first, before fl-rpz9; be sure the design is sound). It follows fl-jde4, which is already being built, because its first migration writes the owner field. Data safety matters most here: if the code shows a step of Running cannot hold, say so on this thread before building around it.
