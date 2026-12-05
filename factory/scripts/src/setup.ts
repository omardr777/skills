import { existsSync, readdirSync, copyFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_CONFIG } from "./config";
import { ensureDir, factoryDir, git, HOME_FACTORY, toYaml, readJson, readText, repoRoot, sh, SKILL_DIR, writeAtomic, writeJson } from "./util";
import { commitMemory } from "./mem";
import { recordBase } from "./agents";
import { doctor } from "./doctor";

export function detect(root = repoRoot()) {
  const has = (p: string) => existsSync(join(root, p));
  const head = git(["symbolic-ref", "--short", "refs/remotes/origin/HEAD"], root);
  const base = head.code === 0 ? head.out.replace(/^origin\//, "") : git(["rev-parse", "--abbrev-ref", "HEAD"], root).out || "main";
  const remote = git(["remote", "get-url", "origin"], root);
  const gh = sh(["gh", "auth", "status"], { cwd: root });

  const stack: string[] = [];
  const gate: string[] = [];
  let ui = false;
  let dev: string | null = null;
  if (has("package.json")) {
    const pkg = JSON.parse(readText(join(root, "package.json"), "{}"));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    const pm = has("bun.lock") || has("bun.lockb") ? "bun" : has("pnpm-lock.yaml") ? "pnpm" : has("yarn.lock") ? "yarn" : "npm";
    const run = (s: string) => (pm === "npm" ? `npm run ${s}` : `${pm} run ${s}`);
    const x = pm === "bun" ? "bunx" : pm === "pnpm" ? "pnpm exec" : pm === "yarn" ? "yarn" : "npx";
    stack.push(`node (${pm})`);
    if (deps.expo) stack.push("expo / react-native");
    if (deps.next) stack.push("next.js");
    if (deps.react) stack.push("react");
    if (deps.typescript) stack.push("typescript");
    ui = !!(deps.react || deps.vue || deps.svelte || deps.expo || deps.next || deps["react-native"]);
    const s = pkg.scripts ?? {};
    for (const k of ["lint", "typecheck", "type-check", "tsc"]) if (s[k]) gate.push(run(k));
    if (!s.typecheck && !s["type-check"] && !s.tsc && has("tsconfig.json")) gate.push(`${x} tsc --noEmit`);
    if (s.test && !/no test specified/.test(s.test)) gate.push(pm === "bun" && s.test === "bun test" ? "bun test" : run("test"));
    if (s.build && !deps.expo) gate.push(run("build"));
    // A guess for app.dev_command; setup confirms it with the user. {{port}} is filled per job and role.
    if (deps.expo) dev = `${x} expo start --web --port {{port}}`;
    else if (s.dev) dev = `${pm === "npm" ? "npm run dev --" : run("dev")} --port {{port}}`;
    else if (s.start && ui) dev = `${pm === "npm" ? "npm start --" : run("start")} --port {{port}}`;
  }
  if (has("pyproject.toml")) {
    stack.push("python");
    gate.push("ruff check .", "pytest -q");
  }
  if (has("go.mod")) {
    stack.push("go");
    gate.push("go vet ./...", "go test ./...");
  }
  if (has("Cargo.toml")) {
    stack.push("rust");
    gate.push("cargo clippy -- -D warnings", "cargo test");
  }
  const knowledge = ["CLAUDE.md", "AGENTS.md", "CONTEXT.md", "CONTRIBUTING.md", "README.md", ".cursorrules", ".github/CODEOWNERS", "docs/adr", "docs/decisions"].filter(has);
  const ci = has(".github/workflows") ? readdirSync(join(root, ".github/workflows")).map((f) => `.github/workflows/${f}`) : [];
  return {
    root,
    base_branch: base,
    remote: remote.code === 0 ? remote.out : null,
    gh_authenticated: gh.code === 0,
    stack,
    has_ui: ui,
    dev_command_candidate: dev,
    agent_browser: sh(["sh", "-c", "command -v agent-browser"]).code === 0,
    gate_candidates: gate,
    knowledge_files: knowledge,
    ci_workflows: ci,
  };
}

export function init(force = false) {
  const root = repoRoot();
  const f = factoryDir(root);
  const det = detect(root);
  const created = !existsSync(join(f, "config.yaml"));
  for (const d of ["memory/conventions", "memory/decisions", "memory/lessons", "memory/history", "agents", "runs"]) ensureDir(join(f, d));
  for (const a of readdirSync(join(SKILL_DIR, "agents"))) {
    const dst = join(f, "agents", a);
    if (!a.endsWith(".md")) continue;
    if (force || !existsSync(dst)) {
      copyFileSync(join(SKILL_DIR, "agents", a), dst);
      recordBase(f, a.slice(0, -3));
    }
  }
  if (created) {
    // prices stay in code (updated with the skill); set them in config.yaml only to override.
    const { prices: _prices, ...defaults } = DEFAULT_CONFIG;
    const cfg = { ...defaults, base_branch: det.base_branch, pr_into: det.base_branch, reviewers: [...DEFAULT_CONFIG.reviewers, ...(det.has_ui ? ["reviewer-ui"] : [])] };
    writeAtomic(join(f, "config.yaml"), `# Software factory config. Edit freely, or run /factory setup.\n${toYaml(cfg)}`);
  }
  if (!existsSync(join(f, "memory", "map.md")))
    writeAtomic(join(f, "memory", "map.md"), `---\nid: MAP\ntype: map\ntitle: Project map\npinned: true\n---\n\n(Filled by /factory init.)\n`);
  writeAtomic(join(f, ".gitignore"), "runs/\n*.lock\n*.tmp-*\n*.md.new\n");
  if (!existsSync(join(f, ".git"))) git(["init", "-q", "-b", "main"], f);
  commitMemory(f, created ? "factory init" : "factory re-init");

  // outer repo ignores the factory
  const gi = join(root, ".gitignore");
  const cur = readText(gi);
  const add = [".factory/", ".worktrees/"].filter((l) => !cur.split("\n").some((x) => x.trim() === l));
  if (add.length) appendFileSync(gi, `${cur && !cur.endsWith("\n") ? "\n" : ""}\n# software factory\n${add.join("\n")}\n`);

  // multi-repo dashboard registry
  ensureDir(HOME_FACTORY);
  const reg = join(HOME_FACTORY, "repos.json");
  const repos: string[] = existsSync(reg) ? readJson<string[]>(reg) : [];
  if (!repos.includes(root)) writeJson(reg, [...repos, root]);

  return { created, factory: f, gitignore_added: add, ...det, doctor: doctor(root) };
}
