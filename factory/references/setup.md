# Factory setup (`/factory init`, `/factory setup`)

Goal: a working factory in a few minutes. Ask few questions; recommend an answer for each; "accept defaults" must always work.

## 1. Detect (no questions)

```
$F init        # creates .factory/, nested git, default agents + config, gitignores .factory/ and .worktrees/
```

The JSON shows `stack`, `gate_candidates`, `knowledge_files`, `ci_workflows`, `remote`, `gh_authenticated`, `has_ui`, `dev_command_candidate`, `agent_browser`. Also skim the CI workflow files: the commands CI runs are the best gate candidates.

## 2. Interview (max 4 questions, one AskUserQuestion call; a 5th only if `has_ui`)

1. **Gate**: "Run these checks on every build?" — list detected commands (prefer CI's). Options: accept / edit.
2. **Reviewers**: defaults code, QA, security (+ ui if `has_ui`). Offer 1-2 stack-specific extras only if clearly useful (e.g. Expo → mobile/RTL reviewer, Supabase → RLS check, public API → breaking-change reviewer).
3. **Auto-merge**: off (recommended until you trust it) / on for low+medium risk.
4. **Linear** (only if a Linear MCP is available): which team, and confirm status names (In Progress / In Review / Done / Canceled).
5. **Browser review** (only if `has_ui`): "Reviewers start the app with this command and drive it in a browser?" Show `dev_command_candidate` (`{{port}}` is filled per job). Options: accept / edit / no (UI stays NOT-VERIFIED). Needs a dev server that works without real secrets. If `agent_browser` is false, add: install it with `npm install -g agent-browser && agent-browser install`.

Then edit `.factory/config.yaml` (gate.commands, reviewers, auto_merge, linear, `app.dev_command` (and `app.url` if the app is not at `http://localhost:{{port}}`); for a task branch set `base_branch: feat/<task>` and keep `pr_into: main`) and create any extra reviewer agent files (copy `reviewer-code.md`, change role, checks, output name and `when`). Add project-specific `escalate_paths` if obvious (e.g. `supabase/migrations/**`).

## 3. Seed memory

Spawn ONE agent (sonnet) with this task, run from the repo root:

> Seed the software factory memory for this repo. Read the knowledge files {knowledge_files}, CI workflows, package manifests, and explore the structure (use indxr MCP tools if available). Then write memory with the factory CLI `~/.claude/skills/factory/scripts/factory`:
> 1. MAP: `factory mem update MAP --body-file <file>` — under 120 lines: purpose, stack, top-level layout with one line per module, entry points, how to run/test/lint/build, gotchas. Only what code search cannot easily tell.
> 2. CONVENTIONS: for each real, enforced rule found in CLAUDE.md/AGENTS.md/CONTRIBUTING/lint config: `factory mem add --type convention --title ... --body ... --paths "<globs it applies to>" --source init`. Max ~15. Skip generic advice.
> 3. DECISIONS: for each ADR / documented decision: `factory mem add --type decision ...`. Max ~10.
> Do not invent rules. Reply with counts.

Finally run `$F doctor` and `$F mem list`, and show the user a short summary: anything `doctor` flags (with its fix), gate commands, reviewers, auto-merge, memory counts, and how to start: `/factory "<task>"` or `/factory LIN-123`.

Optional later (only if the user asks): mine past merged PR review comments into lessons.
