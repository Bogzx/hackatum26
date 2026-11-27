---
name: herdr
description: "Default subagent mechanism. Use whenever subagents are mentioned or requested, including spawning, delegating to, communicating with, or monitoring them. Also use for explicit Herdr pane, agent, tab, workspace, or command operations. Requires HERDR_ENV=1."
---

# Herdr

Herdr is the default subagent mechanism. Use it for subagent requests even when the user does not name Herdr. A mention alone does not authorize spawning; create agents only when requested or needed for authorized work.

## Gate and command discovery

Before inspecting or controlling a session:

```bash
test "${HERDR_ENV:-}" = 1
```

If it fails, say you are outside Herdr and stop. Do not target the user's focused session from outside.

The installed CLI is authoritative. Run `herdr --help`, then only the relevant command group without a subcommand:

```text
herdr agent
herdr pane
herdr workspace
herdr tab
herdr worktree
herdr terminal
herdr notification
herdr integration
herdr session
```

Group help can exit 2; do not chain discovery with `&&`. Never run bare `herdr` (launches/attaches), or probe a mutating subcommand by omitting arguments (creation can execute with defaults).

## Targeting and safety

- Prefer `--current`, explicit IDs, or unique live agent names; omitted targets may use someone else's focused pane.
- Caller context: `$HERDR_WORKSPACE_ID`, `$HERDR_TAB_ID`, `$HERDR_PANE_ID`.
- IDs are opaque. Parse JSON responses; never predict IDs or derive them from sidebar order.
- Preserve `$PWD` and use `--no-focus` for background creation. Default to a sibling pane; create another tab, workspace, worktree, or cwd only when requested.
- Do not close resources you did not create without permission. Never kill the main Herdr process; stop a server/session only when explicitly requested. Use named test sessions for isolated experiments.
- Most commands return JSON; server errors are JSON on stderr with exit 1, syntax errors exit 2.

## Inspect

```bash
herdr agent list
herdr pane current --current
herdr pane list --workspace "$HERDR_WORKSPACE_ID"
herdr pane layout --current
herdr workspace list
herdr tab list --workspace "$HERDR_WORKSPACE_ID"
```

A pane is a terminal; an agent is its recognized occupant. Use pane commands for shells/processes and agent commands for identity-aware prompts and lifecycle waits. Agent targets are unique live names or hosting pane IDs, not terminal IDs or kinds.

## Start and communicate with an agent

Inspect layout first. Split wide panes right, narrow/tall panes down; avoid repeated splits that leave unusable dimensions.

```bash
herdr pane split --current --direction right --cwd "$PWD" --no-focus
# Read PANE from .result.pane.pane_id.
herdr agent start worker --kind pi --pane PANE
herdr agent prompt worker "TASK" --wait --timeout 120000
herdr agent read worker --source recent-unwrapped --lines 120
```

Use the requested kind; `herdr agent` lists supported kinds. Names must be unique and match `[a-z][a-z0-9_-]{0,31}`. Native agent arguments go after `--` in `agent start`.

### Pi model selection (including Luna)

Herdr agent kinds identify applications, not models. Luna is a Pi model, not a Herdr kind or a standalone executable. Do not infer model unavailability from `herdr agent` kinds or `command -v luna`.

Discover available models with `pi --list-models luna` (or the requested model name), then pass the exact provider/model through native arguments. Verified on this installation:

```bash
herdr agent start luna-worker --kind pi --pane PANE -- --provider openai-codex --model gpt-5.6-luna --thinking medium
```

A plain `--kind pi` uses Pi defaults and may launch Astra instead. Verify the returned launch argv and the agent's status bar with `herdr agent read`; never label a default-model worker Luna. Model availability can change: use the live model list, not this example alone. Read the installed Pi documentation before changing Pi configuration or integrations.

### Orchestrator ownership

When the user designates the main assistant as orchestrator, it directly creates, prompts, monitors, and collects results from each worker. Assign bounded specialist tasks and tell workers not to spawn or manage other agents. Do not delegate coordination to a worker without user permission. Keep explicit agent/pane IDs and output paths so progress and failures remain traceable.

`agent start` needs an existing shell pane at its interactive prompt; it never creates layout. Success means the expected agent is detected and ready (default timeout 30 seconds). On `agent_not_ready`, inspect the retained name before proceeding.

```bash
herdr agent get worker
herdr agent read worker --source recent-unwrapped --lines 120
herdr agent wait worker --timeout 120000
herdr agent send-keys worker esc
# Interrupt only when intended:
herdr agent send-keys worker ctrl+c
```

- `idle`: ready, tab seen; `done`: ready after unseen background work; `working`: active; `blocked`: approval/question UI; `unknown`: unclassified, not proof of completion. Focusing marks work seen; reads do not.
- `prompt --wait` and plain `wait` settle on idle/done/blocked. Use `--until STATUS` only for a specific state requirement. Waits track lifecycle, not individual turns; avoid prompting an already-working agent when turn completion matters.
- On wait failure or blocked state, inspect `get` and `read`. Ask the user before answering approvals/questions; wait for readiness before prompting.
- `agent_prompt_stalled` means no lifecycle change was observed within five seconds. A fast reply can still have succeeded: read the transcript before retrying, to avoid duplicate work. This occurred in a Pi communication test.
- Prompts handle bracketed paste and Enter automatically. `send-keys` accepts logical keys.

## Run a shell command

Create a sibling pane as above, then:

```bash
herdr pane run PANE "COMMAND"
herdr pane wait-output PANE --match "EXPECTED TEXT" --timeout 120000
herdr pane read PANE --source recent-unwrapped --lines 120
```

`run` sends text and Enter. `wait-output` searches existing output immediately; use `--regex` instead of `--match` for regex. Without a timeout it can wait indefinitely.

Read sources: `visible` = viewport, `recent` = wrapped output, `recent-unwrapped` = joined soft wraps (preferred), agent-only `detection` = detection snapshot. Use `--format ansi` only when styling matters.

If increasing `--lines` cannot recover a completed response, alternate-screen output may have left the available buffer. Ask the agent to write its complete response as Markdown in a temporary directory and return only the path; read that file. Use this fallback only after a failed transcript read.

## Layout and other operations

Use group help for exact flags, supported operations, and less common metadata/reporting commands.

```text
pane:      get, layout, process-info, neighbor, edges, focus, resize, zoom,
           rename, split, swap, move, close, input, send-text, send-keys
agent:     get, rename, focus, attach, explain
workspace: list, create, get, focus, rename, close, report-metadata
tab:       list, create, get, focus, rename, close
worktree:  list, create, open, remove
terminal:  attach, session control, session observe, title set, title clear
notification: show TITLE [--body TEXT] [--sound none|done|request]
integration: status, install KIND, uninstall KIND
session:   list, attach NAME, stop NAME, delete NAME
```

Creation IDs: workspace returns `.result.workspace`, `.result.tab`, `.result.root_pane`; tab returns `.result.tab`, `.result.root_pane`; split returns `.result.pane`.

After `pane move`, use `.result.move_result.pane.pane_id` or the live agent name. Cross-workspace moves change the pane ID; `.result.move_result.previous_pane_id` is no longer a general target.

Direct terminal attach detaches with `ctrl+b q`; `ctrl+b ctrl+b` sends literal Ctrl+B. Attach/control may require `--takeover`; do not take over another client's control without permission.
