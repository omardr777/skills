# Claude Code Skills

Personal collection of [Claude Code](https://docs.anthropic.com/claude-code) skills.

Each subfolder is one skill. Drop it into `~/.claude/skills/` and restart Claude Code — the skill auto-registers and `/<skill-name>` becomes a slash command.

## Skills in this repo

### [coursework](./coursework)

University coursework traced to the rubric: Word reports, paper reviews, revisions graded by fresh sub-agent reviewers, submission checks and group slides. Needs `python-docx`; PDF export needs Microsoft Word on macOS. Uses `talk-deck` for slides.

### [talk-deck](./talk-deck)

Plan and build a live-talk slide deck as one offline HTML file: story interview first, then style, build and revision. Needs Node 22+ and Chrome.

### [factory](./factory)

A software factory with memory. It takes a task (a prompt, a Linear issue or a GitHub issue) and runs it through context → spec → build → gate → parallel review (code, QA, security) in a fix loop. It then merges the change or hands it to a human with a visual change report. A retro step after every job writes lessons, conventions and decisions to a per-project memory. That memory is recalled by file path and full-text search for later jobs.

Requires [Bun](https://bun.sh) and, for PRs, an authenticated `gh` CLI. Run `/factory init` once per repo, then `/factory "<task>"` or `/factory LIN-123`. Run `factory dashboard` to open a local web page that shows jobs and memory.

## Install one skill

```bash
git clone https://github.com/omardr777/skills.git
cp -R skills/talk-deck ~/.claude/skills/
# restart Claude Code
```

## Install all skills

```bash
git clone https://github.com/omardr777/skills.git ~/skills-source
for d in ~/skills-source/*/; do
  name=$(basename "$d")
  [ -f "$d/SKILL.md" ] && cp -R "$d" ~/.claude/skills/
done
```

## Update later

```bash
cd ~/skills-source && git pull
# then re-run the cp commands above
```
