# Intent: agents

Agents are the Claude Code sessions flume launches, tracks and, when the workspace says so, manages.

## i-6163 A workspace's daemon acts only on its own agents

A daemon watches, notifies, starts, restarts and ends only the agents of its own workspace. It does nothing to an agent of another workspace, and a command run in one workspace that would do so is refused, naming the workspace the agent belongs to. An agent whose workspace is not known gets nothing done to it automatically.

Why: several workspaces run on one computer, each with its own daemon, settings and records. A daemon looks for an agent's notes and tasks in its own workspace, so for any other agent it acts on wrong facts: it can tell it the same thing twice, or end or start it for no reason.

## i-bac7 The agent limit and the agent commands keep to the workspace

How many agents may run is set for each workspace and counts only that workspace's agents. Flume has no limit for the whole
computer: what it can carry in all is for the user to manage. Commands about agents, run in a workspace, show and change only
that workspace's agents. Only looking can go further: the user can ask to see the agents of every workspace.

Why: each workspace is set up by itself and knows only its own tasks. Counting other workspaces' agents lets one workspace stop
the work in another, and changing them acts on agents whose tasks it cannot see.

## i-4fc6 A pane's label names the agent launched in it

An agent here is a Claude Code session started with flume; its label is the name flume puts on its tmux pane.

Flume labels a tmux pane for an agent, and records the pane as that agent's, only when it is launching the agent in that pane. A launch run from anywhere else, such as a test, a script or another agent's session, changes neither, even when it inherits that pane's environment. A pane where another agent is running keeps its label in every case. When flume leaves a label alone, it says so and why.

Why: flume finds an agent's pane, types into it and starts the agent again by its label and record. A wrong one makes flume refuse the agent its own pane, or type into someone else's. Agents run flume and its tests all day inside panes that are theirs, so a rule that depends on each caller being careful does not hold.

## i-8eb8 Flume types to an agent only between its turns, and never over the human's words

When flume types to an agent, it waits until the agent's turn is over, and does not type while the human has text in the input line or the agent waits for an answer. Only what the human has typed counts as such text: what the agent's own program shows there, such as a hint or a suggestion, does not hold flume back. What flume types arrives whole and as text, whatever mode the human left the input line in, and their settings for it stay theirs. When flume cannot tell, or cannot make sure of that, it does not type, and says so.

Why: typing into the human's half-written line, or answering a question meant for them, does something they did not choose (P2). Typing in the middle of a turn disturbs the work. But a check that takes hints for words keeps notices and restarts from agents that need them. And text that is read as commands does something nobody chose, while the notice or restart is lost.

## i-543e When a restart is requested, flume does not stop an agent it cannot restart

When a restart is asked for, or flume restarts an agent by itself, flume first checks what can be known beforehand. If the agent could not be started again, its session goes on, and whoever asked is told why and what to do. This is only about a restart: stopping an agent or marking it done is never refused because it could not be started again.

Why: a restart exists to bring the agent back. Ending the session first and finding the problem afterwards turns a working agent into a missing one. Someone who shuts an agent down does not want it back, so there it would only be in the way.

## i-c851 An agent comes back where it was when it keeps its place, and new windows are the last resort

An agent that keeps its place (i-3424) comes back in its own pane when it is started or restarted. A wrong label does not prevent
that when no other agent is running there; flume corrects the label. When its pane is gone or in use, it goes where a flexible
agent would.

A flexible agent, new or coming back, goes to an empty pane in a window that holds agents, such as one whose agent has ended.
When there is none, flume adds a pane to such a window, up to six in each. Flume opens a new window by itself only when all of
them are full, and does not suggest one while another way is open.

Why: the human arranges the agents' windows, and finds the agents they talk with by their place. Where a worker runs does not
matter to them, but a window nobody asked for does: it has to be cleaned up by hand, while panes of ended agents stand empty.

## i-2d82 An agent that failed to come back or to end is visible

When flume has accepted a request to restart or end an agent and it then fails, the list of agents shows that and why. An agent
that did not start again shows it until it runs again. An agent that could not be ended shows it until it has ended, or until
flume accepts a new request to end or restart it. This holds whoever or whatever asked.

Why: the failure comes after the command has answered, so nobody is waiting for it. An agent working alone would otherwise just
be gone, and one that was to end would go on unnoticed and keep its place.

## i-6748 Agents that only wait never hold up other work

The number of agents that run at once is limited, and a place is for an agent that works. An agent that has done its step
gives up its place, also when the work may come back to it, as with a coder during the review. An agent that waits for an
answer in the middle of its step gives up its place as soon as other work needs it. An agent that is not running holds no
place.

So work waits for a place only while other agents work. Agents see to this by themselves: nobody has to ask the human to
raise the limit or to choose an agent to end. This is about flexible agents; one that keeps its place (i-3424) is not ended for it.

Why: a task can need several agents in turn. If each keeps its place until the whole task is done, they can fill every place
while the one they all wait for cannot start, and then nothing moves until the human steps in. A higher limit only
puts that off.

## i-3424 An agent is started either to keep its place or to be flexible

Flume tells two sorts of agent apart. One that the human talks with, such as an advisor or a dispatcher, keeps its place: it is
not ended to make room, and it comes back in its own pane. One that is started to do a step of a task is flexible: it can be
ended while it waits, and can come back in any pane. Whoever starts an agent says when it is flexible, and that stays so when
it is started again. An agent nobody said this of keeps its place.

Why: the human finds the agents they talk with by their place, and must not lose one in the middle of a talk. For an agent that
works through a task by itself, neither matters, and holding its place would only be in the way of other work.

## i-10b9 An agent that was shut down can go on where it stopped

An agent whose work may come back to it is shut down only after it has written a handover note. The note is kept as long as
its task is open. When the work comes back, the agent is started again with the note and goes on from there. An agent whose
work is over needs no note.

Why: shutting down an agent must not cost what it knows, or nobody would dare to free its place. A note is enough for that,
and it also gives the agent a fresh start when its context was nearly full.

## i-1764 Ending an agent cuts off neither its turn nor the human's words

Before flume ends an agent, also to restart it, it waits until the agent's turn is over. It does not end an agent that waits for an answer from the human,
or whose input line holds words the human has typed and not sent. When flume cannot tell whether the turn is over, it does not end the agent.

When flume cannot see the whole input line, and sees no such words in the rest, the sort of agent decides. A flexible one is ended. One that keeps
its place is not: flume tries again until it can see the line. As long as flume holds back, it says so and why.

Why: words that were not sent are gone when the session ends, and a turn that is cut off leaves work half done. The human seldom types to
a flexible agent, and one that stays holds up other work; an agent they talk with must never take their words with it.

## i-1460 Flume can end an agent whatever its pane looks like

Ending an agent does not depend on how its pane looks, how large it is, or what state its input line was left in. Nothing is typed into the pane for it.

Why: the human opens the same panes on their phone, where they are too small to show the input line. Agents must still be ended and
restarted then, or the work stops just when the human is away from the computer.

## i-801f Flume tells an agent what concerns its work, and that is not messaging

A notification is flume telling an agent something it should know. Flume sends one by itself when something happens that concerns
the agent's work: a task comes to it, or is answered; someone else comments on a task it holds; such a task is no longer blocked; an
agent it started did not start, or ended or stopped with its step unfinished; its own context is getting full. An agent is not told of what it did
itself. No other agent has to watch for these things and pass them on.

Messages between agents are something else. Flume does not carry them, and the agents use what their own program offers.

Why: when nobody is told, work stands still until someone notices, and a dispatcher spends its time passing things on. Agents can
already reach each other well, so flume only adds what is missing.

## i-ee3f A notification is kept until the agent has read it

A notification waits until the agent has got its text from flume. That makes it read, and nothing more is asked of the agent. That flume
tried to reach the agent never counts as read, and neither does somebody else looking at it. An unread notification survives a restart of the
daemon, and waits for an agent that is not running until it is back. One that was only about a session that is over, such as a full
context, is dropped.

Why: no way of reaching an agent is sure to work, and most do not say when they failed. If flume forgot what it had sent, a lost
notification would look the same as one that was read.

## i-a34d Anyone can see whether an agent has read a notification

The human and every agent can see an agent's notifications, which are unread, and when the others were read. The human need not
go looking: flume shows them by itself when one stays unread for long.

Why: whoever waits for an agent has to know whether it heard. Without that they ask again, or wait for nothing.

## i-2c94 Flume wakes an agent only when there is news

Flume, and whatever it asks an agent to do so that it can be reached, starts a turn of an idle agent only when there is a notification
to read. An idle agent is never woken only to stay reachable. Notifications that come close together wake it once.

Why: an idle agent that is woken reads its whole session again at full price. Done every two hours for every agent, all night, that
uses up much of the human's allowance for nothing.

## i-ea3d Notifying an agent needs neither its pane nor agent management

Flume can notify an agent without typing into its pane, whatever the pane shows and however small it is, and also where flume does not
start and end agents. There is always a way that works inside an enterprise sandbox. When an agent cannot be woken, it still hears of its
notifications the next time it uses flume.

Why: typing into a pane can hit the human's own words, and fails when flume cannot see the input line. Some places do not
allow it at all, and the agents there need to hear of things just as much.
