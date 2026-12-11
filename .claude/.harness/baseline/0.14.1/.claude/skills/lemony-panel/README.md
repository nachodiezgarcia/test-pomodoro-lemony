# The lemony panel

This folder is the lemony panel, a Claude Code mod. It draws a band above the
prompt and a pane beside the chat with the lemony task in hand and the step it
is on. `/lemony` opens the pane.

## The pane's tabs

The pane has five tabs, each on a key: 1 Task, 2 Plan, 3 Project, 4 Settings,
5 Help. The keys work while the pane holds the focus; on the Task tab, while a
question with numbered options is open, a digit answers it instead. A button
with a key of its own shows that key before its label (`[ p: Read the plan ]`),
and it too works while the pane holds the focus.

- **Task**: the task in hand, the step it is on, and what it waits for.
- **Plan**: once the task's plan is written, what it will build and the
  calls the agent made in it, a numbered list in which `[ Show ]` opens a
  call in place. While the gate waits for you, the Task tab
  says there is something to read before code (what will be built
  and how many calls the agent made), with a `[ Read the plan ]`
  button (key `p`) that opens this tab; not while a permission, a
  question dialog or a discovery waits in its place. The plan's text
  is drawn as the chat draws it.
- **Project** and **Settings**: described below.
- **Help**: lemony's commands, those that fit the moment first.

## Who looks after it

lemony installed it, and lemony keeps it current: `lemony update` brings the
new version, merges any edit you made to these files, and restores a file you
deleted. Do not edit the files by hand unless you mean to carry the edit from
one release to the next.

## Having less of it

- **The band**: in the pane's Settings tab, choose to show it always, only when
  the task needs you, or never. Your choice is kept across sessions, for you, in
  every project that has the panel, as are the pane's language and its being
  closed. The band's × hides it for this session only.
- **The pane**: it opens by itself when a session starts on a wide terminal.
  Once you close it, it stays closed in later sessions; `/lemony` or the band's
  Open button opens it again.

## Each agent's model

The Settings tab holds its settings in groups, each under its title. The last one lists
each lemony agent (Planner, UI Designer, Implementer, Reviewer, Architect, Spike Runner)
with its model. Where the pane is wide enough it is a table, a
column for each choice (Session, Fable, Opus, Sonnet, Haiku), and you press the ball of the
one you want; in a narrower pane each agent has one line, and a press moves it to the next
choice.

- **Session**, the default: lemony leaves the agent's model alone, and Claude Code picks it
  as it always has (your session's model, or `CLAUDE_CODE_SUBAGENT_MODEL` if you set it).
- **A model**: the panel writes it into each dispatch of the agent, from the next one on. A
  dispatch that already names a model keeps it. Claude Code still has the last word: with
  `CLAUDE_CODE_SUBAGENT_MODEL_FORCE` set, a model mix chosen in `/model`, or a model your
  organisation does not allow, the agent runs on the model Claude Code would have used.

The choices are yours, kept across sessions in every project that has the panel, and
nothing of them reaches the repository or your teammates. A session already open when you
choose in another one picks the choice up after `/clear`. They also apply to headless runs
(`claude -p`) in a project that has the panel. The Orchestrator is your session itself: its
row shows the model `/model` sets.

## When you correct the agent

When you correct the agent and it thinks your correction makes the result worse, it
tells you at that moment and goes on with what you asked. A line above the prompt says
`▲ Your change has a cost:` and the cost in a sentence, which a terminal cuts where the
row ends; the pane's Task tab has the same notice at its top, whole. The panel does not
open the pane for it: the band's Open button does, and a notice with no task above it
has an Open button of its own.

- **Talk it over with the agent** puts a message about that cost in your prompt, in place
  of what you had typed there, and sends nothing: you send it, or change it first. It
  does not stop work under way: for that, press Esc as you always can.
- **Got it** closes the notice. A later correction's notice replaces an earlier one.

The panel gives your session a tool of its own for this, `correction_cost`, and it is the
agent that decides when a correction has a cost. The tool asks the agent to say the cost
in its reply too; when it does not, the cost is still in the conversation as the call of
the tool. The tool's description goes with each request of your session (some 640
characters), in a headless run (`claude -p`) too, where nothing is drawn. Sub-agents do
not have it.

A band set to show only what needs you also shows a notice. With the band set to never,
or hidden with its ×, the notice is on the Task tab only.

## Switching it off

- For yourself: `claude plugin disable lemony-panel@skills-dir`. This is kept
  in your user settings, so it applies in every project of yours that has the
  panel.
- For the whole team: `claude plugin disable lemony-panel@skills-dir --scope project`.
  This writes `enabledPlugins` in the project's `.claude/settings.json`, which
  is committed.

## What it reads

In an interactive session the panel reads GitHub through `gh` on a timer (once a
minute, and every few seconds while a check runs), also while its pane is closed,
at the end of each turn, and at once when you press Refresh under the task's
box, where the panel says when GitHub was last read. In a headless run (`claude -p`) a plain prompt starts
no timer and reads nothing, but `/lemony` or `/define` given as the prompt still
reads: `/define` the branch through `git`, `/lemony` the task's files and GitHub.
While the task's PR is open, the panel also reads its unresolved review comments
(the threads GitHub calls conversations).
When the session's last turn offers to hand the task to a teammate, the panel
reads the people the repository's issues can be assigned to, at most once every
ten minutes.

The Project tab lists the repository's open lemony tasks, each with who has it
and whether it waits for you, for a teammate or for a designer. A feature cut
into parts is one row, with how many parts it has and how many are merged, and
its open parts under it, each with the parts it still waits for. It reads them
from GitHub when you open the tab, when `/lemony` opens the pane on it, once a
minute while the pane is open on that tab, and when you press Refresh there; on
the other tabs, and with the pane closed, it reads nothing of them. A reading
is one `gh issue list` call for the tasks and one for the plans of the cut
features; when a plan has parts opened and not yet merged or dropped by its
rows, one `gh api graphql` call more reads their issues, which say whether each
part merged since and which parts it depends on. The first reading also asks GitHub who you are, once,
when the Task tab's own reading has not said. The list holds open issues only: a
task whose pull request merged while its closeout has not run is listed by its
folder in your checkout. Its filters and its search field narrow what was read
and read nothing more. Where the project keeps its tasks elsewhere, or `gh`
could not read GitHub, the tab lists the task folders of your checkout; once a
list has been read, a reading that fails keeps it and says what went wrong.

## What it writes to GitHub

The panel writes nothing to GitHub but one thing: when a check of the task's PR
fails, its Re-run button asks GitHub to re-run the failed jobs, through
`gh run rerun --failed`, and only when you press it. No other button writes to
GitHub: the ones that answer the session put text in the prompt, and you send
it.
