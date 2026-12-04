import { Database } from "bun:sqlite";
import { existsSync, readdirSync, unlinkSync, appendFileSync } from "node:fs";
import { join, relative } from "node:path";
import {
  die, ensureDir, git, globHits, now, parseDoc, readText, renderDoc, secretScan, slug, today, writeAtomic, withLock,
} from "./util";

export type MemType = "map" | "convention" | "decision" | "lesson" | "history";
export const TYPE_DIR: Record<MemType, string> = {
  map: "",
  convention: "conventions",
  decision: "decisions",
  lesson: "lessons",
  history: "history",
};
const PREFIX: Record<MemType, string> = { map: "MAP", convention: "C", decision: "D", lesson: "L", history: "J" };
const TYPE_WEIGHT: Record<MemType, number> = { map: 0, convention: 30, decision: 20, lesson: 25, history: 5 };

export interface MemMeta {
  id: string;
  type: MemType;
  title: string;
  tags?: string[];
  paths?: string[];
  pinned?: boolean;
  status?: "active" | "archived";
  confidence?: "confirmed" | "inferred";
  source?: string;
  created?: string;
  updated?: string;
  superseded_by?: string;
  reason?: string;
}
export interface MemEntry {
  meta: MemMeta;
  body: string;
  file: string;
}

export const memDir = (fdir: string) => join(fdir, "memory");

export function loadAll(fdir: string, includeArchived = false): MemEntry[] {
  const root = memDir(fdir);
  const res: MemEntry[] = [];
  const mapFile = join(root, "map.md");
  if (existsSync(mapFile)) {
    const d = parseDoc<MemMeta>(readText(mapFile));
    res.push({ meta: { id: "MAP", type: "map", title: "Project map", pinned: true, ...d.meta }, body: d.body, file: mapFile });
  }
  for (const t of ["convention", "decision", "lesson", "history"] as MemType[]) {
    const dir = join(root, TYPE_DIR[t]);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".md")).sort()) {
      const file = join(dir, f);
      const d = parseDoc<MemMeta>(readText(file));
      if (!d.meta?.id) continue;
      const e = { meta: { ...d.meta, type: d.meta.type ?? t, status: d.meta.status ?? "active" } as MemMeta, body: d.body, file };
      if (includeArchived || e.meta.status !== "archived") res.push(e);
    }
  }
  return res;
}

export function getEntry(fdir: string, id: string): MemEntry {
  const e = loadAll(fdir, true).find((x) => x.meta.id.toUpperCase() === id.toUpperCase());
  if (!e) die(`memory ${id} not found`);
  return e;
}

function nextId(fdir: string, type: MemType): string {
  const p = PREFIX[type];
  let max = 0;
  for (const e of loadAll(fdir, true)) {
    const m = e.meta.id.match(new RegExp(`^${p}-(\\d+)$`));
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${p}-${String(max + 1).padStart(4, "0")}`;
}

// ---------------- recall ----------------
export interface RecallOpts {
  text?: string;
  paths?: string[];
  tags?: string[];
  types?: MemType[];
  budget?: number; // tokens
  limit?: number;
  includePinned?: boolean;
}
export interface Recalled {
  entry: MemEntry;
  why: string[];
  score: number;
}

function ftsQuery(text: string): string | null {
  const words = [...new Set((text.toLowerCase().match(/[a-z0-9_]{3,}/g) ?? []).filter((w) => !STOP.has(w)))].slice(0, 40);
  return words.length ? words.map((w) => `"${w}"`).join(" OR ") : null;
}
const STOP = new Set("the and for with that this from are was were will would should could have has had not but you your our can all any into when then than them they their there what which who how why add use make new fix job task issue".split(" "));

export function recall(fdir: string, o: RecallOpts): Recalled[] {
  const entries = loadAll(fdir).filter((e) => !o.types?.length || o.types.includes(e.meta.type) || (o.includePinned !== false && e.meta.pinned));
  const scores = new Map<string, Recalled>();
  const bump = (e: MemEntry, s: number, why: string) => {
    const r = scores.get(e.meta.id) ?? { entry: e, why: [], score: 0 };
    r.score += s;
    r.why.push(why);
    scores.set(e.meta.id, r);
  };

  if (o.includePinned !== false) for (const e of entries) if (e.meta.pinned) bump(e, 1000, "pinned");

  if (o.paths?.length) {
    for (const e of entries) {
      const hit = (e.meta.paths ?? []).filter((g) => o.paths!.some((p) => globHits(g, p)));
      if (hit.length) bump(e, 100 + TYPE_WEIGHT[e.meta.type], `paths ${hit.slice(0, 3).join(", ")}`);
    }
  }

  if (o.tags?.length) {
    const want = new Set(o.tags.map((t) => t.toLowerCase()).filter((t) => t.length > 2));
    for (const e of entries) if ((e.meta.tags ?? []).some((t) => want.has(String(t).toLowerCase()))) bump(e, 40 + TYPE_WEIGHT[e.meta.type], "tag");
  }

  const q = o.text ? ftsQuery(o.text) : null;
  if (q) {
    const db = new Database(":memory:");
    db.run("CREATE VIRTUAL TABLE m USING fts5(id UNINDEXED, title, tags, body)");
    const ins = db.prepare("INSERT INTO m VALUES (?,?,?,?)");
    for (const e of entries) ins.run(e.meta.id, e.meta.title ?? "", (e.meta.tags ?? []).join(" "), e.body);
    const rows = db.prepare("SELECT id, bm25(m, 0, 5.0, 3.0, 1.0) AS r FROM m WHERE m MATCH ? ORDER BY r LIMIT 50").all(q) as { id: string; r: number }[];
    db.close();
    rows.forEach((row, i) => {
      const e = entries.find((x) => x.meta.id === row.id)!;
      bump(e, 50 - i + TYPE_WEIGHT[e.meta.type] / 2, "text");
    });
  }

  let res = [...scores.values()];
  for (const r of res) if (r.entry.meta.confidence === "confirmed") r.score += 10;
  res.sort((a, b) => b.score - a.score);
  if (o.limit) res = res.slice(0, o.limit);
  if (o.budget) {
    let used = 0;
    res = res.filter((r) => {
      const cost = Math.ceil((r.entry.body.length + r.entry.meta.title.length + 80) / 4);
      if (used + cost > o.budget! && r.entry.meta.id !== "MAP") return false;
      used += cost;
      return true;
    });
  }
  return res;
}

export function formatRecall(rs: Recalled[]): string {
  if (!rs.length) return "## Recalled memory\n\n(none matched)\n";
  const lines = [`## Recalled memory (${rs.length})`, "", "Apply what is relevant. Cite every entry you actually applied in a line `USED: <ids>`.", ""];
  for (const r of rs) {
    const m = r.entry.meta;
    const conf = m.confidence ? `, ${m.confidence}` : "";
    lines.push(`### [${m.id}] ${m.title} (${m.type}${conf}; matched: ${r.why.join("; ")})`, "", r.entry.body.trim(), "");
  }
  return lines.join("\n");
}

export function logRecall(fdir: string, job: string | undefined, agent: string | undefined, rs: Recalled[]) {
  if (!job) return;
  const p = join(fdir, "runs", job, "recall.jsonl");
  if (!existsSync(join(fdir, "runs", job))) return;
  appendFileSync(p, JSON.stringify({ at: now(), agent: agent ?? "?", ids: rs.map((r) => r.entry.meta.id) }) + "\n");
}

// ---------------- writes ----------------
export interface MemOp {
  op: "add" | "update" | "supersede" | "archive";
  id?: string; // update/supersede/archive target
  type?: MemType;
  title?: string;
  body?: string;
  tags?: string[];
  paths?: string[];
  pinned?: boolean;
  confidence?: "confirmed" | "inferred";
  reason?: string;
  source?: string;
}

function writeEntry(fdir: string, meta: MemMeta, body: string, file?: string): string {
  const hit = secretScan(`${meta.title}\n${body}`);
  if (hit) die(`refusing memory write ${meta.id}: looks like a secret (${hit})`);
  const target =
    file ?? (meta.type === "map" ? join(memDir(fdir), "map.md") : join(memDir(fdir), TYPE_DIR[meta.type], `${meta.id}-${slug(meta.title)}.md`));
  ensureDir(join(target, ".."));
  writeAtomic(target, renderDoc(meta as unknown as Record<string, unknown>, body));
  return target;
}

/** Apply a list of ops without committing. Returns a list of change descriptions. */
export function applyOps(fdir: string, ops: MemOp[], defaultSource: string): string[] {
  const changes: string[] = [];
  for (const op of ops) {
    const source = op.source ?? defaultSource;
    if (op.op === "add") {
      if (!op.type || !op.title || !op.body) die(`add needs type, title, body: ${JSON.stringify(op)}`);
      if (op.type === "map") {
        writeEntry(fdir, { id: "MAP", type: "map", title: op.title, pinned: true, updated: today(), source }, op.body);
        changes.push("~MAP");
        continue;
      }
      const id = nextId(fdir, op.type);
      writeEntry(fdir, {
        id, type: op.type, title: op.title, tags: op.tags, paths: op.paths, pinned: op.pinned || undefined,
        status: "active", confidence: op.confidence ?? (source === "human" ? "confirmed" : "inferred"), source, created: today(), updated: today(),
      }, op.body);
      changes.push(`+${id} ${op.title}`);
    } else if (op.op === "update") {
      const e = getEntry(fdir, op.id ?? die("update needs id"));
      const meta: MemMeta = {
        ...e.meta,
        ...(op.title ? { title: op.title } : {}),
        ...(op.tags ? { tags: op.tags } : {}),
        ...(op.paths ? { paths: op.paths } : {}),
        ...(op.pinned !== undefined ? { pinned: op.pinned || undefined } : {}),
        ...(op.confidence ? { confidence: op.confidence } : {}),
        updated: today(),
      };
      const file = writeEntry(fdir, meta, op.body ?? e.body, e.meta.type === "map" ? e.file : undefined);
      if (file !== e.file && e.meta.type !== "map") unlinkSync(e.file); // title changed -> renamed
      changes.push(`~${meta.id} ${meta.title}`);
    } else if (op.op === "archive") {
      const e = getEntry(fdir, op.id ?? die("archive needs id"));
      writeEntry(fdir, { ...e.meta, status: "archived", reason: op.reason, updated: today() }, e.body, e.file);
      changes.push(`-${e.meta.id} ${e.meta.title}`);
    } else if (op.op === "supersede") {
      const old = getEntry(fdir, op.id ?? die("supersede needs id"));
      const id = nextId(fdir, old.meta.type);
      writeEntry(fdir, {
        id, type: old.meta.type, title: op.title ?? old.meta.title, tags: op.tags ?? old.meta.tags, paths: op.paths ?? old.meta.paths,
        status: "active", confidence: op.confidence ?? old.meta.confidence, source, created: today(), updated: today(),
      }, op.body ?? die("supersede needs body"));
      writeEntry(fdir, { ...old.meta, status: "archived", superseded_by: id, reason: op.reason, updated: today() }, old.body, old.file);
      changes.push(`${old.meta.id}→${id} ${op.title ?? old.meta.title}`);
    } else die(`unknown op ${(op as MemOp).op}`);
  }
  return changes;
}

export function commitMemory(fdir: string, message: string): string | null {
  git(["add", "-A", "memory", "agents", "config.yaml"], fdir);
  const st = git(["diff", "--cached", "--quiet"], fdir);
  if (st.code === 0) return null;
  const r = git(["-c", "user.name=factory", "-c", "user.email=factory@localhost", "commit", "-q", "-m", message], fdir);
  if (r.code !== 0) die(`memory commit failed: ${r.err}`);
  return git(["rev-parse", "--short", "HEAD"], fdir).out;
}

export function writeOps(fdir: string, ops: MemOp[], source: string, message: string) {
  return withLock(join(fdir, "memory.lock"), () => {
    const changes = applyOps(fdir, ops, source);
    const sha = commitMemory(fdir, `${message}\n\n${changes.join("\n")}`);
    return { changes, commit: sha };
  });
}

/** Memory changes between two nested-git commits (for reports). */
export function memoryChangesSince(fdir: string, sinceSha?: string): string[] {
  if (!sinceSha) return [];
  const r = git(["log", "--format=%s%n%b", `${sinceSha}..HEAD`, "--", "memory"], fdir);
  return r.out.split("\n").map((s) => s.trim()).filter((s) => /^[+~\-]|→/.test(s) || /^[A-Z]+-\d+→/.test(s));
}

export function memHead(fdir: string): string | undefined {
  const r = git(["rev-parse", "HEAD"], fdir);
  return r.code === 0 ? r.out : undefined;
}

export function relMem(fdir: string, file: string) {
  return relative(memDir(fdir), file);
}
