# Goals: scheduled autonomous work (`goal_engine.shio`)

A **goal** is the goal engine's unit of scheduled work, including one-off, windowed, and recurring tasks.
A **recurring task is a recurring goal**: for example, "every Sunday clean up the repository" or
"check the server logs every 2 days at 06:00". Goals can also run once or in named windows, such as
"tonight, explore a new app idea" or "fix GitHub issues from 05:00 to 10:00". Goals are
Markdown files a person can read, edit, diff and version; the workspace scheduler (plain code, no
LLM) decides when they run.

```
LLM (receptionist)  interprets the request  ──► create_goal / update_goal (validated by code)
                                                     │
.agentspace/goals/active/<id>/goal.md  ◄─────────────┘   ◄── or a person edits the file
        │  rescan (every tick, content hash = revision)
GoalScheduler.tick()  ── windows, misfires, retries, stop policy, limits ──►  Workspace.add_task
        │                                                                          │
.agentspace/.runtime/ledger.json  ◄──── task_finished listener / inspect_task ◄────┘
```

| File | What it is |
|---|---|
| `goal_time.shio` | calendar math, IANA zones (zoneinfo footer or built-in table), POSIX TZ rules, DST |
| `goal_frontmatter.shio` | the YAML subset of the front matter: reader and writer |
| `goal_engine.shio` | `GoalSpace` (the tree), validation, `GoalLedger` (runtime state), `GoalScheduler` |
| `goal_tools.shio` | the agent operations: `get_goals`, `create_goal`, `update_goal`, `set_goal_status`, `run_goal_now` |
| `goals.shio` | the CLI: `shz miniagent.goals ...` |
| `agentspace_template/` | what `goals init` creates; a goal already in another status folder is not recreated as a proposed duplicate |
| `goals_selftest.shio` | 246 checks, fake host + fake clock, no LLM |

## The tree

```text
.agentspace/
  preferences/scheduling.md       timezone, named windows ("tonight"), default window / duration
  preferences/resource-policy.md  background limits, interactive reservation, stop defaults
  goals/<status>/<id>/goal.md     the definition: front matter + instructions
  goals/<status>/<id>/plan.md     optional plan / checklist (agents keep it current)
  goals/<status>/<id>/history.md  one entry per run, written by the scheduler
  projects/<project>/project.md   context, paths; policy.md rules; monitors.md signals
  templates/                      starting points
  state/                          generated summaries only
  .runtime/ledger.json            runtime state (revisions, windows, runs, events) - .gitignore'd
  .runtime/requests/*.json        run requests from other processes (CLI, router)
```

`<status>` is the folder: `proposed`, `active`, `paused`, `completed`, `cancelled`,
`archived`. Only `active/` runs. A front matter `status:` that disagrees is a warning; the
folder wins. Moving the folder is the status change (the CLI and the tools do exactly that).
Duplicate folders with the same id are collapsed to the last one in `GOAL_STATUSES` order,
which is the definition `rescan()` applies; `find()` uses the same folder, so edits and the
scheduler never point at different copies.
Sub-day `every` schedules accept whole-minute intervals from `1m` through `23h59m`, start at goal activation (or local midnight on `start_date`), and do not need a named window or clock time. Intervals of `1d` or longer remain whole local-calendar days.

The Node's own Workspace finds its tree at `std.user_path()/miniagent/node/.agentspace` or through
`--agentspace <dir>`; each project workspace has its own `.agentspace`, and every registered
workspace scheduler runs in the background. `--no-goals` turns the Node's own scheduler off.

## `goal.md` — schema 1

```markdown
---
id: github-issue-resolution        # optional, must equal the folder name
title: Resolve eligible GitHub issues
project: shizoscript3              # optional: .agentspace/projects/<project>/
priority: normal                   # low | normal | high | urgent (urgent ignores background limits)
schedule:
  type: windowed                   # once | recurring | windowed | manual
  # Choose either a weekday set or an interval:
  # days: weekdays                 # recurring/windowed: [monday, ...] | daily | weekdays | weekends
  every: 5m                        # recurring/windowed: whole-minute intervals under 1d, or whole days; INSTEAD of days
  date: 2026-10-20                 # once only
  window: tonight                  # a named window from preferences/scheduling.md, or:
  start: "05:00"                   #   local wall time (quote it)
  end: "10:00"                     #   end <= start crosses midnight; or duration: 2h
  timezone: Europe/Berlin          # default: preferences timezone
  start_date: 2026-10-01           # optional bounds; with `every` it is also the phase
  end_date: 2026-12-31
  misfire: run_if_open             # run_if_open | skip | catch_up
policy:
  max_parallel_workers: 1          # work runs of this goal at the same time (1..8)
  repeat_in_window: true           # windowed default: run again while the window is open
  max_runs_per_window: 6
  min_remaining: 20m               # no new run with less time left
  stop_policy: checkpoint          # drain | checkpoint (finish gracefully; no stop) | cancel (at window end)
  checkpoint_grace: 15m
  max_attempts: 3                  # consecutive failures per window
  retry_backoff: 10m
  stall_timeout: 30m               # no agent action this long: stop + retry (default: preferences)
  verify: true                     # a verification run checks the acceptance criteria
  dry_run: true                    # write the prompt to history.md, dispatch nothing
  pause_stops: false               # pausing also applies the stop policy to a running run
  plan_updates: allow              # allow | propose | deny (may the worker edit plan.md)
  allow: [read, edit, test, commit, push_branch, open_pull_request]
  require_approval: [merge, release, deploy, delete, force_push]   # the default
---

# Objective ... (the instructions the worker gets, verbatim)
```

Scalars: `yes/no/true/false/on/off`, integers, `null`, everything else is a string. Times
must be quoted (`"05:00"`) to stay YAML-portable; unquoted works here too. Unknown fields are
a warning, not an error — **including keys inside `schedule:` / `policy:`**, so a
`schedule.interval: 2d` (a key the scheduler does not read) is reported as
`unknown field 'schedule.interval' (ignored)` instead of silently running daily.

### Validation

Every change is parsed and validated before it applies. An invalid edit is reported **once**
(console, node notification → routers → Telegram) with the file and line, and the **last valid
revision stays active** — also after a restart (the ledger keeps its text).
`shz miniagent.goals validate` runs the same checks.

### Revisions and edits

- Revision = a hash of the file content. The ledger stores the text of the applied revision,
  so `goals diff <id>` shows what changed, and every change is an event
  (`definition_added`, `definition_changed`, `definition_invalid`, `status_changed`,
  `definition_removed`, with the actor: `file`, `agent`, `scheduler`).
- A window and each run record the revision they started with. Edits apply from the next run;
  a running task is never rewritten.
- Agents write through `GoalSpace.write_goal(id, data, body, status, expected_revision)`:
  validated first, written atomically (tmp + rename), refused when the file changed since
  `expected_revision` (no silent overwrite of a human edit).

## Windows

A window starts on a local day at `start` and ends at `end` (next day when `end <= start`) or
after `duration`.

`days` is a weekday set (`[monday, ...]`, `daily`, `weekdays`, `weekends`). Alternatively, `every`
is a whole-minute interval below one day (for example `5m`, `30m`, `2h`) or a whole-day interval
from `1d` to `365d`. `days` + `every` together is an error; `every` on `once`/`manual` is an error;
a bare `2` (it would mean minutes in a duration) and a mixed interval such as `36h` are errors.
Sub-day intervals repeat continuously from the exact activation time (or from local midnight on
`start_date`) and cannot be combined with `window`, `start`, `end` or `duration`. Day intervals
keep their local-calendar behavior: `start_date` sets the phase, otherwise the local day the goal
became active does (a plain edit does not slide the cadence, moving the folder into `active/`
re-anchors it). `every: 2d` + `start: "06:00"` is "every 2 days at 6:00 in the morning": gaps of
exactly 2 local days, across month boundaries and DST.

Daylight saving time:

- a start inside the spring gap moves forward (02:30 → 03:30 CEST), it is never skipped;
- a start inside the autumn overlap takes the first occurrence, it never runs twice;
- a 22:00-06:00 window is 9 h on the fall-back night and 7 h on the spring-forward night;
- a window inside the spring gap keeps its length (02:00-03:00 → 03:00-04:00 CEST).

Time zones are POSIX rules: the system zoneinfo file's footer (Linux, macOS), else the built-in
table in `goal_time.shio` (Windows), or a POSIX string given directly
(`CET-1CEST,M3.5.0,M10.5.0/3`). Only the current rule of a zone is known, which is what
scheduling a few weeks ahead needs.

## Scheduler

`GoalScheduler(space_or_path, host = None, opts = None)` is bound to one
workspace's `.agentspace`; `opts` may contain `workspace_id`, `tick_ms` and `notify`.
It exposes `root` and `workspace_id`. `start()` runs `tick()` every 15 s on its own
thread, and `update()` is a synchronous alias for one `tick()`. Two things do not wait for
the tick: a run requested in the scheduler's own process (`request_run`: "Run now" of the web
interface, a tool of an agent) and the end of one of its runs (the finished listener) wake
the loop, so a manual task starts and is settled within a moment, not within 15 s.

1. **Rescan** the tree (definitions, status folders, preferences).
2. **Settle runs**: terminal task events (`Workspace.add_task_finished_listener`) are
   stored once per taskid; `inspect_task` polls return `finished` / `failed` /
   `question` / `stopped`, a definitive not-found is `lost`, and a transient
   exception / `None` / other result is `unknown` and keeps the run open. Each run
   is settled at most once; repeated ticks do not duplicate terminal reports or
   notifications. `finished` → success (and a verification run if `verify`);
   `question` → the window is `blocked` and the owner is asked; `failed` / `lost` → retry after
   `retry_backoff` while `max_attempts` allows; a stop the scheduler asked for is no failure.
   Another run of a blocked / failed window (`max_parallel_workers` > 1) is still settled,
   follows the stop policy and counts as background work.
   A running task with no agent action for `stall_timeout` (`Workspace` task `last_update_ms`)
   is stopped and counts as a failed attempt — a deterministic watchdog, no LLM check.
3. **Window end**: no new runs; the owner is told once that the window has run out. Open runs
    follow the stop policy — `drain` lets them finish (no update, no stop), `checkpoint` sends an
    update ("save your progress, report what is left, finish gracefully") and, after
    `checkpoint_grace`, sends one more gentle "finish now" reminder — it never stops the task —
    `cancel` stops at once and names that policy. A stop request / window end is not a failure:
    the run stays open until the host reports it; a window whose only run was stopped that way
    closes as done, not failed (unless another run of the window failed).
4. **Activate** due windows exactly once — the key is `goal id @ window start (UTC)`, stored
   before anything is dispatched, so restarts and repeated ticks never duplicate a window.
   A window that started while the scheduler was down follows `misfire`: `run_if_open` (start
   late while it is still open), `skip` (record it as skipped), `catch_up` (the latest missed
   window runs once, now, for the original length; older ones are only recorded). A window that
   ended unseen is recorded as `missed` and reported. Windows before the goal became active,
   or before its schedule last changed (an edit of the times, a named window or the time zone
   in the preferences), are never "missed". The ledger keeps 300 closed windows, and always
   those the scheduler still looks back at (8 days; two intervals for a sub-day `every`).
5. **Dispatch** runs within the limits: `max_background_tasks` (node), free workspace task
capacity minus `reserve_interactive_workers`, no new run within `yield_after_interactive` of
    the owner's last request (`Workspace.background_capacity()`; a manual run, `goals run` /
    "Run now", is such a request itself and does not wait for it), per goal
    `max_parallel_workers` (over all its windows: a manual run or a catch-up waits for the run
    that is working). `Workspace.background_capacity()` reports the idle seconds since the
    last interactive session prompt; a goal dispatch itself is created with `interactive=false`
    and does not reset that idle time. A run is
   written to the ledger before `add_task` (outbox): after a crash it is found and settled as
   `interrupted`, then retried while its window is open. A dispatch the host **refuses** (no
   taskid) is a failed attempt: `dispatch_failed` in the ledger **and** a notification to the
   owner naming the goal, the run and the time of the next attempt (or that none is left) — the
   owner does not have to wait for `max_attempts` to run out to learn that nothing can start
   on this node.

After every tick that changed something, `state/overview.md` is rewritten: every goal with
its schedule, current or next window, last outcome and file (generated, never read back).

A once-goal whose window succeeded moves to `goals/completed/`. Every activation, missed
window, blocked run, verification failure and invalid edit is a node notification
(`notify_user` → routers → Telegram) and an entry in `history.md`. A plain finished run has
exactly one terminal task message: the task's `task_finished` event carries the report, and the
scheduler does **not** add a second `[notify]` for it. A refused dispatch is notified as well —
ledger event `dispatch_failed`, no `history.md` entry, because no run started.

### Status changes and running work

| Change | New windows | A run working right now |
|---|---|---|
| → `paused` | none | continues (`pause_stops: true`: stop policy) |
| → `completed` / `archived` | none | continues |
| → `cancelled`, folder deleted | none | stopped |

### The worker prompt

`build_prompt()`: title, window and minutes left, revision, the instructions, `plan.md`, the
project files, the previous run's report (or the tail of `history.md`), the other runs of the
goal, the rules (allowed actions, actions that need the owner's approval, branch / worktree
only, plan updates, never edit `goal.md` / `.runtime`) and the Mind topic of the goal
(`.megamind/goal_<id>/`, memory across runs). `goals run <id> --dry-run` prints it.

## Natural language (receptionist tools)

The receptionist (`roles/receptionist/ROLE.md`, "Scheduled goals") turns requests into
structured calls; code validates them.

| Tool | Does |
|---|---|
| `get_goals()` | local time, time zone, named windows, defaults, precedence rules, the goals (read from the files and the ledger when the scheduler object never ticks: a workspace worker) |
| `create_goal(title, instructions, schedule_type, date?, days?, every?, window?, start?, end?, duration?, timezone?, ..., activate?)` | validated create; refuses the same id and near duplicates (`allow_duplicate=yes` overrides); `activate` missing → `active` (creating activates; `activate=no` keeps it `proposed`); goals that allow merge/release/deploy/delete stay `proposed` |
| `update_goal(id, revision, ...)` | changes only the given fields; refuses a stale revision; a given field replaces the stored one it excludes (`start` ↔ `window`, `end` ↔ `duration`, `days` ↔ `every`, a sub-day `every` → window and times) |
| `set_goal_status(id, status)` | the folder move |
| `run_goal_now(id)` | queues a run (the tick thread starts it) |

On a node without a goal system (no `.agentspace`) every one of these tools answers
`ok = false` with the reason; the receptionist relays that answer to the owner instead of
quietly starting the work as a normal task.

Precedence: an explicit time in the request > a named window from the preferences >
`default_window`. Preferences are only changed by the owner.

## CLI

```
shz miniagent.goals init | list | show <id> | validate [id] | next <id> [n]
shz miniagent.goals run <id> [--dry-run] | history <id> [n] | diff <id> | status
shz miniagent.goals pause|resume|cancel|complete|archive|propose|activate <id>
                    [--root <dir>]   (default std.user_path()/miniagent/node/.agentspace)
```

The CLI never writes the ledger: `run` drops a request file that the workspace scheduler consumes.

## Router / Telegram

`ai_goals` (router_api.md) lists and controls the goals of a node; `Router.goals(node?)`,
`Router.goal_action(action, goal, node?)`, router role tool `get_goals`, Telegram `/goals`
and `/goal <run|pause|resume|cancel|archive> <id> [node]`. Creating goals goes through the
normal routing: the router delegates the request, the node's receptionist owns the goal.

The node info (`AINodeInfo` / `ai_info`) advertises `goals = 1|0` — the Node's own Workspace runs
a scheduler — so `Router.nodes_summary()`, the router role's `get_nodes` and Telegram `/nodes`
show per node whether scheduled work is possible there. On a node without an `.agentspace` every
goal tool answers `ok = false` with the reason ("Goals are not enabled on this node: start it in a
folder with an .agentspace (shz miniagent.goals init) or with --agentspace <dir>."); the
receptionist relays that text into its turn report, and the router agent says it in its
`finish(report)` — a scheduling request that cannot become a goal is reported, never quietly
turned into plain work.

## Not done yet (issue #477 phases)

- Leases / heartbeats for workspace sessions on other nodes, cross-node dispatch and capability-based
  allocation (phase 2 / 5): runs are local to the workspace that owns the `.agentspace`.
- PostgreSQL / multi-node shared ledger: the ledger is one JSON file per node.
- Recursive planning budgets and project monitors (phase 6): `monitors.md` is documentation.
- Dashboards (phase 7): `goals list/status`, `/goals`, `state/overview.md` and `history.md`
  are the views today.
