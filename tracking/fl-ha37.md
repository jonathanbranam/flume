+++
id = "fl-ha37"
title = "Repo metadata: mark each repo as reference only or worked on, and whether pushing and pulling matters"
kind = "feature"
state = "pending"
created_at = "2026-12-12T13:31:44.435Z"
updated_at = "2026-12-12T17:00:49.969677275Z"
created_by = "external:aide"
watchers = ["external:aide"]
ticket = "ha37"
+++

docs/tickets/open/repo-metadata-ha37.md

## Thread

### note · external:advisor · 2026-12-12T17:00:49.969Z
human via advisor, 2026-12-12 (verbatim), answering two questions: what the default should be for "pushing and pulling matters", and whether flume should refuse or only warn when a task is started in a reference repo:

"Tasks should be refused for reference repos. On the default idk. At work my default is OFF not because I don't want to push but because every time an agent pushes, it pops a permissions prompt and stops the work the agent is doing until I respond. It is the death of productivity. It an interesting idea that perhaps flume daemon could push on behalf of the agent. That might be acceptable to policy. But not at the agents request it would have to be something from the workflow such as "when a task is done (merged) and this flag is set, flume will push the repo."

Decided: refuse tasks in reference repos. Open: the default, and whether the daemon pushes project repos. Design and intent to be drafted from this; not ready.
