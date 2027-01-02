# Workflow

A task records who holds it and is made of parts, one of which may be a plan that flume feeds to an agent one group at a time. This spec covers the task fields owner, assignee, asked_for and agent and the commands that change them (assign, claim, ask, return), the parts and their templates, the plan and the guides its groups name, and the history of changes. The steps a workflow declares are in the layers spec. Tickets: fl-fu3v, fl-eg2q, fl-4tx8, fl-94yx, fl-jde4.

Assumptions (recorded on fl-fu3v, widened by fl-6hkt): an agent is a command run with AGENT_NAME set, or run under Claude Code (CLAUDECODE set) without it; the human is a command run with neither; flume task assign with no name and no AGENT_NAME is a usage error (exit 2). (Recorded on fl-94yx): a part name is a plain name; templates are asked for by part name alone; a task made by an earlier version keeps the fields flume no longer uses.

## Requirements

### Requirement: A task has an assignee and an agent  {#r-47db}
A task's task.yaml MAY hold assignee (an agent name or human) and agent (an agent name), a new task holding neither, and flume task show SHALL print those it holds.

#### Scenario: A new task has no holder  {#s-c12c}
*Verification*: **executable**
- **GIVEN** a project with no tasks
- **WHEN** a task is created
- **THEN** its task.yaml has no assignee, no agent and no phase

### Requirement: Assign sets the assignee and the agent  {#r-fe5b}
When flume task assign ID NAME is run, flume SHALL set owner and assignee to NAME, clear asked_for, and set agent to NAME as well unless NAME is human; when NAME is left out it SHALL use the value of AGENT_NAME, and when that is not set either it SHALL exit with code 2 with a message saying AGENT_NAME is not set and that the agent should be launched with flume agent (also when CLAUDECODE is set).

#### Scenario: Assign to an agent, then to the human  {#s-8367}
*Verification*: **executable**
- **GIVEN** an open task
- **WHEN** it is assigned to scout, and then to human
- **THEN** after the first step assignee and agent are scout, and after the second assignee is human and agent is still scout

#### Scenario: Assign with no name uses AGENT_NAME  {#s-2bb8}
*Verification*: **executable**
- **GIVEN** an open task and AGENT_NAME set to scout
- **WHEN** flume task assign is run with the task ID and no name
- **THEN** assignee and agent are scout

#### Scenario: Assign with no name and no AGENT_NAME  {#s-6f57}
*Verification*: **executable**
- **GIVEN** an open task and AGENT_NAME not set
- **WHEN** flume task assign is run with the task ID and no name
- **THEN** the exit code is 2 and the task is unchanged

### Requirement: An agent needs force to take a held task  {#r-02d4}
When an agent (AGENT_NAME set, or CLAUDECODE set without it) assigns a task whose assignee is someone else, flume SHALL, without --force, change nothing, exit with code 1 and say who holds the task and that --force takes it over; with --force it SHALL assign it. Assigning a task that is not lent to its current holder SHALL succeed and change nothing (a lent task: r-54bb). The human (neither set) SHALL never need --force.

#### Scenario: Refused without force  {#s-55e0}
*Verification*: **executable**
- **GIVEN** a task assigned to scout and AGENT_NAME set to rook
- **WHEN** flume task assign is run with the task ID and no name
- **THEN** the exit code is 1, standard error names scout and --force, and the assignee is still scout

#### Scenario: Force takes it over  {#s-35b3}
*Verification*: **executable**
- **GIVEN** a task assigned to scout and AGENT_NAME set to rook
- **WHEN** flume task assign is run with the task ID and --force
- **THEN** the exit code is 0 and assignee and agent are rook

#### Scenario: The human re-assigns freely, the holder re-assigns to itself  {#s-56c8}
*Verification*: **executable**
- **GIVEN** a task assigned to scout
- **WHEN** the human assigns it to rook without AGENT_NAME, and rook then assigns it to rook
- **THEN** both exit with code 0 and the assignee is rook

### Requirement: An unnamed Claude Code agent is never the human  {#r-c7d0}
Flume SHALL decide who runs a command in this order: the value of AGENT_NAME when set; else, when CLAUDECODE is set, the unnamed agent agent-<first 8 characters of CLAUDE_CODE_SESSION_ID> (agent-unknown when that is not set); else human. Flume SHALL use that actor, and never human for an agent, for the author of task comments, the actor of assign and claim (so an unnamed agent needs --force like a named one), the by of task history, and the X-Flume-Agent header sent to the daemon.

#### Scenario: An unnamed agent acts under its own name  {#s-b38b}
*Verification*: **executable**
- **GIVEN** a task assigned to scout, CLAUDECODE set, CLAUDE_CODE_SESSION_ID set to abcdef0123456789 and AGENT_NAME not set
- **WHEN** flume task claim is run, then flume task assign to rook with and without --force, then a comment is added and, with no session id, a plan is written
- **THEN** claim exits 2 mentioning AGENT_NAME, assign without --force exits 1 naming --force, with --force exits 0, the comment is headed agent-abcdef01, and history shows by agent-abcdef01 for the comment and agent-unknown for the write made without a session id

### Requirement: Claim is assign to yourself  {#r-5dfb}
When flume task claim ID [--force] is run, flume SHALL behave exactly as flume task assign ID [--force] with no name: the same checks, messages and exit codes; on success without --json neither command SHALL print anything on standard output but the workflow and step of a task taken for yourself (r-fbea).

#### Scenario: Claim behaves like assign  {#s-418e}
*Verification*: **executable**
- **GIVEN** a task assigned to scout and AGENT_NAME set to rook
- **WHEN** flume task claim is run, and then flume task claim --force
- **THEN** the first exits 1 with a message naming scout and --force, the second exits 0, and the assignee is rook

#### Scenario: Claim only claims  {#s-f13a}
*Verification*: **executable**
- **GIVEN** a running daemon and a new task, and an agent scout (AGENT_NAME set)
- **WHEN** scout runs flume task claim
- **THEN** the exit code is 0, the workflow and what flume task step prints after it are all that is printed, and the history gains one assign line only

### Requirement: Claim and assign warn about open blockers  {#r-289a}
When flume task claim or flume task assign succeeds on a task whose blocked_by lists one or more open tasks, flume SHALL print on standard error one line, "warning: ID is blocked by open tasks: IDS; finish them before starting on it" ("open task" and "finish it" for one), IDS being the open blockers only, separated by a comma and a space, and SHALL still make the assignment, exit with code 0, leave blocked_by unchanged and print on standard output what it prints without the warning; flume task --help, flume help tasks and flume help usage SHALL say that claim and assign warn about open blockers and do not stop the claim. Ticket: fl-rb2j.

#### Scenario: An open blocker warns  {#s-1cf2}
*Verification*: **executable**
- **GIVEN** an open task A and an open task B with blocked_by A
- **WHEN** flume task claim is run with B's ID, and then flume task assign with B's ID and the name rook and --force
- **THEN** each exits with code 0, standard error holds one warning line saying B is blocked by the open task A, standard output is what each prints without the warning, and B is held as asked with A still in blocked_by

#### Scenario: Only resolved blockers say nothing  {#s-2b7e}
*Verification*: **executable**
- **GIVEN** a resolved task A and an open task B with blocked_by A
- **WHEN** flume task claim is run with B's ID
- **THEN** it exits with code 0 and prints nothing on standard error, and B still lists A

#### Scenario: No blockers say nothing  {#s-342a}
*Verification*: **executable**
- **GIVEN** an open task with no blocked_by
- **WHEN** flume task claim is run with its ID
- **THEN** it exits with code 0 and prints nothing on standard error

#### Scenario: Only the open blockers are named  {#s-09f3}
*Verification*: **executable**
- **GIVEN** a resolved task A, open tasks B and C, and an open task D with blocked_by A, B and C
- **WHEN** flume task claim is run with D's ID
- **THEN** standard error holds one warning line naming B and C as open tasks and not A

#### Scenario: JSON output is not changed by the warning  {#s-cb7d}
*Verification*: **executable**
- **GIVEN** an open task A and an open task B with blocked_by A
- **WHEN** flume task claim is run with B's ID and --json
- **THEN** standard output is only the JSON object that flume task show --json then prints for B, and the warning is on standard error

### Requirement: A task has an owner and can be lent  {#r-7af4}
A task SHALL have an owner (who is responsible for it) and an assignee (who has it now), usually the same name: assign, claim, task new --assignee and agent start --task SHALL make the name both and end a loan; ask SHALL lend the task, so that the assignee is the one asked and the owner stays, and asked_for (what the assignee is asked to give) is set; a task is lent exactly when asked_for is set; when a loan ends, however it ends, asked_for and every other field of the request (r-6400) SHALL be removed together; owner SHALL be only what the owner field says (an assignee with no owner and no asked_for is an older form, which the migration task-owner brings up to date); and a task lent while it has no owner SHALL stay without one until an agent sends it back. Sending a task back can also set the owner, or the owner and the assignee (r-895f). Ticket: fl-jde4.

#### Scenario: Assign and claim make the name owner and assignee  {#s-d99e}
*Verification*: **executable**
- **GIVEN** a running daemon and a new task, and an agent scout (AGENT_NAME set)
- **WHEN** scout runs flume task claim, and then the human assigns the task to human
- **THEN** after the claim owner, assignee and agent are scout, after the assign owner and assignee are human and agent is still scout, and asked_for is empty both times

### Requirement: Ask lends a task  {#r-6400}
When flume task ask ID NAME --for WHAT [DETAILS] is run, with --document NAME and --heading TEXT (which may be given again) or with --standalone as the request needs, flume SHALL make NAME the assignee, keep the owner, set asked_for to WHAT, add DETAILS (when given) as a comment, append an ask line and then, for a comment, a comment line to the task's history, and make all of it one commit; an agent SHALL be refused, with exit code 1, a message naming the reason and no change at all (no task file, history line or commit), when the task is lent (whoever has it cannot lend it on: the message names flume task return, with --consent when the task is lent to the human), when the task has an owner who is not that agent, or when NAME is the agent itself (the owner asking itself included; the message names flume task claim); an agent MAY ask for a task that has no owner; the human SHALL never be refused for who holds the task, and may lend a lent task again, which keeps the owner. A name SHALL follow the name rule of assign. WHAT SHALL be required, trimmed, on one line and at most 40 characters; the help and the agents' text list the common words input, decision, review, validation and action, and say that any other short text is accepted; a pick between options is input, and decision a go or no-go.

Flume SHALL record the request in task.yaml: who asked (asked_by, an agent's name or human), when (asked_at, UTC), DETAILS as given (asked_question), and, when a document is named, its name (asked_document), the headings as they stand in it (asked_headings) and the SHA-256 of its file (asked_sha256). When a document is named, the comment SHALL begin with a line by flume, "Asked NAME for WHAT, about DOCUMENT." or, with headings, "Asked NAME for WHAT, about DOCUMENT: "ONE", "TWO" and "THREE".", then an empty line and DETAILS (the line alone without DETAILS).

An agent that asks human SHALL be refused, as above, when it gives neither a document nor --standalone, and when it gives no DETAILS or blank ones; the human, and an agent that asks an agent, may leave all of them out. Whoever asks SHALL be refused, as above, for: a document the task does not have (the message names those it has); comments as the document (the message says to put what matters in the question); a heading the document does not have (the message lists its headings), where upper and lower case and spaces at the ends do not matter and a line in a code block is no heading; and a heading that stands in the document more than once (the message says to name the one above it). Ticket: fl-jde4, 64pz.

*Intent*: i-5f01

#### Scenario: An agent lends a task to another agent and gets it back  {#s-479f}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout
- **WHEN** scout asks rook for review with the details "the plan, please", and then rook returns it with the result "two findings"
- **THEN** after the ask the assignee is rook, the owner is scout, asked_for is review, the comments hold the details, and the git history gained one commit; after the return the assignee is scout, asked_for is empty, the comments hold the result, and the git history gained one more commit; and the history lines are ask, comment, return and comment in that order

#### Scenario: An agent lends a task to the human and gets it back  {#s-353a}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout
- **WHEN** scout asks human for decision with a question and --standalone, and the human runs flume task return with --answer approved and the result "go"
- **THEN** after the ask the assignee is human, the owner is scout, and flume task list says "human, for decision"; after the return the assignee is scout, the comment of the return is "Approved. Returned to scout. It was lent to the human for decision.", an empty line and "go", and each step was one commit

#### Scenario: A task with no owner is lent to the human  {#s-aabd}
*Verification*: **executable**
- **GIVEN** a running daemon and a task with no assignee
- **WHEN** scout asks human for decision with a question and --standalone, and the human returns it with --answer approved and the result "go"
- **THEN** after the ask the assignee is human and the owner is empty, after the return the task has no assignee and no owner, and scout can then claim it without --force

#### Scenario: Ask refusals change nothing  {#s-0b97}
*Verification*: **executable**
- **GIVEN** a running daemon, a task A owned by scout, a task B owned by scout and lent to rook for review, and a task C owned by rook
- **WHEN** these seven commands are run, each by an agent: (1) rook asks human for input on A, (2) scout asks scout for input on A, (3) scout asks human for review on B, (4) rook asks human for review on B, (5) scout asks the name "two words" for input on A, (6) scout asks rook for input on C, (7) rook asks rook for input on C
- **THEN** every command exits with code 1 and its message names the reason (1: A is owned by scout, 2: flume task claim, 3 and 4: flume task return, 5: the assignee name rule, 6: C is owned by rook, 7: flume task claim), and no task file, history line or commit changes

#### Scenario: The human may lend a lent task again  {#s-5c0c}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout and lent to rook for review
- **WHEN** the human asks human for decision on it
- **THEN** the exit code is 0, the assignee is human, the owner is still scout and asked_for is decision

#### Scenario: The asked-for text has limits  {#s-efc5}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout
- **WHEN** scout asks human, each time with a question and --standalone, for a text of 41 characters, an empty text, a text on two lines, and then a text of 40 characters
- **THEN** the first three exit with code 1 and change nothing, and the last exits with code 0

#### Scenario: A request names a document and headings  {#s-d206}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout with a design that has the headings Decisions and Risks
- **WHEN** scout asks human for decision about design with a question on several lines that holds a colon and a #, and with the headings " decisions " and RISKS, and asks the same on other tasks with one heading and with none
- **THEN** task.yaml holds asked_by scout, the time in UTC, the question unchanged, asked_document design, asked_headings Decisions and Risks as they stand there, and the SHA-256 of the file; each comment is flume's line, with two headings, one or none, an empty line and the question; the ask line of the history holds the document and the headings; and each ask is one commit

#### Scenario: A request that is not clear is refused  {#s-8b8b}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout with a design that has the heading Notes twice and a heading in a code block
- **WHEN** scout asks human for decision about a part the task does not have, about comments, about a heading design does not have, about the one in the code block, about Notes, with neither --document nor --standalone, and with no question or a blank one
- **THEN** every command exits with code 1 and its message says what is missing (the documents of the task, the question, the headings of design, the heading above, the options), and no task file, history line or commit changes

#### Scenario: A question that stands by itself  {#s-8c6d}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout
- **WHEN** scout asks human for action with --standalone and a question
- **THEN** the exit code is 0, the task is lent to human, task.yaml has the question and no asked_document, and the comment is the question alone

#### Scenario: The human and agents among themselves need not say what to look at  {#s-2c0a}
*Verification*: **executable**
- **GIVEN** a running daemon and three tasks owned by scout, one with a design
- **WHEN** the human asks human on the first with nothing but --for, scout asks rook on the second the same way, scout asks rook on the third about its design with no question, and the human then asks about a part that one does not have
- **THEN** the first three exit with code 0, the comment of the third is flume's line alone, and the last exits with code 1

#### Scenario: The fields of a request go when the loan ends  {#s-d766}
*Verification*: **executable**
- **GIVEN** a running daemon and tasks owned by scout, each lent to human with a question, a document and a heading
- **WHEN** one is returned, one assigned by the human, one claimed with --force, one closed, and one lent again by the human with --for alone
- **THEN** the first four have no field whose name starts with asked_, and the last has only those of the new request

#### Scenario: Sending back a task with a request  {#s-6698}
*Verification*: **executable**
- **GIVEN** a running daemon and two tasks owned by scout at their second step, each lent with a question, a document and a heading, one to rook and one to human
- **WHEN** the agent kite sends each back to its first step
- **THEN** the first has no field whose name starts with asked_, and the second has every one of them as it was, asked_by scout included

### Requirement: Return gives a lent task back to its owner  {#r-da49}
When flume task return ID RESULT or flume task return ID --consent TEXT is run, each with --answer ANSWER where approval was asked, flume SHALL make the owner the assignee (and remove the assignee when the task has no owner), end the loan, add a comment, append a return line and then a comment line to the task's history, and make all of it one commit; the caller does not name the owner. An agent MAY return with RESULT only a task that is lent to it. With --consent, which is only for a task lent to the human, any agent MAY return the task for them, and the human may use it too: TEXT is the human's words, and the one who ran the command becomes neither owner nor assignee.

ANSWER SHALL be approved, approved-with-comments or comments (not an approval), and any other word a usage error. It SHALL be required, for the human too, for a request to the human that asks for approval (r-cc79), where the refusal shows the whole command for each of the three; and refused on any other loan. RESULT and TEXT SHALL not be empty, but for the human, who with --answer approved may leave out RESULT.

The comment, by the one who ran the command, SHALL begin with a line by flume, followed by an empty line and RESULT or TEXT when there is one: "Returned to OWNER, with the human's consent. It was lent to the human for WHAT.", where " to OWNER" is left out when the task has no owner, and ", with the human's consent" when it is given with RESULT. An answer given in the web UI has ", by the human in the web UI" in that place. Before it SHALL stand "Approved. ", "Approved with comments. " or "Not approved, comments only. ", by ANSWER, and nothing without one. When the request names a document, the second sentence SHALL end with ", about DOCUMENT" and the headings, in the words of the comment of the ask (r-6400); a third sentence, "The document had changed since it was asked.", SHALL follow when the document is changed or gone, which for an answer given in the web UI ends with "; the human was shown the new text." when they were. For a task lent to an agent the line names that agent in place of "the human". The comment SHALL be RESULT alone when it is given by command with no ANSWER and the request names no document.

The return line of the history SHALL have answer (ANSWER), and document and headings when the request has them, and via, which is "ui", when the answer was given in the web UI.

A return SHALL not be refused because the document changed. Flume SHALL refuse, with exit code 1 and no change at all: an agent that gives no words of the human for a task lent to the human, with a message that shows the command with --consent, and with --answer where that is required; --consent for a task lent to an agent, whoever runs it; RESULT from an agent the task is not lent to; and, for the human too, any task that is not lent. Ticket: fl-jde4, 64pz, ze2a.

*Intent*: i-5f01, i-fce7, i-87c8

#### Scenario: Return refusals change nothing  {#s-32a8}
*Verification*: **executable**
- **GIVEN** a running daemon, a task owned by scout and lent to rook, and a task owned by scout that is not lent
- **WHEN** scout returns the lent task, rook returns it with an empty result, and the human and scout each return the task that is not lent
- **THEN** every command exits with code 1, standard error gives the reason, and no task file, history line or commit changes

#### Scenario: The owner returns it with the human's words  {#s-5141}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout and lent to human for decision
- **WHEN** scout runs flume task return with --answer approved and --consent "yes, go"
- **THEN** the assignee and the owner are scout and asked_for is empty; the task has one new comment, by scout, that is the line "Approved. Returned to scout, with the human's consent. It was lent to the human for decision.", an empty line and "yes, go"; the history gained a return line and then a comment line, both by scout, and the git history one commit

#### Scenario: Another agent returns it  {#s-d958}
*Verification*: **executable**
- **GIVEN** two tasks owned by scout and lent to human for decision
- **WHEN** rook returns the first with --answer approved, --consent and the human's words, and an agent with no name the second
- **THEN** each task's assignee, owner and agent are scout, and the comment and the history lines are by the agent that returned it

#### Scenario: A task with no owner is returned with the human's words  {#s-bd73}
*Verification*: **executable**
- **GIVEN** a task with no owner, lent to human for decision
- **WHEN** rook returns it with --answer approved, --consent and the human's words
- **THEN** the task has no assignee and no owner, and the comment begins with the line "Approved. Returned, with the human's consent. It was lent to the human for decision."

#### Scenario: The human uses --consent  {#s-6ad4}
*Verification*: **executable**
- **GIVEN** two tasks owned by scout and lent to human for decision
- **WHEN** the human returns the first with --answer approved, --consent and a text, and the second with the same and an empty text
- **THEN** the first goes back to scout, with a comment that is flume's line and then the text; the second command exits with code 1, and no task file, history line or commit changes

#### Scenario: An agent without the human's words  {#s-dc0b}
*Verification*: **executable**
- **GIVEN** a task owned by scout and lent to human for decision
- **WHEN** scout and rook each return it with a RESULT, with an empty --consent and with a blank one
- **THEN** every command exits with code 1 and standard error shows flume task return with the task ID, --answer and --consent "TEXT", and no task file, history line or commit changes

#### Scenario: --consent is only for a task lent to the human  {#s-df77}
*Verification*: **executable**
- **GIVEN** a task owned by scout and lent to rook, and a task owned by scout that is not lent
- **WHEN** scout, rook and the human each return both tasks with --consent and a text
- **THEN** every command exits with code 1; for the lent task standard error says that it is lent to rook and that --consent is only for a task lent to the human, and tells the human to give a RESULT; for the other it says that the task is not lent; and no task file, history line or commit changes

#### Scenario: The answer says what it was about  {#s-99ac}
*Verification*: **executable**
- **GIVEN** a running daemon and tasks owned by scout, and one with no owner, each with a design and lent to human for decision about its heading Decisions
- **WHEN** each with --answer approved, one is returned by scout with --consent, one by the human with a RESULT, the one with no owner with --consent, and one with --consent after its design was changed
- **THEN** each task no longer waits and flume task requests no longer shows it; each comment is a line that says approved and names the owner, if any, the document and the heading, then an empty line and the answer; only the lines of --consent name the human's consent; and only the last line says that the document had changed

#### Scenario: An agent returns what it was asked about a document  {#s-19ac}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout with a design, lent to rook for review about the design
- **WHEN** rook returns it with a RESULT
- **THEN** the comment is "Returned to scout. It was lent to rook for review, about design.", an empty line and the result

#### Scenario: A request from before is answered  {#s-8a44}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout whose task.yaml has assignee human and asked_for decision and no other field of a request
- **WHEN** scout returns it with --answer approved, --consent and the human's words
- **THEN** the task goes back to scout, and the comment is "Approved. Returned to scout, with the human's consent. It was lent to the human for decision.", an empty line and the words

#### Scenario: The same through an agent  {#s-3d32}
*Verification*: **executable**
- **GIVEN** a running daemon and tasks owned by scout, each with a design and lent to human for decision about its heading Decisions
- **WHEN** scout returns them with --consent and the human's words, one with each of the three answers, and one with no --answer
- **THEN** the comments of the first three begin with "Approved. ", "Approved with comments. " and "Not approved, comments only. ", then flume's line and the words; the return lines of their histories hold the answer, the document and the heading; and the last command exits with code 1, shows the three forms, and no task file, history line or commit changes

#### Scenario: The human's own answer  {#s-69a1}
*Verification*: **executable**
- **GIVEN** a running daemon and tasks owned by scout and lent to human for decision
- **WHEN** the human returns one with --answer approved and a RESULT, one with --answer approved alone, one with --answer comments alone, one with a RESULT and no --answer, and scout one with --answer approved alone
- **THEN** the first two go back to scout, their comments being flume's line that begins with "Approved.", for the first with the RESULT after it; the third exits with code 2, the other two with code 1, and these change no task file, history line or commit

#### Scenario: An answer where no approval is asked  {#s-62b3}
*Verification*: **executable**
- **GIVEN** a running daemon, tasks owned by scout and lent to human for input and for action, and one lent to rook for review
- **WHEN** each is returned with --answer approved and then without --answer
- **THEN** each first command exits with code 1, says to leave out --answer and changes nothing; the second succeeds, no comment says anything of an approval, and the history has no answer

#### Scenario: An answer that is none of the three  {#s-b5a1}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout and lent to human for decision
- **WHEN** it is returned with --answer yes, by command and over the API
- **THEN** the exit code is 2 and the status 400, both name the three words, and no task file, history line or commit changes

### Requirement: An answer of the human is taken whole or not at all  {#r-d334}
When a return of a task lent to the human, whoever gives it and by whatever way, cannot be written or committed, flume SHALL leave task.yaml, comments.md and history.jsonl of the task and git's index as they were before it, also with changes that were not committed then; fail (by command with exit code 1, over the API with status 500) with a message that says that the answer was not recorded and that nothing was changed, and gives the reason in git's words; and notify no agent. The request then still waits, and the same answer SHALL be taken once the cause is gone. When a file cannot be put back, the message SHALL name it instead of saying that nothing was changed. Ticket: ze2a.

*Intent*: i-87c8

#### Scenario: An answer is taken whole or not at all  {#s-7f12}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout, with a design that is committed, lent to human for decision about the design, where the design and comments.md then have changes that are not committed
- **WHEN** scout returns it with --answer approved and the human's words three times: while the daemon may not read the design, while git's index is locked, and while a hook refuses every commit; and then once more when nothing is in the way
- **THEN** each of the three exits with code 1 and says that the answer was not recorded, that nothing was changed, and why; the three files, the design, git's index and the commits are as before, the task still waits, and scout has no notification; and the last is taken, with one commit

### Requirement: A lent task is not taken by accident  {#r-54bb}
When an agent runs flume task assign or claim on a lent task, also when it is the one who has it, flume SHALL, without --force, change nothing, exit with code 1 and say who lent the task, to whom, and that flume task return gives it back (for a task lent to the human, that an agent they have answered returns it with --consent and their words, and with --answer where approval was asked); with --force the assignment SHALL make the agent owner and assignee and end the loan; the human SHALL never need --force. Closing a lent task SHALL end the loan: the assignee goes back to the owner (none without an owner) and every field of the request is removed (r-7af4). Ticket: fl-jde4.

#### Scenario: Claim on a lent task needs force  {#s-d1d9}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout and lent to rook for review
- **WHEN** rook runs flume task claim, then flume task claim --force, and on another such task the human assigns it to human
- **THEN** the first exits with code 1 naming scout, rook, flume task return and changing nothing, the second exits with code 0 and rook is owner and assignee with no asked_for, and the human's assign needs no --force

#### Scenario: A refusal on a task lent to the human names --consent  {#s-1b4b}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout and lent to human for decision
- **WHEN** scout runs flume task claim, flume task assign with no name and flume task ask for another agent on it
- **THEN** every command exits with code 1 and standard error shows flume task return with the task ID, --answer and --consent "TEXT", for claim and assign with --force named after it, and no task file, history line or commit changes

#### Scenario: Closing a lent task ends the loan  {#s-04d6}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout and lent to human for decision
- **WHEN** the task is closed
- **THEN** the closed task has assignee scout and no asked_for

### Requirement: Task list and show say who a task waits on  {#r-c779e}
When a task is lent, flume task list SHALL show its assignee as "NAME, for WHAT" (for example "human, for decision") and add, only when a listed task is lent, a column OWNER before ASSIGNEE; flume task show SHALL print the request after its other lines: the line "waiting-on: NAME, for WHAT (owner: OWNER)" ("owner: none" without an owner), "asked by: " with who asked and the local time with its UTC offset, "about: " with the document and its headings in double quotes, followed by "(changed since it was asked)" or "(gone since it was asked)" when that is so, a line for each heading that is no longer in the document, for a request with no recorded time a line that says that the question is in the task's comments, "open: " with the address, and, after an empty line, the question with every line indented by two spaces, a line with nothing to say being left out; and the task object (also in the JSON of task list and task show) SHALL have the keys owner and asked_for, each an empty string when there is none. Ticket: fl-jde4, 64pz.

*Intent*: i-5f01, i-fe74

#### Scenario: List and show of a lent task  {#s-010e}
*Verification*: **executable**
- **GIVEN** a running daemon, a task owned by scout and lent to human for decision, and a task owned by rook that is not lent
- **WHEN** flume task list, flume task show for the lent task and flume task list --json are run
- **THEN** the list has the column OWNER, the lent task's line says "human, for decision" and has owner scout, the other line has owner rook, the show output holds "waiting-on: human, for decision (owner: scout)", and the JSON has owner and asked_for for every task; and a list of only tasks that are not lent has no OWNER column

#### Scenario: Show prints the whole request  {#s-83a2}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout, lent to human for decision with a question on two lines about two headings of its design
- **WHEN** flume task show is run, then again after one heading was renamed, and after the design was removed
- **THEN** the first prints, after the parts and the workflow, the lines waiting-on, asked by with scout and the local time, about with design and both headings, open with the address of the first heading, an empty line and the question indented by two spaces, and above them no field starting with asked_ but asked_for; the second says that the document changed and names the heading that is no longer there; and the third says that the document is gone

#### Scenario: Show prints a request with no document and one from before  {#s-575d}
*Verification*: **executable**
- **GIVEN** a running daemon, a task lent to human with --standalone, and a task whose task.yaml has assignee human and asked_for decision and no other field of a request
- **WHEN** flume task show is run for both
- **THEN** the first has the lines waiting-on, asked by and open and the question, and no line about; the second has waiting-on, the line that the question is in the task's comments and open, and neither asked by nor about

### Requirement: A task carries its whole request  {#r-cc79}
The task object SHALL have the key request: null when the task is not lent, else an object worked out from the task's folder each time it is read, with asked_for; approval, which is false when asked_for is input or action, in upper or lower case, and else true (the answer of the human to such a request says whether they approve: r-da49); by, since and question, as recorded, each "" for a request from before they were; document ("" for none) and headings (a list, empty for none), as recorded; change, which is "changed" when the document's file differs from what it was when it was asked about, by whatever means it was changed, "removed" when it is gone, else ""; missing_headings, those of headings that the document no longer has; and url, the address that opens the document in the web UI at the first of headings it still has, else at its top, and the task's folder when the request names no document or the document is gone. url SHALL start with the address of ui_url when that is set, else with the daemon's own address, and the anchor SHALL be the one the web UI gives that heading. Ticket: 64pz.

*Intent*: i-5f01, i-0c6d

#### Scenario: A request shows that its document changed  {#s-bd2e}
*Verification*: **executable**
- **GIVEN** a running daemon and a task lent to human about its design
- **WHEN** the task is read at once, after another part was written, after the design was written with flume, after it was put back, after it was changed by hand, and after it was removed
- **THEN** change is "", "", changed, "", changed and removed, and the url of the last is that of the task's folder

#### Scenario: A heading is renamed while the request waits  {#s-823f}
*Verification*: **executable**
- **GIVEN** a running daemon and a task lent to human about the headings Decisions and Risks of its design
- **WHEN** Decisions is renamed in the design, and then Risks too
- **THEN** missing_headings is first Decisions, with a url that ends in #risks, and then both, with the url of the design and no anchor

#### Scenario: A request from before is still shown  {#s-28ef}
*Verification*: **executable**
- **GIVEN** a running daemon and a task whose task.yaml has assignee human and asked_for decision and no other field of a request
- **WHEN** the task is read
- **THEN** request has asked_for decision, "" for by, since, question, document and change, empty lists for headings and missing_headings, and the url of the task's folder

#### Scenario: Which requests ask for approval  {#s-b077}
*Verification*: **executable**
- **GIVEN** a running daemon and tasks lent to human for decision, review, validation, security-review, input and action, and one whose task.yaml has assignee human and asked_for decision and no other field of a request
- **WHEN** each task is read
- **THEN** approval is false for input and action and true for the others

#### Scenario: The address opens the document at the heading  {#s-889c}
*Verification*: **executable**
- **GIVEN** a running daemon of a workspace, and a task lent to human about a heading of its design
- **WHEN** the task is read and its url is requested, and then ui_url is set and the task is read again
- **THEN** the url answers 200 and its anchor is that of the heading, and the second url starts with ui_url and is the same from /docs on

#### Scenario: The anchor is the one of the page  {#s-2cd3}
*Verification*: **executable**
- **GIVEN** a text whose headings hold a link, a wiki link with a label and one without, emphasis with underscores and with asterisks, code, escaped characters, an image, a letter outside ASCII, nothing but punctuation, and the same words more than once
- **WHEN** the web UI shows the text
- **THEN** each heading has the id that flume gives as its anchor

### Requirement: flume ignores task fields it does not use  {#r-6f4f}
When a task.yaml holds a field flume does not use (such as phase or guides, written by earlier versions), flume SHALL keep it when it changes the task and otherwise ignore it.

#### Scenario: An old phase and guides are ignored  {#s-2087}
*Verification*: **executable**
- **GIVEN** a task whose task.yaml also holds phase implement and a guides field
- **WHEN** flume task list is run, flume task show with --json, and the title is updated
- **THEN** the list line and the JSON object hold no phase or guides, and task.yaml still holds both fields after the update

### Requirement: A task is read and written by part name  {#r-3ae7}
A task SHALL be made of named parts, each addressed by its name and never by file path: body, which every task has, comments, and any other part with a plain name (letters, digits, dots, hyphens and underscores, starting with a letter or digit); flume task show ID SHALL print the task's fields and then a line "parts: " followed by the names of the parts it has (body first, comments last, the others in name order), flume task show ID PART SHALL print that part's text, for a part the task does not have it SHALL exit with code 1 saying so and naming the command flume task template PART, and for a name that is not plain it SHALL exit with code 1 with a message.

#### Scenario: Show lists the parts  {#s-47ca}
*Verification*: **executable**
- **GIVEN** a new task
- **WHEN** flume task show is run with its ID
- **THEN** the output holds the task fields and ends with the line parts: body, and holds no path in the tasks repository

#### Scenario: A missing part  {#s-9260}
*Verification*: **executable**
- **GIVEN** a new task with no design
- **WHEN** flume task show is run with its ID and design
- **THEN** the exit code is 1 and standard error says the task has no design and names flume task template design

### Requirement: Write replaces or removes a part  {#r-4ab5}
When flume task write ID PART is run, flume SHALL replace the text of the part, or create it, with the file named by --file, or standard input when --file is a dash or left out, and commit the change; with --remove it SHALL remove the part instead; it SHALL exit with code 1, changing nothing, for an empty text, for a name that is not plain, for a name differing only in letter case from a part the task has, for the part comments, for removing a part the task does not have, and for removing the body.

#### Scenario: Write, read and remove a design  {#s-4bba}
*Verification*: **executable**
- **GIVEN** a new task
- **WHEN** a design is written from standard input, read back with flume task show ID design, and then removed with --remove
- **THEN** the text read back is the text written, the parts line then lists design, and after the removal it no longer does

#### Scenario: Write from a file and refuse bad requests  {#s-9b0f}
*Verification*: **executable**
- **GIVEN** a new task and a file holding a spec
- **WHEN** flume task write is run with --file for spec, and then for the part comments, then with --remove for the body, then with --remove for the plan
- **THEN** the first exits 0 and show prints the file's text, and the other three exit with code 1

#### Scenario: A part by any plain name  {#s-6438}
*Verification*: **executable**
- **GIVEN** a new task
- **WHEN** a part named release-notes is written and read back, then parts named ../escape and Release-Notes are written
- **THEN** show prints the text written and its parts line lists body, release-notes, and the last two writes exit with code 1 and change nothing

### Requirement: Templates are looked up by part name  {#r-e3d9}
When flume task template PART is run, flume SHALL print the template of the part for the current project (cli spec; --project PROJECT names one): when a layer holds workflows/NAME/templates/PART.md, NAME being the workflow flume.yaml chooses (layers spec), the document of that name merged by heading; else the shared document templates/PART.md merged by heading (the layers spec) from the base document (for body, design, spec and plan), workspace/templates/PART.md of the flume root and, when there is a current project, projects/PROJECT/templates/PART.md. When none of these exists it SHALL print nothing and exit with code 0, and for a name that is not plain it SHALL exit with code 1.

*Intent*: i-891f, i-2c86

#### Scenario: Built-in templates  {#s-3a2d}
*Verification*: **executable**
- **GIVEN** no template files
- **WHEN** flume task template is run for each of body, design, spec and plan
- **THEN** each prints a non-empty Markdown text, the spec template holds a Scenario heading with GIVEN, WHEN and THEN lines, the plan template holds a group heading and an open item, and the plan template as printed is accepted by flume task write ID plan

#### Scenario: Template layers merge  {#s-dd9e}
*Verification*: **executable**
- **GIVEN** a workspace template for design replacing the text of its Context section with BASE, and a project template for design in project web replacing the whole document with WEB
- **WHEN** flume task template design is run with no project, and with --project web, and flume task template spec with --project web
- **THEN** the first prints the built-in design template with BASE under Context, the second the heading Design and WEB alone, and the third the built-in spec template

#### Scenario: A part with no template, or one of its own  {#s-2677}
*Verification*: **executable**
- **GIVEN** a workspace template for the part risks holding RISKS and no template for the part notes
- **WHEN** flume task template is run for notes, for risks, and for ../escape
- **THEN** the first prints nothing and exits 0, the second prints RISKS, and the third exits with code 1

#### Scenario: A workflow's own template comes first  {#s-35df}
*Verification*: **executable**
- **GIVEN** a shared workspace template for design holding SHARED, a workflow review holding a template for design with OWN, and a flume.yaml choosing review for project web
- **WHEN** flume task template design is run with --project web, the same with --layers, the same with no project, and flume task template spec with --project web
- **THEN** the first two print OWN and not SHARED, the third SHARED, and the fourth the built-in spec template

### Requirement: The plan is a checklist in a fixed form  {#r-8402}
When flume task write ID plan is run, flume SHALL accept only a plan made of an optional title line ("# Title"), optional opening text, and numbered groups ("## 1. Name", numbered from 1 in order), each optionally naming guides with lines "Guide: name" right under its heading (see the requirement on guides in a plan group) and with at least one item ("- [ ] 1.1 text", numbered group.item in order, with [ ] open, [x] done or [-] skipped), where a skipped item MAY be followed by a line "  Skipped: reason"; blank lines and one-line comments in the form <!-- text --> are allowed; for any other plan flume SHALL exit with code 1, say what is wrong, with the number of the line when one line is at fault, and change nothing (i-9791).

The opening text is everything between the title, which is the first line that is not blank or a comment, and the first group heading. It is free text, in which a comment MAY stand inside a line or run over several lines; but a checkbox line ("- [ ]", "- [x]" and the like, numbered or not), a line that starts with "Guide:", and a comment not closed before the first group heading SHALL be refused there. Text in backticks on one line is never a comment.

#### Scenario: A good plan is accepted  {#s-847c}
*Verification*: **executable**
- **GIVEN** a new task
- **WHEN** a plan with two groups, the first holding a done item and a skipped item with a Skipped line, is written
- **THEN** the exit code is 0 and flume task show ID plan prints the same plan

#### Scenario: Bad plans are refused  {#s-bcce}
*Verification*: **executable**
- **GIVEN** a new task
- **WHEN** plans are written that have no group, an item before any group, an item numbered 1.2 first, a group with no items, a group numbered 2 first, or, among the items, a stray line of prose or a mistyped item ("- [] 1.2 text")
- **THEN** each exits with code 1 with a message naming the problem, for a line among the items its number and what may stand there, and the task has no plan

#### Scenario: A plan may open with free text  {#s-d3cc}
*Verification*: **executable**
- **GIVEN** a new task
- **WHEN** a plan in the form of a workflow's template is written, with a title, a line "Governed by:" that is filled in and still holds the template's comment, a comment over several lines, and a group
- **THEN** the exit code is 0 and flume task show ID plan prints the same plan

#### Scenario: What looks like a part of a group is refused in the opening text  {#s-041d}
*Verification*: **executable**
- **GIVEN** a new task
- **WHEN** plans are written that hold, before the first group heading, a checkbox line with a number, one without, a Guide line, or a comment that is not closed there
- **THEN** each exits with code 1 with a message naming the line by its number, and the task has no plan

### Requirement: Next feeds one group at a time  {#r-983b}
When flume task next ID is run, flume SHALL print the opening text of the plan, if it has any, and a blank line, and then the first group that has an open item (its heading, a blank line and its items, each with its mark and, for a skipped item with a reason, the Skipped line), or, when every item is done or skipped, a line saying the plan is complete; for a task with no plan it SHALL exit with code 1 with a message. Comments SHALL NOT be printed, wherever they stand in the plan; the blank lines that one leaves in the opening text become one, and a comment in backticks on one line is text and is printed (i-9791).

#### Scenario: Groups come in turn  {#s-276f}
*Verification*: **executable**
- **GIVEN** a task whose plan has group 1 with items 1.1 and 1.2 and group 2 with item 2.1
- **WHEN** flume task next is run, then 1.1 is marked done and next is run, then 1.2 is marked done and next is run, then 2.1 is marked done and next is run
- **THEN** the first two print group 1, the third prints group 2, and the last says the plan is complete

#### Scenario: The opening text comes with each group  {#s-5e72}
*Verification*: **executable**
- **GIVEN** a task whose plan has a title, opening text and two groups of one item
- **WHEN** flume task next is run, then the item of the first group is marked done and next is run, then the other item is marked done and next is run
- **THEN** the first prints the opening text, a blank line and group 1, the second the opening text, a blank line and group 2, and the last only the line that says the plan is complete

#### Scenario: Comments are not given out  {#s-6eaa}
*Verification*: **executable**
- **GIVEN** a task whose plan has comments in its opening text, inside a line and on lines of their own, a comment line among its items, comments inside the lines of a group title, an item and a Skipped reason, and comments in backticks in the opening text and in an item
- **WHEN** flume task next is run
- **THEN** it prints the text without the comments, with one blank line where one stood on lines of its own in the opening text, and with the comments in backticks

#### Scenario: No plan  {#s-4a75}
*Verification*: **executable**
- **GIVEN** a new task
- **WHEN** flume task next is run
- **THEN** the exit code is 1 and standard error says the task has no plan

### Requirement: Done and skip mark items of the current group  {#r-776d}
When flume task done ID ITEM... is run, flume SHALL mark those items done in the plan; when flume task skip ID ITEM... --reason TEXT is run, flume SHALL mark them skipped and store the reason on the line "  Skipped: TEXT" under each; --reason is required (exit 2 without it); for an item that is outside the current group or not in the plan, or when the plan is complete, flume SHALL exit with code 1 and change nothing, not even the other items named. Marking SHALL change only the line of each marked item, where the mark changes, and its "  Skipped:" line, which is added right under the item, replaced where it stands, or removed when a skipped item is marked done; every other line, comments, blank lines and line endings included, SHALL stay as it was written, and an added line SHALL have the line ending of its item (i-9791).

#### Scenario: Done and skip  {#s-c986}
*Verification*: **executable**
- **GIVEN** a task whose plan has group 1 with items 1.1, 1.2 and 1.3
- **WHEN** 1.1 is marked done, and then 1.2 is skipped with the reason not needed
- **THEN** the plan holds - [x] 1.1, - [-] 1.2 followed by the line "  Skipped: not needed", and - [ ] 1.3

#### Scenario: Marking neither changes nor adds a title  {#s-24e0}
*Verification*: **executable**
- **GIVEN** a task whose plan starts with the line # Search plan, and another whose plan has no H1 heading
- **WHEN** an item of each is marked done
- **THEN** the first plan starts with the line # Search plan and the second with its first group heading, as it was written

#### Scenario: Marking an item changes only that item  {#s-2f4d}
*Verification*: **executable**
- **GIVEN** a task whose plan has opening text with a comment in it, comments before, among and after its items, and uneven blank lines
- **WHEN** one item is marked done and another is skipped with a reason
- **THEN** compared line by line, the plan differs only in the marks of those two items and the Skipped line under the second
- **AND** the items that flume task next --json gives hold only id, state, text and, when skipped with a reason, reason

#### Scenario: The Skipped line is replaced, removed and added in place  {#s-9be7}
*Verification*: **executable**
- **GIVEN** a task whose plan has a skipped item with a comment between it and its Skipped line, and a task whose plan has CRLF line endings
- **WHEN** the skipped item is skipped again with another reason and then marked done, and in the CRLF plan one item is marked done and another skipped
- **THEN** the second skip changes only the Skipped line, where it stands, and the done removes that line and keeps the comment
- **AND** in the CRLF plan every line keeps its ending, and the added Skipped line ends in CRLF too

#### Scenario: Refused marks change nothing  {#s-7d6a}
*Verification*: **executable**
- **GIVEN** a task whose plan has group 1 with item 1.1 and group 2 with item 2.1
- **WHEN** done is run for 1.1 and 2.1 together, for 9.9, and skip is run for 1.1 with no reason
- **THEN** the first two exit with code 1, the third with code 2, and the plan is unchanged

### Requirement: A plan group names guides  {#r-4b01}
A plan group MAY list guides with lines "Guide: NAME" under its heading, before its items (blank lines allowed between them); flume task write ID plan SHALL refuse with exit code 1, changing nothing, a plan with a Guide line after the group's first item, with a name that is not a plain name, or naming a guide that does not exist for the task's project (the project's guide, else the workspace guide), the message naming the group and the guide. The Guide lines SHALL be kept when the plan is printed and when items are marked done or skipped.

#### Scenario: Guide lines are checked and kept  {#s-4b02}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has the workspace guides testing and api-conventions, and a new task
- **WHEN** a plan whose group 1 has the lines Guide: api-conventions and Guide: testing before its items is written, then item 1.1 is marked done, and then plans are written whose group names the guide nope, or has a Guide line after an item
- **THEN** the first write exits with code 0, flume task show ID plan prints the Guide lines under the group 1 heading both before and after 1.1 is marked done, and the later writes exit with code 1 (the first naming nope) and leave the plan as it was

### Requirement: Next adds the guides of the group  {#r-4c05}
When flume task next ID prints a plan group that is not complete, flume SHALL print after it each guide the group names with Guide lines, once, each in its own guide element (attribute name only) with the guide's full text, tags on their own lines, or in a guide_missing element naming it when it no longer exists or its front matter is broken (not an error); with none it SHALL print the group exactly as before. Text of a guide that would end or forge one of these elements SHALL be neutralized as in the prime text. When a guide of the group has a merge error flume SHALL print the errors (file, line and heading) to standard error and exit with code 1, and the daemon answers 422. With --json the object SHALL also hold guides, a list with one object per guide holding name and body, or name and missing (the reason) for a guide that has gone; GET /api/tasks/{id}/plan/next SHALL answer the same.

#### Scenario: The group's guides follow it  {#s-0b7c}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has the workspace guides api-conventions (with a stage key build, which is ignored) and testing, and a task whose plan has group 1 naming both and group 2 naming nothing
- **WHEN** flume task next is run, then with --json, then the file of testing is removed and next is run again, then all of group 1 is marked done and next is run
- **THEN** the first prints group 1 followed by guide elements api-conventions and testing, neither with a stage attribute; the JSON guides list has both with their bodies; the third prints a guide_missing element naming testing and exits 0; and the last prints group 2 with no guide element

### Requirement: Task list shows assignee and filters on it  {#r-f6de}
When flume task list is run, each task's line SHALL hold the ID, kind, project (empty when none), state, assignee (empty when none) and title, in the columns of the cli spec (r-1a8b); --assignee NAME (or human) SHALL keep only tasks with that assignee; and the JSON form of the list SHALL give each task the keys assignee and agent.

#### Scenario: Filter by assignee  {#s-4a30}
*Verification*: **executable**
- **GIVEN** three tasks, the first assigned to scout, the second assigned to human, the third unassigned
- **WHEN** flume task list is run with --assignee scout and with --assignee human, then with --phase design
- **THEN** they list the first task and then the second, each line of a task with no project holds the ID, kind, state, assignee and title, the JSON list has the keys assignee and agent and no key phase, and the last exits with code 2

### Requirement: The standard workflow teaches its commands and phases  {#r-745b}
The text of the built-in workflow standard SHALL say that the human is in control and that flume does not enforce the workflow, describe in order the phases proposal, design, specs, plan and implement, and name the commands flume task claim, flume task show, flume task template, flume task write, flume task next, flume task done, flume task skip, flume task close, flume task ask, flume task return, flume task comment and flume guide, and explain the common asked-for words input, decision, review, validation and action; and it SHALL NOT name any path in the tasks repository.

#### Scenario: A claim names the workflow's commands and phases  {#s-0865}
*Verification*: **executable**
- **GIVEN** a project that follows standard and a new task
- **WHEN** the agent scout claims the task
- **THEN** the workflow element printed holds each of the commands above and the five common words, and a heading for each of the five phases, and it holds none of flume task instructions, flume task phase, flume task guide and the file names body.md, design.md, spec.md, plan.md, task.yaml

### Requirement: The texts flume ships show an ask of the human that it takes  {#r-51bc}
Wherever the orientation, a built-in workflow, a pack of flume or a help topic shows flume task ask with human as the name, the command SHALL have --document or --standalone and a question, so that an agent that follows the text is not refused. Ticket: 64pz.

*Intent*: i-5f01

#### Scenario: Every example of an ask of the human  {#s-235b}
*Verification*: **executable**
- **GIVEN** the texts in base, packs and docs/help
- **WHEN** every command flume task ask with the name human is looked up in them
- **THEN** there is at least one in each of the workflows light and standard, the coordinator role, the orientation and the tasks topic, and each has --document or --standalone and a question in double quotes

### Requirement: The texts flume ships show an answer of the human that it takes  {#r-2bf9}
Wherever the orientation, a built-in workflow, a pack of flume or a help topic shows flume task return with --consent, the command SHALL have --answer, and the text beside it SHALL name the three answers, so that an agent that follows the text is not refused and knows what an answer means. Ticket: ze2a.

*Intent*: i-87c8

#### Scenario: Every example of an answer of the human  {#s-5df8}
*Verification*: **executable**
- **GIVEN** the texts in base, packs and docs/help
- **WHEN** every command flume task return with --consent is looked up in them
- **THEN** there is at least one in the orientation, in each of the workflows light and standard and in the coordinator pack's two roles; each has --answer; and each of these texts and the tasks topic names approved, approved-with-comments and comments

### Requirement: Every change to a task is appended to its history  {#r-1a7e}
When a command changes a task (create, update of a field, assign or claim, ask or return, comment, plan done or skip, close, reopen, write or remove of a part, rename), flume SHALL append one line to the file history.jsonl in the task's folder and never rewrite an earlier line; each line is a JSON object with time (UTC, ISO 8601 ending in Z), by (the actor of the command per the actor requirement: the name in AGENT_NAME, else agent-<first 8 characters of CLAUDE_CODE_SESSION_ID> (agent-unknown without it) when CLAUDECODE is set, else human) and action, plus field, from and to for a field change (update, and assign, ask and return with field assignee, or owner for the assign of a task lent to the human that is sent back (r-895f), ask also with asked_for and, when it names them, document and headings, which a create that holds the task also appends after its create line with from empty), part (the name only, not the text) for write and remove, items (and reason for a skip) for plan_done and plan_skip, title and kind for create, resolution (done or dropped) for close, and from and to (the old and new folder name) for rename, which each renamed folder gets, also those of an epic's tasks, after any update line; a command that changes nothing or is refused SHALL append nothing; and the file SHALL move with the folder on close and reopen.

#### Scenario: Each change is recorded with who and what  {#s-054e}
*Verification*: **executable**
- **GIVEN** a running daemon and a new task made by the agent scout
- **WHEN** scout updates the title, assigns the task to scout, writes the plan, marks item 1.1 done, adds a comment, closes the task and reopens it, and a request with no agent name removes the plan
- **THEN** history.jsonl in the task folder has one line per change in that order with the actions create, update, assign, write, plan_done, comment, close, reopen and remove, every line has a time ending in Z, the first eight have by scout and the last has by human, the update line has field title with its from and to, the write line has part plan and no text, and the file is in the tasks folder

#### Scenario: A rename is recorded in each folder  {#s-69e7}
*Verification*: **executable**
- **GIVEN** an epic with one task, and another task whose body links to the epic
- **WHEN** the agent scout changes the epic's slug
- **THEN** the epic's history gains an update line with field slug and a rename line, its task's history one rename line, all by scout with the old and new folder names, and the other task's history nothing

#### Scenario: A refused or empty change records nothing  {#s-4979}
*Verification*: **executable**
- **GIVEN** a task assigned to scout with two history lines
- **WHEN** it is assigned to scout again and an update with an unknown kind is refused
- **THEN** history.jsonl still has two lines

### Requirement: Task history prints the history  {#r-4d0a}
When flume task history ID is run, flume SHALL print the task's history oldest first as a list (cli spec, r-cafd) with the columns TIME, BY, ACTION and DETAILS, one line per entry holding the time, by, action and then the other keys as key=value separated by two spaces, and with --json SHALL print one JSON list of the entries as stored and nothing else; a task with no history prints the header row alone, or nothing with --no-header (an empty list for --json); an ID that names no task prints a message to standard error and exits with code 1. The daemon answers GET /api/tasks/{id}/history with the same list, and 404 for an unknown ID.

#### Scenario: The history as text and as JSON  {#s-0014}
*Verification*: **executable**
- **GIVEN** a task created by the agent scout, who then claims it and writes its design
- **WHEN** flume task history is run for it, then with --json, then for an unknown ID, and GET /api/tasks/{id}/history is requested
- **THEN** the first prints three lines whose second and third columns are scout and create, scout and assign, then scout and write; the second is a JSON list of three objects with the same actions; the third exits with code 1; and the request answers 200 with the same list

#### Scenario: History with no header and empty  {#s-c5dd}
*Verification*: **executable**
- **GIVEN** a running daemon, a task with one history entry and a task with no history
- **WHEN** flume task history is run for each, with and without --no-header
- **THEN** the first task prints the header line TIME, BY, ACTION, DETAILS and one line, or that line alone with --no-header, the second prints the header line alone, or nothing, and every exit code is 0

### Requirement: An agent takes only its own project's tasks  {#r-ee06}
When an agent (AGENT_NAME set, with an agent entry) runs flume task claim, or flume task assign with itself as the assignee, or flume task new with --assignee itself, on a task whose project is not the agent's registered project, flume SHALL refuse with exit code 1 and change nothing (a new task is not created); the message on standard error SHALL name the task's project and the agent's project (or say it has none) and say to start an agent in the task's project with flume agent --project. A task with no project SHALL be claimable by any agent, an agent with no project SHALL be able to claim only tasks with no project, --force SHALL NOT bypass the refusal, and a run without AGENT_NAME (the human) SHALL never be refused. When flume task step back would make such an agent the holder or the owner of the task (r-895f), flume SHALL refuse it with the same message, exit code 1 and no change; where it would not, the agent can send the task back. The daemon applies the same rule to POST /api/tasks/{id}/assign with an actor equal to the assignee, answering 400, and to POST /api/tasks with an actor equal to the assignee, answering 400 and creating nothing. flume task claim --help and flume task assign --help SHALL state the rule.

#### Scenario: A cross-project claim is refused  {#s-a90c}
*Verification*: **executable**
- **GIVEN** an agent scout registered in project api and an open task in project web
- **WHEN** scout runs flume task claim on it, then again with --force
- **THEN** both exit with code 1, standard error names web and api and says flume agent --project web, and the task has no assignee

#### Scenario: A self-assign across projects is refused  {#s-9134}
*Verification*: **executable**
- **GIVEN** an agent scout registered in project api and an open task in project web
- **WHEN** scout runs flume task assign with the task ID and the name scout
- **THEN** it exits with code 1 and the task has no assignee

#### Scenario: A workspace task and own-project task are claimable  {#s-30f2}
*Verification*: **executable**
- **GIVEN** an agent scout registered in project web, an open task in project web and an open task with no project
- **WHEN** scout runs flume task claim on each
- **THEN** both exit with code 0 and both are assigned to scout

#### Scenario: An agent with no project is refused on a project task  {#s-b4da}
*Verification*: **executable**
- **GIVEN** an agent rook with no project, an open task in project web and an open task with no project
- **WHEN** rook runs flume task claim on each
- **THEN** the first exits with code 1 and says rook is not in a project, and the second exits with code 0

#### Scenario: The human is never refused  {#s-48df}
*Verification*: **executable**
- **GIVEN** an open task in project web and an agent scout registered in project api
- **WHEN** the human, with no AGENT_NAME, runs flume task assign with the task ID and the name scout
- **THEN** it exits with code 0 and the task is assigned to scout

#### Scenario: Sending back across projects is refused  {#s-2945}
*Verification*: **executable**
- **GIVEN** an agent stray registered in another project, a task held by the agent scout and one that scout lent to the human, each with a complete step
- **WHEN** stray sends each back to that step
- **THEN** both exit with code 1, standard error names both projects and says flume agent --project, and the tasks' files and the number of commits are the same

#### Scenario: An agent of another project sends back a task nobody holds  {#s-0c52}
*Verification*: **executable**
- **GIVEN** an agent stray registered in another project, and a task with a complete step whose task.yaml has no owner and no assignee
- **WHEN** stray sends it back to that step
- **THEN** it exits with code 0, the task is at that step and nobody holds it

### Requirement: A task records its workflow and step when it is first held  {#r-fbea}
When a task that is not an epic and records no workflow is claimed or assigned (also by the name that holds it already, also with flume task new --assignee), flume SHALL record in task.yaml the workflow chosen for the task, else the one for its kind and project (layers spec, r-13ce), workflow_from with the value task when it was chosen for the task or kind when kinds of flume.yaml gave it (no such field when it is the default) and, when that workflow has steps, as its step the first step in the file that needs none, with a step_start entry in the history; with no steps it SHALL record no step and add no step_start. The task has then started. Flume SHALL record none of these for an epic, neither a later change of the task's kind or project nor one of flume.yaml SHALL change the recorded workflow or step, flume task claim (and assign with no name) SHALL print what flume task step prints for a task that records a workflow, and flume task show and flume task list SHALL show the step.

*Intent*: i-891f, i-2c86, i-ff22, i-4223, i-0818, i-6538

#### Scenario: Claim records the step and prints it  {#s-4c9f}
*Verification*: **executable**
- **GIVEN** a workspace whose default workflow has steps draft, writing body, and then ship, and a new task
- **WHEN** an agent claims it, then flume task show and flume task list are run
- **THEN** the claim prints the text of the workflow and then the step draft, its instructions and the body template, task.yaml holds the workflow and the step draft, and show and list name draft

#### Scenario: A later default does not move the task  {#s-cd68}
*Verification*: **executable**
- **GIVEN** a task claimed under a workflow with steps
- **WHEN** flume.yaml chooses another workflow and the task is claimed again
- **THEN** the task keeps its workflow and step

#### Scenario: Tasks with no steps  {#s-0008}
*Verification*: **executable**
- **GIVEN** a task claimed while the chosen workflow has no steps, and an epic
- **WHEN** the default changes to a workflow with steps and both are claimed again
- **THEN** the task keeps its workflow, with no step in task.yaml and no step_start in its history, and the epic has neither a workflow nor a step

#### Scenario: What the workflow came from is recorded  {#s-ee1e}
*Verification*: **executable**
- **GIVEN** a project whose default has steps and whose kinds names another workflow with steps for bug
- **WHEN** a bug is claimed, one is assigned and one is created with --assignee, and a feature is claimed
- **THEN** each bug records the workflow for bugs, its first step and workflow_from kind, and the feature the default, its first step and no workflow_from

#### Scenario: A kind whose workflow has no steps  {#s-574e}
*Verification*: **executable**
- **GIVEN** a project whose default has steps and whose kinds names a workflow without steps for research
- **WHEN** an agent claims a research task and closes it as done
- **THEN** the task had no step, and is resolved as done

#### Scenario: The kind changes before the start  {#s-1517}
*Verification*: **executable**
- **GIVEN** a research task nobody has held, in a project whose kinds names one workflow for research and another for feature
- **WHEN** its kind is changed to feature and it is claimed
- **THEN** it follows the workflow for features

#### Scenario: The kind changes after the start  {#s-89ce}
*Verification*: **executable**
- **GIVEN** a claimed research task past its first step
- **WHEN** its kind is changed to feature, for which another workflow is named, and it is claimed again
- **THEN** its workflow, step and complete steps are as they were

#### Scenario: The configuration changes after the start  {#s-0c35}
*Verification*: **executable**
- **GIVEN** a claimed research task
- **WHEN** flume.yaml names another workflow for research and another research task is claimed
- **THEN** the first keeps its workflow and step, and the second follows the new workflow

### Requirement: A task's workflow is chosen before it starts, and then changes only with the human's approval  {#r-2551}
When flume task new is run with --workflow NAME, or flume task update ID workflow NAME for a task that has not started, by the human or an agent, flume SHALL record NAME in task.yaml as chosen_workflow; an empty NAME given to update SHALL remove it, and the history SHALL have an update entry for the field workflow, as for any field. When such a task starts (r-fbea), it SHALL follow that workflow, whatever flume.yaml chooses, with workflow_from task and no chosen_workflow any more. For a task that has started, flume task update ID workflow NAME --consent TEXT SHALL record NAME as its workflow with workflow_from task, put it at that workflow's first step with no step complete (with neither field step nor complete when it has no steps) and keep its documents, also when the project no longer has its old workflow; TEXT, the human's words, SHALL be added as a comment by whoever runs the command, after a line by flume saying which workflow, step and complete steps the task had, which workflow it has, that the human consented and which step is next; and the history SHALL have an update entry for the field workflow, a comment entry when there is a comment, and a step_start entry when the workflow has steps, all in one commit. The human MAY leave --consent out, and then there is no comment. If an agent, named or not, gives no TEXT or an empty one, then flume SHALL exit with code 1, change nothing and say that the human has to approve and which command records it. Flume SHALL also refuse, with exit code 1 and nothing changed or created: a NAME that is no workflow of the task's project (naming those there are), an epic, a resolved task, --consent for a task that has not started, and for one that has, an empty NAME or the workflow it follows already; --consent with another field SHALL exit with code 2. If a task is moved to a project that does not have the workflow chosen for it, then the move SHALL succeed, and claiming or assigning it SHALL be refused, naming flume task update ID workflow NAME.

*Intent*: i-0818, i-6538, i-2c86

#### Scenario: A workflow for one task  {#s-cffb}
*Verification*: **executable**
- **GIVEN** a project whose kinds names a workflow for bug
- **WHEN** a bug is created with --workflow and the name of another, and it and a second bug are claimed
- **THEN** the first follows the workflow chosen for it, with workflow_from task and no chosen_workflow, and the second the one for bugs

#### Scenario: An agent chooses before the start  {#s-f8ac}
*Verification*: **executable**
- **GIVEN** a task created by an agent with --workflow, and one created without
- **WHEN** an agent sets the workflow of the second with flume task update, and both are claimed
- **THEN** both follow the workflow chosen, and the history of the second has an update entry by the agent for the field workflow

#### Scenario: A choice is removed  {#s-8de7}
*Verification*: **executable**
- **GIVEN** a bug with a chosen workflow, in a project whose kinds names another for bug
- **WHEN** its workflow is set to an empty value and it is claimed
- **THEN** it follows the workflow for bugs

#### Scenario: Chosen and held at once  {#s-dde5}
*Verification*: **executable**
- **GIVEN** a project with a default workflow
- **WHEN** a task is created with --workflow, naming another, and --assignee
- **THEN** it has started on the workflow named, at its first step

#### Scenario: Choices that are refused  {#s-3f1c}
*Verification*: **executable**
- **GIVEN** a task, an epic and a resolved task
- **WHEN** a workflow that does not exist is given to flume task new and to flume task update for the task, and one that exists for the epic, for a new epic and for the resolved task
- **THEN** each exits with code 1, the first two naming the workflows there are, no task is created and none is changed

#### Scenario: Moved before the start  {#s-86ee}
*Verification*: **executable**
- **GIVEN** a task with a chosen workflow that only its project has
- **WHEN** it is moved to another project, claimed, given a workflow of that project and claimed again
- **THEN** the move succeeds, the first claim exits with code 1 naming flume task update ID workflow NAME and leaves the task with no holder, and after the second it follows the workflow given

#### Scenario: An agent without consent  {#s-536f}
*Verification*: **executable**
- **GIVEN** a started task past its first step
- **WHEN** an agent and an unnamed agent run flume task update ID workflow NAME, without --consent and with an empty one
- **THEN** each exits with code 1 and shows the command with --consent, and nothing is changed or committed

#### Scenario: An agent with the human's consent  {#s-b74d}
*Verification*: **executable**
- **GIVEN** a started task past its first step, with a document
- **WHEN** an agent runs flume task update ID workflow NAME --consent TEXT
- **THEN** in one commit the task is at the first step of NAME with no step complete and its document kept, its last comment is by the agent and has the line by flume and then TEXT, and the history ends with update, comment and step_start

#### Scenario: The human changes it after the start  {#s-b888}
*Verification*: **executable**
- **GIVEN** a started task
- **WHEN** the human runs flume task update ID workflow NAME without --consent
- **THEN** the task is at the first step of NAME and has no comment

#### Scenario: A change to a workflow without steps  {#s-4f6e}
*Verification*: **executable**
- **GIVEN** a started task past its first step
- **WHEN** its workflow is changed to one without steps
- **THEN** task.yaml has neither step nor complete, and the change adds no step_start to the history

#### Scenario: Changes that are refused  {#s-f870}
*Verification*: **executable**
- **GIVEN** a started task and one that has not started
- **WHEN** the human gives the first an empty workflow, the one it follows and one that does not exist, gives the second a workflow with --consent, and uses --consent with the field title
- **THEN** the last exits with code 2, the others with code 1, and neither task is changed

### Requirement: A started task cannot become an epic  {#r-a18f}
An epic has no workflow. When flume task update ID kind epic is run for a task that is not an epic and has started, open or resolved, by the human or an agent, flume SHALL exit with code 1, change nothing and name the task, the workflow it follows, the command that makes a new epic and the one that closes the task as dropped; there SHALL be no option to do it anyway. A task that has not started, also one with a chosen workflow, MAY become an epic. Setting the kind epic on an epic SHALL be allowed, also on one that records a workflow, which it then keeps.

*Intent*: i-6538, i-2d0b, i-2c86

#### Scenario: A started task is made an epic  {#s-2a95}
*Verification*: **executable**
- **GIVEN** a started task past its first step
- **WHEN** the agent that holds it, an unnamed agent and the human each run flume task update ID kind epic, and the human again after it is closed as dropped
- **THEN** each exits with code 1 and names the task, its workflow, flume task new "TITLE" -k epic --area AREA and flume task close ID --dropped "REASON", and nothing is changed or committed

#### Scenario: A started task without steps is made an epic  {#s-be7a}
*Verification*: **executable**
- **GIVEN** a started task whose workflow has no steps
- **WHEN** its kind is set to epic
- **THEN** it exits with code 1 with the same message, and nothing is changed or committed

#### Scenario: A task that has not started becomes an epic  {#s-633fd}
*Verification*: **executable**
- **GIVEN** a task nobody has held, and another created with --workflow
- **WHEN** the kind of each is set to epic
- **THEN** each exits with code 0 and its task.yaml has the kind epic

#### Scenario: An epic that records a workflow is made an epic again  {#s-e097}
*Verification*: **executable**
- **GIVEN** an epic whose task.yaml records a workflow
- **WHEN** its kind is set to epic
- **THEN** it exits with code 0, and the task is an epic that still records the workflow

### Requirement: Task step prints the workflow and what the current step asks for  {#r-38bc}
When flume task step ID is run, flume SHALL print the text of the task's workflow, merged for the task's project and without front matter, in an element workflow whose attribute name is the workflow's name, and after it the current step, its merged instructions for the task's project, each document it writes with the workflow's template for it, and how to end the step, or, when the workflow has no steps, one line saying so; with --json it SHALL print the same as one JSON document. If the task has no current step, or is at a step its workflow no longer has, then flume SHALL print the workflow's text, say which on standard error, naming the steps or commands to choose from, and exit with code 1 (a claim, which prints the same, gives that message as a warning and exits with code 0). If the task records no workflow (the message says to claim it), is an epic or resolved, or records a workflow its project does not have (the message names it and flume task update ID workflow NAME), then flume SHALL exit with code 1 saying which and print nothing on standard output. It SHALL change nothing.

*Intent*: i-891f, i-2c86, i-1b83, i-4223

#### Scenario: The current step  {#s-bf8f}
*Verification*: **executable**
- **GIVEN** a task at a step draft that writes body, in a workflow with a template of its own for body
- **WHEN** flume task step is run, also with --json
- **THEN** both hold the step, its instructions, the document body and that template

#### Scenario: A project changes one part  {#s-2163}
*Verification*: **executable**
- **GIVEN** a workflow of the workspace, one of whose instruction files project web replaces
- **WHEN** flume task step is run for a task of web and for one of another project
- **THEN** the first holds the changed instructions and the second the unchanged ones

#### Scenario: An extra document stops nothing  {#s-b7d1}
*Verification*: **executable**
- **GIVEN** a task at a step that writes nothing
- **WHEN** a document the workflow does not name is written to it, read back, and the step is completed
- **THEN** the document is as written and the task is at the next step

#### Scenario: A step the workflow no longer has  {#s-e25e}
*Verification*: **executable**
- **GIVEN** a task at a step that is then removed from the workflow
- **WHEN** flume task step and flume task step complete are run, and then the human runs flume task step go
- **THEN** the first two exit with code 1 naming the steps and leave the task as it was, the first having printed the workflow's text and the second nothing, and the third moves it

#### Scenario: Asked for again  {#s-62fc}
*Verification*: **executable**
- **GIVEN** a task that someone else assigned to an agent
- **WHEN** the agent runs flume task step for it twice
- **THEN** each time it prints the workflow's text and then the current step

#### Scenario: A workflow without steps  {#s-6e38}
*Verification*: **executable**
- **GIVEN** a project whose default workflow has no steps
- **WHEN** an agent claims a task of it, and then runs flume task step, also with --json
- **THEN** the claim and the step each print the workflow's text and then one line saying that the workflow has no steps, and the JSON holds the text and an empty step

#### Scenario: A reopened task still gives its workflow  {#s-6130}
*Verification*: **executable**
- **GIVEN** a task reopened after its last step
- **WHEN** flume task step is run for it, also with --json, and then it is claimed
- **THEN** each prints the workflow's text on standard output and that the task has no current step on standard error, flume task step exiting with code 1 and the claim, which gives it as a warning, with code 0

#### Scenario: A workflow the project no longer has  {#s-19ba}
*Verification*: **executable**
- **GIVEN** a task claimed under a workflow whose folder is then removed
- **WHEN** flume task step is run for it
- **THEN** it exits with code 1 naming the workflow and flume task update ID workflow NAME, and prints nothing on standard output

#### Scenario: A task with no workflow yet  {#s-2a42}
*Verification*: **executable**
- **GIVEN** a task nobody has held
- **WHEN** flume task step is run for it
- **THEN** it exits with code 1 and says to claim it with flume task claim

### Requirement: Completing a step moves the task on  {#r-7df5}
When flume task step complete ID is run, flume SHALL end the current step as complete and put the task at the step --next names, or else at the first step in the file that is not complete and whose needs all are, print that step as flume task step does but without the workflow's text, and add to the history a step_complete entry; and if --next names a step the workflow does not have, one that is complete, or one that needs a step that is not complete, then flume SHALL exit with code 1, name the steps it waits for and those that can start, and change nothing. When the task's workflow has no steps, flume task step complete, back and go SHALL exit with code 1, name flume task close ID and change nothing.

*Intent*: i-91b1, i-2d0b, i-891f, i-4223

#### Scenario: Complete moves on  {#s-f03a}
*Verification*: **executable**
- **GIVEN** a task at a step that writes a document, which is not written
- **WHEN** an agent completes it with a comment and no --next
- **THEN** the task is at the next step

#### Scenario: A chosen next step  {#s-059b}
*Verification*: **executable**
- **GIVEN** a workflow where design and specs each need only proposal and tasks needs both
- **WHEN** the proposal is completed with --next specs, then specs is completed
- **THEN** the task is at specs, then at design, and at tasks only after design is complete

#### Scenario: No choice made  {#s-33da}
*Verification*: **executable**
- **GIVEN** two tasks at proposal in that workflow
- **WHEN** each proposal is completed with no --next
- **THEN** both are at design, the first of the two in the file

#### Scenario: A step that cannot start  {#s-02f3}
*Verification*: **executable**
- **GIVEN** a task at proposal in that workflow
- **WHEN** it is completed with --next tasks, and then with --next none-such, and after specs is chosen, with --next tasks again
- **THEN** each is refused, the first and third saying what tasks waits for and the steps that can start, the second listing the steps, and the task has not moved

#### Scenario: The workflow's text is not repeated  {#s-f1f1}
*Verification*: **executable**
- **GIVEN** a task at a step of a workflow
- **WHEN** an agent completes the step and sends the task back, and the human puts it at a step
- **THEN** each prints the step the task is then at, without the workflow's text

#### Scenario: No steps to end  {#s-fd33}
*Verification*: **executable**
- **GIVEN** a task whose workflow has no steps
- **WHEN** an agent runs flume task step complete and back on it, and the human flume task step go
- **THEN** each exits with code 1 naming flume task close and the task, and the task is unchanged

### Requirement: Ending a step takes a comment, and flume heads it  {#r-2dd3}
When a step is completed or sent back, flume SHALL add one comment to the task by the actor, whose first line is Step NAME: complete or sent back (Task reopened in place of Step NAME when it had none), followed by Next: NAME, or The task is done, and, when sending it back changed who has the task, by a sentence on that: Held by NEW, no longer by OLD. or, for a task lent to the human, Owned by NEW, no longer by OLD; still lent to human for WHAT. (without , no longer by OLD when it had no owner; with no such sentence when it did not change), and then the text of --comment; flume task step back SHALL print the same sentence after the step; and if an agent gives no --comment or an empty one, then flume SHALL exit with code 1 and change nothing, while the human MAY leave it out.

*Intent*: i-b805, i-3abe

#### Scenario: The step comment  {#s-69ca}
*Verification*: **executable**
- **GIVEN** a task at a step
- **WHEN** an agent completes it with a comment that names no step
- **THEN** the task has one new comment with the time, the agent, the line Step draft: complete. Next: ship. and then the agent's text

#### Scenario: No comment, no end  {#s-30a8}
*Verification*: **executable**
- **GIVEN** a task at a step
- **WHEN** an agent, and an unnamed Claude Code agent, complete it and send it back with no comment or an empty one, and then the human completes it with none
- **THEN** the agents are refused and the task stays at its step, and the human's ends the step with a comment holding only flume's line

#### Scenario: The document is not repeated  {#s-f00a}
*Verification*: **executable**
- **GIVEN** a step that writes a document
- **WHEN** flume task step is run
- **THEN** it says to say in the comment that the document is written and not to repeat it

#### Scenario: The comment names the new holder  {#s-fd7a}
*Verification*: **executable**
- **GIVEN** two tasks at ship, held by the agent scout, with draft complete
- **WHEN** the agent rook sends one back to draft, and scout the other
- **THEN** the first line of the comment is Step ship: sent back. Next: draft. Held by rook, no longer by scout. for the first and Step ship: sent back. Next: draft. for the second, and the command prints the sentence on the holder after the step for the first and prints none for the second

### Requirement: A step can be sent back to any complete step  {#r-895f}
When flume task step back ID STEP is run and STEP is complete, flume SHALL put the task at STEP, count STEP and every step that needs it, directly or not, as not complete, leave the other complete steps as they are, print the step as flume task step complete does, and add to the history a step_back entry, also for a reopened task with no current step; when an agent sends back a task that is not lent and that another agent holds, flume SHALL in the same commit make the sender its holder as flume task assign does (owner, assignee and agent), and add to the history, between the step_back and the comment entry, an assign entry by the sender with field assignee, from the old holder and to the sender; when an agent sends back a task lent to the human, it SHALL become the owner and agent unless it is the owner already, with the assign entry having field owner, from the old owner (empty when there was none), while the assignee, asked_for and every other field of the request (r-6400) stay, so that flume task return gives the task to it; when an agent sends back a task lent to another agent, also as the owner that lent it, the loan SHALL end and the sender hold the task, with the assign entry from the agent it was lent to; a task that the human owns SHALL stay as it is whatever the clauses before this one say, whether the human holds it or has lent it to an agent or to themselves, so that its owner, assignee, agent and asked_for do not change; when the holder, the agent a task is lent to, or the human sends a task back, or nobody holds it, who has it SHALL NOT change; and when that does not change, no assign entry SHALL be added; and if STEP is not complete or is not a step of the workflow, then flume SHALL exit with code 1, list the steps that can be chosen and change nothing; and flume task step with further words SHALL exit with code 2 naming complete and back as the two ways a step ends.

*Intent*: i-bab1, i-2d0b, i-3abe

#### Scenario: Sent back  {#s-3dea}
*Verification*: **executable**
- **GIVEN** a task at review after code is complete
- **WHEN** review sends it back to code with a comment
- **THEN** the task is at code, the command prints the instructions of code, and the history has step_back

#### Scenario: Any earlier step  {#s-093b}
*Verification*: **executable**
- **GIVEN** a task at the last of four steps in a row
- **WHEN** it is sent back to the first, and three tasks like it to the others
- **THEN** each is at the step named, with only the steps before it complete

#### Scenario: Round again  {#s-a8db}
*Verification*: **executable**
- **GIVEN** a task at code
- **WHEN** it is completed to review and sent back to code twice
- **THEN** the history shows each time and the task is at code

#### Scenario: A branch stays  {#s-7328}
*Verification*: **executable**
- **GIVEN** a workflow where design and specs each need proposal, and a task at tasks with all three complete
- **WHEN** it is sent back to design
- **THEN** design is to be done again and specs stays complete

#### Scenario: Only complete steps  {#s-46be}
*Verification*: **executable**
- **GIVEN** a task at code
- **WHEN** it is sent back to code, to review and to none-such
- **THEN** each is refused listing the steps that can be chosen, and the task has not moved

#### Scenario: Only two outcomes  {#s-80b7}
*Verification*: **executable**
- **GIVEN** a task at a step
- **WHEN** flume task step reject ID is run
- **THEN** it exits with code 2 and names flume task step complete and flume task step back

#### Scenario: The sender holds it  {#s-191e}
*Verification*: **executable**
- **GIVEN** a task held by the agent scout, with a complete step
- **WHEN** the agent rook sends it back to that step, and then assigns it to the agent heron without --force
- **THEN** after the first, owner, assignee and agent are rook, the history ends with step_back, assign (field assignee, from scout, to rook) and comment, all by rook, and the git history gained one commit; and after the second heron holds it

#### Scenario: Sending back one's own task  {#s-9b43}
*Verification*: **executable**
- **GIVEN** a task held by the agent scout, with a complete step
- **WHEN** scout sends it back to that step
- **THEN** owner, assignee and agent are still scout, and the history ends with step_back and comment, with no assign between them

#### Scenario: The human sends it back  {#s-a173}
*Verification*: **executable**
- **GIVEN** a task held by the agent scout, with a complete step
- **WHEN** the human sends it back to that step
- **THEN** owner, assignee and agent are still scout, and the history ends with step_back and comment, with no assign between them

#### Scenario: A task nobody holds stays so  {#s-5a61}
*Verification*: **executable**
- **GIVEN** a task with a complete step whose task.yaml has no owner and no assignee
- **WHEN** the agent rook sends it back to that step
- **THEN** it has no owner and no assignee, and the history ends with step_back and comment, with no assign between them

#### Scenario: An open question stays  {#s-3c5b}
*Verification*: **executable**
- **GIVEN** a task at ship with draft complete, that its owner scout lent to the human for decision
- **WHEN** the agent rook sends it back to draft, and the human then returns it
- **THEN** after the first, the assignee is human, it is lent for decision, owner and agent are rook, the history ends with step_back, assign (field owner, from scout, to rook) and comment, and the comment starts with Step ship: sent back. Next: draft. Owned by rook, no longer by scout; still lent to human for decision.; and after the second rook holds it

#### Scenario: An open question on a task with no owner  {#s-6357}
*Verification*: **executable**
- **GIVEN** a task with a complete step, lent to the human for decision, with no owner
- **WHEN** the agent rook sends it back
- **THEN** rook is the owner, the task is still lent to the human, the assign entry is from empty to rook, and the sentence on the holder is Owned by rook; still lent to human for decision.

#### Scenario: The owner sends back its task with an open question  {#s-74df}
*Verification*: **executable**
- **GIVEN** a task with a complete step that its owner scout lent to the human for decision
- **WHEN** scout sends it back
- **THEN** owner, assignee, agent and what it is lent for are the same, there is no assign entry, and the comment has no sentence on the holder

#### Scenario: A third agent ends a loan to an agent  {#s-339c}
*Verification*: **executable**
- **GIVEN** a task with a complete step that scout lent to the agent heron for review
- **WHEN** the agent rook sends it back
- **THEN** rook is owner, assignee and agent, the task is not lent, and the assign entry has field assignee, from heron, to rook

#### Scenario: The owner ends its loan to an agent  {#s-487a}
*Verification*: **executable**
- **GIVEN** a task with a complete step that scout lent to the agent heron for review
- **WHEN** scout sends it back
- **THEN** scout is owner, assignee and agent, the task is not lent, and the assign entry has field assignee, from heron, to scout

#### Scenario: The agent a task is lent to sends it back  {#s-f153}
*Verification*: **executable**
- **GIVEN** a task with a complete step that scout lent to the agent rook for review
- **WHEN** rook sends it back, and then returns it
- **THEN** after the first, the task is still lent by scout to rook for review, with no assign entry, and after the second scout holds it

#### Scenario: The human sends back a lent task  {#s-6147}
*Verification*: **executable**
- **GIVEN** a task with a complete step that scout lent to the agent rook for review, and one that scout lent to the human for decision
- **WHEN** the human sends each back
- **THEN** owner, assignee, agent and what each is lent for are the same, and there is no assign entry

#### Scenario: A task that the human holds  {#s-bd3f}
*Verification*: **executable**
- **GIVEN** a task with a complete step that the human holds and that is not lent
- **WHEN** the agent rook sends it back
- **THEN** the task is at that step, owner and assignee are still human, there is no assign entry, the comment has no sentence on the holder, and holder in the JSON is empty

#### Scenario: A task that the human has lent to an agent  {#s-2ff7}
*Verification*: **executable**
- **GIVEN** a task with a complete step that the human owns and has lent to the agent heron for review
- **WHEN** the agent rook sends it back, and heron then returns it
- **THEN** after the first, the task is at that step, owner, assignee, agent and what it is lent for are the same, there is no assign entry, the comment has no sentence on the holder, and holder in the JSON is empty; and after the second the human holds it

#### Scenario: A task that the human has lent to themselves  {#s-f6eb}
*Verification*: **executable**
- **GIVEN** a task with a complete step that the human owns and has lent to the human for review
- **WHEN** the agent rook sends it back, and the human then returns it with --answer approved
- **THEN** after the first, the task is at that step, owner, assignee, agent and what it is lent for are the same, there is no assign entry, the comment has no sentence on the holder, and holder in the JSON is empty; and after the second the human holds it

#### Scenario: An agent of another project sends back a task that the human has lent  {#s-4731}
*Verification*: **executable**
- **GIVEN** an agent stray registered in another project, and a task with a complete step that the human owns and has lent to the agent heron for review
- **WHEN** stray sends it back to that step
- **THEN** it exits with code 0, the task is at that step, and owner, assignee, agent and what it is lent for are the same

### Requirement: A task is put at any step with the human's approval  {#r-51ae}
When flume task step go ID STEP is run by the human, or by an agent, named or not, with --consent TEXT holding the human's words, flume SHALL put the task at STEP, count STEP and every step that needs it as not complete and every step STEP needs, directly or not, as complete, leave its owner, its assignee and what it is lent for as they are, and add to the history a step_go entry; when TEXT is given and not blank, flume SHALL also add, in the same commit, one comment by whoever ran the command, which holds the line "Step changed from STEP (complete: STEPS) to STEP, with the human's consent." (none for a task at no step, and no brackets when no step was complete) and then TEXT, and a comment entry in the history after the step_go entry; without TEXT, or with a blank one, the human's move SHALL add no comment; and if an agent gives no TEXT or a blank one, then flume SHALL exit with code 1, change nothing and show the command with --consent, the task's ID and the step; while an unknown step or a resolved task SHALL be refused first, with the message the human gets.

*Intent*: i-1453

#### Scenario: The human skips ahead  {#s-ce29}
*Verification*: **executable**
- **GIVEN** a task at the first of four steps in a row
- **WHEN** the human runs flume task step go to the third and completes it
- **THEN** the task is then at the fourth, and it has no comment from the move

#### Scenario: Without the words it is refused  {#s-8dce}
*Verification*: **executable**
- **GIVEN** a task at a step
- **WHEN** an agent and an unnamed Claude Code agent run flume task step go without --consent, with an empty one and with a blank one
- **THEN** each exits with code 1 and shows flume task step go with the task's ID, the step and --consent "TEXT", and the task, its history and the commits are as before

#### Scenario: An agent puts a task at any step for the human  {#s-f427}
*Verification*: **executable**
- **GIVEN** a task at the second of four steps, owned by scout and lent to the human for decision
- **WHEN** another agent runs flume task step go to the last step with --consent and the human's words
- **THEN** the task is at that step, one comment by that agent holds flume's line, with the step it was at and the one complete, and then the words, one commit was made, the history ends with step_go and comment, both by that agent, and the owner, the assignee and what it is lent for are as before

#### Scenario: An agent moves a reopened task for the human  {#s-18a7}
*Verification*: **executable**
- **GIVEN** a task reopened after its last step
- **WHEN** an agent runs flume task step go with the human's words
- **THEN** the task is at that step, and the comment's line says that the step changed from none

#### Scenario: The human gives words for a move  {#s-85ca}
*Verification*: **executable**
- **GIVEN** two tasks at their first step
- **WHEN** the human runs flume task step go on one with --consent and a text, and on the other with a blank one
- **THEN** both are moved, the first has a comment by the human with flume's line, which has no brackets, and the text, and the second has no comment

#### Scenario: A move that cannot be made is refused first  {#s-3859}
*Verification*: **executable**
- **GIVEN** an open task at a step and a resolved task
- **WHEN** an agent without --consent, and then the human, put the first at a step its workflow does not have and the second at one it has
- **THEN** each exits with code 1, the agent gets the message the human gets, and nothing is changed

### Requirement: The last step closes the task, and closing it early as done needs the human's approval  {#r-3f22}
When the last step that was left to do is completed, flume SHALL close the task as done, leaving it no current step; anyone MAY drop a task and the human MAY close it as done with steps left; when an agent, named or not, runs flume task close ID --consent TEXT, TEXT holding the human's words, on a task with a step left to do, or on one whose project does not have its workflow, flume SHALL close it as done and add, in the same commit, one comment by that agent, which holds the line "Closed as done, with the human's consent. Steps left: STEPS." (or "Steps left: not known, as its project does not have workflow NAME."), for a task lent to the human followed on that line by what flume's line of a return says after its first sentence (r-da49: what the task was lent for, the document and the headings, and whether the document had changed), and then TEXT, and a comment entry in the history before the close entry, as it SHALL for the human when they give a TEXT that is not blank; if an agent gives no TEXT or a blank one for such a task, then flume SHALL exit with code 1, change nothing and show the command with --consent and the task's ID, beside the steps left and the other ways to end the work, or beside the command that chooses another workflow; if anyone gives --consent, also a blank one, for a task with no step left to do, one that has not started or an epic, then flume SHALL exit with code 1, change nothing and say to leave out --consent, while a resolved task and an epic with an open child SHALL be refused first, as without it; and a task reopened after its last step SHALL keep its steps complete and have no current step until flume task step back or go is used.

*Intent*: i-1453, i-5f01

#### Scenario: Completing the last step  {#s-3aaa}
*Verification*: **executable**
- **GIVEN** a workflow where design and specs each need proposal, and a task with only specs left of the two
- **WHEN** specs is completed
- **THEN** the task is resolved as done, its comment says the task is done, and finishing design earlier did not close it

#### Scenario: The project does not have the workflow  {#s-e410}
*Verification*: **executable**
- **GIVEN** a started task of a project that alone has its workflow
- **WHEN** it is moved to another project, an agent closes it as done without --consent, and its workflow is then changed with --consent
- **THEN** it keeps its workflow when it is moved, the close exits with code 1 naming flume task update ID workflow NAME and then flume task close ID --consent "TEXT", and the change puts it at the first step of the new workflow

#### Scenario: Closing with the workflow gone  {#s-cd06}
*Verification*: **executable**
- **GIVEN** two started tasks moved to a project that does not have their workflow
- **WHEN** an agent closes one with --consent and the human's words, and the human closes the other without words
- **THEN** both are resolved as done, the first with a comment whose line says that the steps left are not known, naming the workflow, and the second without a comment

#### Scenario: Without the words it is refused  {#s-4934}
*Verification*: **executable**
- **GIVEN** three tasks at their first step
- **WHEN** an agent and an unnamed agent close one as done without --consent, with an empty one and with a blank one, an agent drops one and the human closes one
- **THEN** the closes as done by agents are refused with code 1, naming the steps left, flume task step complete, --dropped and flume task close with the ID and --consent "TEXT", and change nothing, and the other two succeed

#### Scenario: An agent closes a task early for the human  {#s-2721}
*Verification*: **executable**
- **GIVEN** a task at the second of four steps
- **WHEN** an agent runs flume task close with --consent and the human's words
- **THEN** the task is resolved as done, one comment by that agent holds flume's line with the steps left and then the words, one commit was made, and the history ends with comment and close, both by that agent

#### Scenario: Closing a task that is lent says what the answer was about  {#s-e5fc}
*Verification*: **executable**
- **GIVEN** tasks with steps left owned by scout: two lent to human for decision about the heading Risks of their design, one lent to human with --standalone and one lent to rook about its design
- **WHEN** the design of the second is changed, and scout closes each with --consent and the human's words
- **THEN** every task is resolved as done with no field whose name starts with asked_; after the steps left, flume's line says for the first three that the task was lent to the human for decision, for the first two about design and the heading, and for the second alone that the document had changed since it was asked; and for the last it says nothing of a loan

#### Scenario: The human gives words for a close  {#s-9afb}
*Verification*: **executable**
- **GIVEN** two tasks with steps left
- **WHEN** the human closes one with --consent and a text, and the other with a blank one
- **THEN** both are resolved as done, the first with a comment by the human that holds flume's line and the text, and the second without a comment

#### Scenario: Consent where none is needed  {#s-05c7}
*Verification*: **executable**
- **GIVEN** a task that has not started, one whose workflow has no steps, one reopened with every step complete, an epic with no open child, an epic with an open child and a resolved task
- **WHEN** an agent and the human run flume task close on each with --consent, with a text and with a blank one
- **THEN** each exits with code 1 and changes nothing; the first four say to leave out --consent, and the last two give the message they give without it

#### Scenario: Reopened after the last step  {#s-57e1}
*Verification*: **executable**
- **GIVEN** a task closed by completing its last step
- **WHEN** it is reopened, flume task step is run and it is sent back to a step by an agent
- **THEN** flume task step exits with code 1, naming on standard error flume task step back, flume task step go and, for an agent, --consent "TEXT", and the task is then at the step named
