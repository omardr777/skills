# Memory

Memory lives in `.factory/memory/`, one markdown file per entry. `.factory/` is its own local git repo, so every write is a commit you can undo.

| Type | ID | Written by | When it is written |
|---|---|---|---|
| map | `MAP` (always recalled) | init, retro | when the job merges |
| convention | `C-0001` | init, retro, human | when the job merges |
| decision | `D-0001` | init, retro, human | when the job merges |
| lesson | `L-0001` | retro, human | immediately |
| history | `J-0001` | CLI | when the job ends |

```markdown
---
id: L-0004
type: lesson
title: Refresh tokens before expiry
tags: [auth, security]
paths: ["src/auth/**"]
confidence: inferred        # human feedback is always "confirmed"
source: job:12
---
Body: reusable knowledge, never a story about one job.
```

## Recall

`$F mem query [--text T] [--paths a,b] [--type lesson,convention] [--budget N]`

Entries are ranked in this order:

1. Pinned entries.
2. Entries whose `paths` globs match the given files.
3. Entries whose tags match the agent's role.
4. Full-text matches (SQLite FTS5).

Results are cut off at the token budget.

The CLI recalls memory automatically at two points:

- The context agent gets entries that match the issue text, then queries again by path.
- Reviewers and fix-round builders get entries that match the files actually changed.

## Writes

Agents write memory through `retro.json`, using these ops:

- `add`
- `update {id}`
- `supersede {id}` (archives the old entry and links it to the new one)
- `archive {id}`

Limits:

- At most 5 agent ops per job. Ops with `source: "human"` have no limit.
- Every write is secret-scanned.

By hand:

```bash
$F mem add --type convention --title "…" --body "…" --paths "src/x/**"
$F mem update L-0004 --body "…"
$F mem archive L-0009 --reason "obsolete"
$F mem list | $F mem show ID
$F mem log | $F mem revert <sha>      # undo any write
```

The dashboard (`$F dashboard`) can also browse, edit, archive and undo entries.
