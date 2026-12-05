# Pipeline

## Stages

```
context → spec → build → gate → review ⟲ (fix, at most max_rounds) → decide → retro → report → merged | needs-human | rejected | needs-info
```

The CLI runs the gate inside `complete` after a build. You cannot remove the gate, decide, retro or report stages.

The builder writes the code and commits it with the `commit` skill.

## Agent skills

An agent file can list skills in its frontmatter: `skills: [react-coding-style, simplify, commit]`. The CLI puts a "Your skills (required)" section at the top of that agent's prompt. For each skill with a `~/.claude/skills/<name>/SKILL.md`, the section embeds the file's body. A skill without a file (a built-in such as `simplify`) gets a line telling the agent to invoke it with the Skill tool. The agent's output must have a `SKILLS: <names>` line, right after its first line, listing every one of those skills. `complete` fails if the line is missing or misses a skill; re-run that agent. Only agents that ran this stage are checked. The CLI removes the line from `report.md` before posting the report.

## Agent files

Each repo has its own editable copies in `.factory/agents/<name>.md`. The CLI falls back to the copies in this skill's `agents/` directory.

When the skill updates, `factory agents sync` brings the new prompts in with a three-way merge against `.factory/agents/.base/` (the skill version each copy came from), so the repo's own edits stay. A conflict, or a copy made before sync existed, gets a `<name>.md.new` instead; settle it with `factory agents resolve NAME --take|--keep`. Every sync is a commit in `.factory`'s git, so it can be undone.

```markdown
---
role: performance
model: sonnet                 # or {low: haiku, medium: sonnet, high: opus}, picked by job risk
output: round-{{round}}/review-perf.md
when:                         # "always", or any one of these matching
  surfaces: [perf]            # from the SURFACES line in spec.md
  paths: ["src/lists/**"]     # matched against the branch's changed files
  risk: ">=medium"
skills: [react-coding-style]  # optional, see Agent skills
---
Prompt body. Available variables: {{job}} {{job_dir}} {{worktree}} {{branch}} {{base_sha}}
{{round}} {{round_dir}} {{output}} {{factory}} {{repo}} {{changed_files}} {{fix_files}} {{commit_rules}} {{outcome}} {{browser}}
```

What the CLI expects as each output's first line:

| Agent | First line |
|---|---|
| spec | `DECISION: ACCEPT\|NEEDS-INFO\|REJECT`, followed by `RISK:` and `SURFACES:` lines |
| builder | `STATUS: READY\|BLOCKED`, followed by a `SKILLS:` line |
| reviewer | `VERDICT: PASS\|CHANGES` |
| approver | `APPROVE\|ESCALATE`, followed by a `REASON:` line |
| retro | a JSON file `{summary, ops}` (format in references/memory.md) |

Any agent can add a `USED: <memory ids>` line. The CLI logs it, and the report shows which recalled memories were actually used.

## Add a reviewer

1. Copy `.factory/agents/reviewer-code.md` to `reviewer-<x>.md`.
2. Change its role, its checks, its `output` (`round-{{round}}/review-<x>.md`) and its `when` rule.
3. Add `reviewer-<x>` to `reviewers:` in `.factory/config.yaml`.

## Hooks

To run extra agents between stages, add them to `config.yaml`:

```yaml
hooks:
  - {after: build, agent: docs-writer}   # runs before the reviewers
```

## Config

These keys live in `.factory/config.yaml`:

- `gate.commands` — the repo's checks. They run in the job's worktree, and the branch cannot change them.
- `commit_rules` — optional. When set, the gate checks every job commit and fails with one line per broken rule; on the fix round the builder resets to the job's base and recommits with the commit skill:
  ```yaml
  commit_rules:
    subject_pattern: '^(feat|fix|refactor|perf|docs|test|chore|build|ci|style|revert)!?: \S'
    forbid: ["—", "–"]             # not allowed anywhere in the message
    trailer: "Co-Authored-By: "    # every commit needs a line starting with this
  ```
- `gate.skip` — checks deliberately not run, as `[{what, reason}]` (e.g. a test whose code is on an unmerged branch). Every report lists them under **Not verified**.
- `pr_rules.forbid` — lines containing these are dropped from PR bodies and PR comments the factory writes (default: Claude Code attribution lines).
- `max_rounds` — fix rounds allowed before the job goes to a human.
- `base_branch` — where job branches start from and land. Override per job with `job new --base <branch>` (and `--pr-into <branch>`); the job keeps its own values.
- `pr_into` — the branch a human merges into (default `main`). When it differs from `base_branch`, task branch mode is on: no job branches or job PRs on GitHub; jobs fast-forward `base_branch` and share one draft PR `base_branch -> pr_into` that the factory opens or reuses but never merges or closes.
- `auto_merge` — off by default. Ignored in task branch mode.
- `merge_method`.
- `escalate_paths` — a diff that touches these always goes to a human.
- `protected_paths` — the gate fails if the branch modifies these.
- `recall` — token budgets for recalled memory.
- `linear.statuses` — Linear status names.
- `app` — how reviewers run the app (see **Browser review**): `dev_command`, `url` (default `http://localhost:{{port}}`), `ready_timeout_seconds`, `port_base` (default 5100).
- `budget_usd` — optional cap on each job's agent cost. Once reached, the job starts no more fix rounds and goes to a human (a job whose reviewers all passed still reaches decide, with the budget as an escalation reason). Unknown cost never blocks.
- `prices` — USD per million tokens by model-id substring (`input`, `output`, `cache_write_5m`, `cache_write_1h`, `cache_read`). Defaults are Anthropic API list prices; on a subscription read the result as API-equivalent cost.

## Not verified

Agents write `NOT-VERIFIED: <what> - <why>` for anything they could not check here: a local service is down, no browser to drive the UI, code that lives on another branch. These are environment gaps, not code problems: they never count as CHANGES and are not an escalation reason on their own. The CLI collects them (latest round per agent), adds `gate.skip` entries, and appends a **Not verified** section to the report, so the human knows exactly what to check by hand.

## Browser review

With `app.dev_command` set and the `agent-browser` CLI installed (`npm install -g agent-browser && agent-browser install`), the UI reviewer and QA (for UI changes) drive the real app. The `{{browser}}` variable gives them the exact steps:

- `factory app start ID --role ui|qa|builder` runs `dev_command` in the job worktree on a port unique to the job and role (`{{port}}` and `$PORT` are set), waits until `url` answers, and prints it. `factory app stop` kills that process group and whatever still listens on that port, never by name. `complete` and the end of a job stop anything left running.
- Each role uses its own browser session (`job-<id>-<role>`), so parallel reviewers never share a browser.
- Screenshots go to `round-N/shots/<role>-<screen>-desktop|phone.png`; the report shows them.
- Without `agent-browser`, the agents use a browser tool they have (Claude in Chrome, a built-in browser pane, a Playwright MCP). That browser is shared and may be the user's own, so only one reviewer drives it (`reviewer-ui` if enabled, else QA), in tabs it opens itself.
- No dev command, or no browser tool at all: the agent reviews the code and writes a `NOT-VERIFIED` line. Agents never sign in or submit real forms.

## Cost

`factory cost ID` (also run by the report) reads the Claude Code transcripts of the job's agents, sums tokens per agent and model, and prices them with `prices`. It counts the factory's agents, not the orchestrator session. The report shows a cost tile and a per-agent table; the dashboard shows the last computed total.

## Ending a job

| Command | Stage | Memory |
|---|---|---|
| `job approve ID` | merged (task mode: on the task branch) | deferred memory applied |
| `job done ID [--note]` | merged (landed by hand) | deferred memory applied |
| `job reject ID --reason` | rejected (after retro + report) | rejection saved as a lesson |
| `job cancel ID [--force]` | cancelled | deferred memory dropped; refuses a job that passed review |
