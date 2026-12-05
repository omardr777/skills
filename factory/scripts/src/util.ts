import { existsSync, mkdirSync, openSync, closeSync, unlinkSync, readFileSync, writeFileSync, renameSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { homedir } from "node:os";

export const SKILL_DIR = resolve(import.meta.dir, "../..");
export const HOME_FACTORY = join(homedir(), ".factory");
/** Where installed skills live (`<name>/SKILL.md`); agent files name them in `skills:`. */
export const SKILLS_HOME = join(homedir(), ".claude", "skills");

export class FactoryError extends Error {}
export function die(msg: string): never {
  throw new FactoryError(msg);
}

/** Run a command, return {code, out, err}. Never throws. */
export function sh(cmd: string[], opts: { cwd?: string; input?: string } = {}) {
  const p = Bun.spawnSync(cmd, {
    cwd: opts.cwd,
    stdin: opts.input !== undefined ? new TextEncoder().encode(opts.input) : "ignore",
    stdout: "pipe",
    stderr: "pipe",
    env: process.env,
  });
  return {
    code: p.exitCode ?? 1,
    out: new TextDecoder().decode(p.stdout).trim(),
    err: new TextDecoder().decode(p.stderr).trim(),
  };
}

/** Run a shell string (for user-configured gate commands). */
export function shell(command: string, cwd: string, timeoutMs = 20 * 60_000) {
  const p = Bun.spawnSync(["bash", "-lc", command], { cwd, stdout: "pipe", stderr: "pipe", timeout: timeoutMs, env: process.env });
  return {
    code: p.exitCode ?? 1,
    out: new TextDecoder().decode(p.stdout),
    err: new TextDecoder().decode(p.stderr),
  };
}

export function git(args: string[], cwd: string) {
  return sh(["git", ...args], { cwd });
}

/** Main checkout root, even when called from inside a job worktree. */
export function repoRoot(from = process.cwd()): string {
  const r = git(["rev-parse", "--path-format=absolute", "--git-common-dir"], from);
  if (r.code !== 0) die("not inside a git repository");
  const common = r.out;
  return common.endsWith("/.git") ? dirname(common) : resolve(common, "..");
}

export function factoryDir(root = repoRoot()): string {
  return join(root, ".factory");
}

export function requireFactory(root = repoRoot()): string {
  const f = factoryDir(root);
  if (!existsSync(join(f, "config.yaml"))) die(`no factory in ${root}. Run: factory init`);
  return f;
}

export function readText(p: string, fallback = ""): string {
  return existsSync(p) ? readFileSync(p, "utf8") : fallback;
}

export function writeAtomic(p: string, content: string) {
  mkdirSync(dirname(p), { recursive: true });
  const tmp = `${p}.tmp-${process.pid}`;
  writeFileSync(tmp, content);
  renameSync(tmp, p);
}

export function readJson<T>(p: string): T {
  return JSON.parse(readFileSync(p, "utf8")) as T;
}
export function writeJson(p: string, v: unknown) {
  writeAtomic(p, JSON.stringify(v, null, 2) + "\n");
}

/** Simple cross-process lock using O_EXCL lockfiles. */
export function withLock<T>(lockPath: string, fn: () => T): T {
  mkdirSync(dirname(lockPath), { recursive: true });
  const deadline = Date.now() + 30_000;
  let fd: number | undefined;
  while (fd === undefined) {
    try {
      fd = openSync(lockPath, "wx");
    } catch {
      // stale lock (> 10 min) gets broken
      try {
        if (Date.now() - statSync(lockPath).mtimeMs > 600_000) unlinkSync(lockPath);
      } catch {}
      if (Date.now() > deadline) die(`could not acquire lock ${lockPath}`);
      Bun.sleepSync(50);
    }
  }
  try {
    return fn();
  } finally {
    closeSync(fd);
    try {
      unlinkSync(lockPath);
    } catch {}
  }
}

// ---------- frontmatter ----------
export interface Doc<T = Record<string, unknown>> {
  meta: T;
  body: string;
}

export function parseDoc<T = Record<string, unknown>>(text: string): Doc<T> {
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { meta: {} as T, body: text };
  return { meta: (Bun.YAML.parse(m[1]) ?? {}) as T, body: m[2].replace(/^\n/, "") };
}

export function renderDoc(meta: Record<string, unknown>, body: string): string {
  return `---\n${toYaml(meta).trim()}\n---\n\n${body.trim()}\n`;
}

function yScalar(v: unknown): string {
  if (typeof v === "string") {
    const plain = /^[A-Za-z0-9_./][A-Za-z0-9_./ ()-]*$/.test(v) && !/^(true|false|null|yes|no|~|[\d.]+)$/i.test(v) && !v.endsWith(" ");
    return plain ? v : JSON.stringify(v);
  }
  return String(v);
}

/** Small, readable YAML emitter (block maps, flow arrays of scalars). */
export function toYaml(v: unknown, indent = 0): string {
  const pad = " ".repeat(indent);
  if (Array.isArray(v)) {
    if (v.every((x) => typeof x !== "object" || x === null)) return `[${v.map(yScalar).join(", ")}]`;
    return "\n" + v.map((x) => `${pad}- ${toYaml(x, indent + 2).trimStart()}`).join("\n");
  }
  if (v && typeof v === "object") {
    const entries = Object.entries(v).filter(([, x]) => x !== undefined && x !== null);
    if (!entries.length) return "{}";
    const lines = entries.map(([k, x]) => {
      const inner = toYaml(x, indent + 2);
      const isBlock = x && typeof x === "object" && !inner.startsWith("[") && inner !== "{}";
      return `${pad}${k}:${isBlock ? (inner.startsWith("\n") ? inner : `\n${inner}`) : ` ${inner}`}`;
    });
    return indent === 0 ? lines.join("\n") + "\n" : lines.join("\n");
  }
  return yScalar(v);
}

// ---------- globs ----------
function staticPrefix(glob: string): string {
  const i = glob.search(/[*?[{]/);
  return i === -1 ? glob : glob.slice(0, i);
}

/** Does a memory glob apply to a path (file path or a predicted glob)? */
export function globHits(memGlob: string, target: string): boolean {
  if (!/[*?[{]/.test(target)) return new Bun.Glob(memGlob).match(target);
  const a = staticPrefix(memGlob);
  const b = staticPrefix(target);
  return a.startsWith(b) || b.startsWith(a);
}

export function anyGlob(globs: string[] | undefined, files: string[]): string[] {
  if (!globs?.length) return [];
  return files.filter((f) => globs.some((g) => new Bun.Glob(g).match(f)));
}

export function slug(s: string, n = 40): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, n)
    .replace(/-$/, "");
}

export const today = () => new Date().toISOString().slice(0, 10);
export const now = () => new Date().toISOString();

// ---------- secret scan ----------
const SECRET_PATTERNS: [string, RegExp][] = [
  ["aws key", /AKIA[0-9A-Z]{16}/],
  ["private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["github token", /gh[pousr]_[A-Za-z0-9]{30,}/],
  ["slack token", /xox[abposr]-[A-Za-z0-9-]{10,}/],
  ["openai/anthropic key", /sk-(ant-)?[A-Za-z0-9_-]{24,}/],
  ["jwt", /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ["generic secret", /(api[_-]?key|secret|password|token)\s*[:=]\s*['"][^'"\s]{12,}['"]/i],
];
export function secretScan(text: string): string | null {
  for (const [name, re] of SECRET_PATTERNS) if (re.test(text)) return name;
  return null;
}

export function out(v: unknown) {
  if (typeof v === "string") console.log(v);
  else console.log(JSON.stringify(v, null, 2));
}

/** Tiny argv parser: positional + --flag value / --flag (boolean). */
export function parseArgs(argv: string[]) {
  const pos: string[] = [];
  const flags: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const eq = a.indexOf("=");
      if (eq > 0) flags[a.slice(2, eq)] = a.slice(eq + 1);
      else if (i + 1 < argv.length && !argv[i + 1].startsWith("--")) flags[a.slice(2)] = argv[++i];
      else flags[a.slice(2)] = true;
    } else pos.push(a);
  }
  return { pos, flags };
}

export function flagStr(flags: Record<string, string | true>, k: string): string | undefined {
  const v = flags[k];
  return typeof v === "string" ? v : undefined;
}

export function list(v: string | undefined): string[] {
  return v ? v.split(",").map((s) => s.trim()).filter(Boolean) : [];
}

export function ensureDir(p: string) {
  mkdirSync(p, { recursive: true });
  return p;
}
