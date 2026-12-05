import { existsSync } from "node:fs";
import { join } from "node:path";
import { loadConfig } from "./config";
import { agentsStatus } from "./agents";
import { hasAgentBrowser } from "./app";
import { detect } from "./setup";
import { git, repoRoot, sh } from "./util";

type Level = "ok" | "warn" | "fail";
interface Check { check: string; level: Level; detail: string; fix?: string }

/** Everything the factory needs in this repo, with a fix for each gap. "fail" blocks jobs; "warn" limits them. */
export function doctor(from = process.cwd()) {
  const checks: Check[] = [];
  const add = (check: string, level: Level, detail: string, fix?: string) => checks.push({ check, level, detail, ...(fix ? { fix } : {}) });
  add("bun", "ok", `bun ${Bun.version}`);

  let root: string;
  try {
    root = repoRoot(from);
  } catch {
    add("git repo", "fail", "not inside a git repository", "run the factory from a git repository (git init)");
    return summary(checks);
  }
  add("git repo", "ok", root);

  const remote = git(["remote", "get-url", "origin"], root);
  if (remote.code !== 0) add("remote", "warn", "no origin remote: jobs stay local, no PRs", "git remote add origin <url>");
  else {
    add("remote", "ok", remote.out);
    if (/github\.com/.test(remote.out)) {
      const gh = sh(["sh", "-c", "command -v gh >/dev/null && gh auth status"], { cwd: root });
      if (gh.code !== 0) add("github cli", "fail", "gh missing or not signed in: the factory cannot open PRs", "install the GitHub CLI, then: gh auth login");
      else add("github cli", "ok", "signed in");
    }
  }

  const fdir = join(root, ".factory");
  if (!existsSync(join(fdir, "config.yaml"))) {
    add("factory", "fail", "not set up in this repo", "/factory init");
    return summary(checks);
  }
  const cfg = loadConfig(fdir);
  add("factory", "ok", fdir);

  for (const b of new Set([cfg.base_branch, cfg.pr_into])) {
    const local = git(["rev-parse", "--verify", "-q", b], root).code === 0;
    const onRemote = git(["rev-parse", "--verify", "-q", `origin/${b}`], root).code === 0;
    if (!local && !onRemote) add(`branch ${b}`, "fail", "set in config.yaml but does not exist", "create it, or change base_branch / pr_into");
  }

  if (!cfg.gate.commands.length) add("gate", "warn", "no gate commands: builds are not checked", "set gate.commands in .factory/config.yaml (the commands CI runs)");
  else add("gate", "ok", cfg.gate.commands.join(" && "));

  if (detect(root).has_ui) {
    if (!cfg.app?.dev_command)
      add("ui: dev server", "warn", "app.dev_command not set: UI is never driven in a browser", "set app.dev_command in .factory/config.yaml, e.g. 'npm run dev -- --port {{port}}'");
    else add("ui: dev server", "ok", cfg.app.dev_command);
    if (hasAgentBrowser()) add("ui: browser", "ok", "agent-browser (isolated browser per reviewer)");
    else
      add(
        "ui: browser",
        "warn",
        "agent-browser not installed: one reviewer uses a browser tool the agents have (e.g. Claude in Chrome), or the UI stays unverified",
        "npm install -g agent-browser && agent-browser install",
      );
  }

  const stale = agentsStatus(fdir).filter((s) => s.state !== "local-only");
  if (stale.length) add("agent prompts", "warn", stale.map((s) => `${s.agent}: ${s.state}`).join(", "), "factory agents sync");
  else add("agent prompts", "ok", "in step with the skill");

  add("budget", "ok", cfg.budget_usd ? `$${cfg.budget_usd} per job` : "no cap (set budget_usd to cap each job's agent cost)");
  return summary(checks);
}

function summary(checks: Check[]) {
  const fails = checks.filter((c) => c.level === "fail").length;
  const warns = checks.filter((c) => c.level === "warn").length;
  return { ready: fails === 0, fails, warns, checks };
}
