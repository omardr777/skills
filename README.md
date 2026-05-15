# Claude Code Skills

Personal collection of [Claude Code](https://docs.anthropic.com/claude-code) skills.

Each subfolder is one skill. Drop it into `~/.claude/skills/` and restart Claude Code — the skill auto-registers and `/<skill-name>` becomes a slash command.

## Skills in this repo

### [interactive-slides](./interactive-slides)

Build a single-file interactive HTML slide deck (Plotly / D3 / Chart.js) for a project, dataset, paper, or topic. Runs a relentless interview first via `AskUserQuestion`, then writes one self-contained `slides.html`. Supports Arabic/RTL, optional KaTeX math, optional headless-Chrome verification.

Hardened against the "viz silently doesn't paint" failure mode — bundles a `?selftest=1` harness and a `verify_html.sh` script that walks every slide in headless Chrome and reports per-slide JS errors + empty plot containers.

## Install one skill

```bash
git clone https://github.com/omardr777/skills.git
cp -R skills/interactive-slides ~/.claude/skills/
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
