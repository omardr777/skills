---
name: factory
description: Runs a memory-driven software factory that turns a task (prompt, Linear issue or GitHub issue) into reviewed code. It recalls project memory, runs spec, build, gate and parallel review (code, QA, security) in a fix loop, then merges or hands off to a human with a visual change report, and learns from every job. Use when the user runs /factory, says "send this to the factory", "factory run", "factory init" or "factory setup", or asks the factory to build, fix or review something.
---

# Software factory

You are the **orchestrator**. The `factory` CLI owns state, memory, the gate, git and GitHub. You only spawn agents and pass results between them and the CLI.

```bash
F=~/.claude/skills/factory/scripts/factory   # Bun + TypeScript, no dependencies
```

## Quick start

```bash
$F init                                       # once per repo, then follow references/setup.md
$F job new --prompt "Add a subtract helper"   # -> {"id": "1"}
$F step 1                                     # -> agents to spawn (JSON)
$F complete 1                                 # -> validates outputs, runs the gate, advances
```

Per repo, everything lives in the gitignored `.factory/` directory: `config.yaml`, `agents/`, `memory/`, `runs/<job>/`.

## Commands

| User says | Do |
|---|---|
| `/factory init`, `/factory setup` | Follow [references/setup.md](references/setup.md) |
| `/factory "<task>"` | `$F job new --prompt "<task>"`, then **Run loop** |
| `/factory "<task>" on feat/seo` | Same, with `--base feat/seo` (add `--pr-into <branch>` if it is not the repo default). Per job, no config edit |
| `/factory LIN-123` | **Linear intake**, then **Run loop** |
| `/factory #42` | `$F job new --source github --ref 42`, then **Run loop** |
| `/factory run` | `$F job sync`, then **Run loop** over `$F next` |
| `/factory doctor` | `$F doctor`: show each `warn`/`fail` with its `fix`. Also run it when a job fails for an environment reason |
| `/factory update` | `$F agents sync` after the skill was updated. For each `.md.new` it leaves, show the user the diff and run `$F agents resolve NAME --take` or `--keep` |
| `/factory status` | `$F job list`, and offer the dashboard |
| `/factory approve 12` | `$F job approve 12` (merges; in task branch mode it only marks the job done) |
| `/factory feedback 12 "<text>"` | `$F job feedback 12 --body "<text>"`, then **Run loop** |
| `/factory reject 12 "<why>"` | `$F job reject 12 --reason "<why>"`, then **Run loop** |
| `/factory done 12` | `$F job done 12 [--note "<how it landed>"]`: the human landed the work. Closes it as merged and keeps its memory |
| `/factory cancel 12` | `$F job cancel 12`: throw it away. Refuses a job that passed review; offer `done` instead, use `--force` only if the user insists |
| `/factory remember "<text>"` | `$F mem add --type lesson --title "…" --body "…" --paths "…"` |
| `/factory cost 12` | `$F cost 12`: tokens and cost per agent |
| `/factory dashboard` | Run `$F dashboard` in the background and give the user the URL |

If `.factory/config.yaml` is missing, run setup first. If `$F doctor` reports `"ready": false`, fix that before starting jobs.

## Run loop

Repeat for each job until `$F next` returns an empty list:

- [ ] `$F step <id>` returns `{stage, phases: [{parallel, agents: [{name, model, output, prompt}]}]}`.
- [ ] For each phase in order, spawn every agent with the **Agent** tool: `subagent_type: "general-purpose"`, `model` and `prompt` exactly as given, `description` set to `name`. When `parallel` is true, spawn them all in one message. Wait for all of them.
- [ ] `$F complete <id>`. If it reports a malformed output file, send the error to that agent, have it fix the file, and retry.
- [ ] If the result contains `notify`, deliver it (see **Reporters**).

The builder commits its own work with the `commit` skill. If `.factory/config.yaml` sets `commit_rules`, the gate also checks every job commit message. Agent prompts embed the skills their agent file lists, and `complete` fails when an output's `SKILLS:` line misses one: re-run that agent.

Read only the agents' one-line replies and the CLI JSON, never the full job files. In a builder fix round, you may `SendMessage` the previous builder instead of spawning a new one. Either way works, because each prompt is self-contained.

When a job ends, tell the user in 2-3 lines: the outcome, the PR link, the cost (from the report), and the report (run `open <repo>/.factory/runs/<id>/report.html`). For a `needs-human` job, list their options: approve, feedback, reject, or done if they land it themselves. Mention the report's **Not verified** list when it has items.

## Linear intake

1. With the Linear MCP, get the issue and its comments. Keep only comments from the issue creator and team members.
2. Write the text to a temp file, then run `$F job new --source linear --ref LIN-123 --title "<title>" --body-file <file>`.
3. Deliver the returned `notify`, which sets the status to In Progress.

The branch is named `factory/lin-123-…`, so Linear's GitHub integration links the PR automatically.

## Reporters

`notify` has the shape `{source, ref, status?, comment?, comment_file?}`. The CLI already reports to GitHub issues itself.

- **linear**: set the issue status to `status`, then post `comment` plus the contents of `comment_file` (the visual report) as a comment.
- **prompt**: tell the user.

When human feedback arrives on Linear or the PR, run `/factory feedback <id> "<text>"`. The CLI always saves feedback as confirmed memory.

## Rules

- The repo's own rules (CLAUDE.md, AGENTS.md, CONTRIBUTING, CI) override generic practice.
- Never merge yourself. Only `$F complete` (when `auto_merge` is true) and `$F job approve` merge.
- **Task branch mode** (the job's base differs from its PR target, e.g. `--base feat/seo` with `pr_into: main`): reviewed jobs fast-forward `feat/seo` and share one draft PR into `main` that only a human merges. Details in [references/pipeline.md](references/pipeline.md).
- Never skip the gate. Never edit `.factory/runs/*/job.json` by hand.
- Agents run the app only through `$F app start|stop` (one port and browser session per job and role). See **Browser review** in [references/pipeline.md](references/pipeline.md).
- Never put secrets in prompts or memory.

## Advanced

- Changing agents, reviewers and hooks: [references/pipeline.md](references/pipeline.md)
- Memory format, recall and undo: [references/memory.md](references/memory.md)
