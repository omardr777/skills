import { existsSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Config, Price } from "./config";
import { readJson, writeJson } from "./util";
import type { Job } from "./job";

/**
 * Tokens and cost of one job, read from Claude Code's subagent transcripts
 * (~/.claude/projects/<project>/<session>/subagents/agent-*.jsonl). An agent belongs to the job when its
 * first prompt names the job folder. Counts the factory's agents only, not the orchestrator session.
 */

interface Tokens { input: number; output: number; cache_write_5m: number; cache_write_1h: number; cache_read: number }
export interface AgentCost extends Tokens { agent: string; model: string; usd: number | null }
export interface JobCost { agents: AgentCost[]; total: Tokens & { tokens: number; usd: number | null }; unpriced: string[]; computed: string }

const PROJECTS = join(homedir(), ".claude", "projects");
const zero = (): Tokens => ({ input: 0, output: 0, cache_write_5m: 0, cache_write_1h: 0, cache_read: 0 });

function firstPrompt(lines: string[]): string {
  for (const l of lines) {
    if (!/"type":\s*"user"/.test(l)) continue;
    try {
      const c = JSON.parse(l).message?.content;
      return typeof c === "string" ? c : (c ?? []).map((b: any) => b.text ?? "").join("\n");
    } catch {}
  }
  return "";
}

function priceFor(cfg: Config, model: string): Price | undefined {
  const hit = Object.keys(cfg.prices ?? {}).filter((k) => model.includes(k)).sort((a, b) => b.length - a.length)[0];
  return hit ? cfg.prices![hit] : undefined;
}

function usd(t: Tokens, p: Price | undefined, fast: number): number | null {
  if (!p) return null;
  const k = p.input * t.input + p.output * t.output + p.cache_write_5m * t.cache_write_5m + p.cache_write_1h * t.cache_write_1h + p.cache_read * t.cache_read;
  return (k / 1e6) * fast;
}

export function jobCost(cfg: Config, jd: string, j: Job): JobCost {
  const since = Date.parse(j.created) - 60_000;
  const byAgent = new Map<string, AgentCost>();
  const unpriced = new Set<string>();
  if (existsSync(PROJECTS)) {
    for (const rel of new Bun.Glob("*/*/subagents/agent-*.jsonl").scanSync({ cwd: PROJECTS, dot: true })) {
      const file = join(PROJECTS, rel);
      try {
        if (statSync(file).mtimeMs < since) continue;
        const lines = readFileSync(file, "utf8").split("\n");
        const m = firstPrompt(lines).match(/Job folder: (\S+)/);
        if (m?.[1] !== jd) continue;
        const meta = (() => { try { return readJson<any>(file.replace(/\.jsonl$/, ".meta.json")); } catch { return {}; } })();
        // One API message spans several transcript records with the same id: count it once, keeping the final usage.
        const msgs = new Map<string, { model: string; u: any }>();
        for (const l of lines) {
          if (!/"type":\s*"assistant"/.test(l)) continue;
          try {
            const r = JSON.parse(l);
            const u = r.message?.usage;
            if (u) msgs.set(r.message.id ?? r.requestId ?? r.uuid, { model: r.message.model ?? meta.model ?? "?", u });
          } catch {}
        }
        for (const { model, u } of msgs.values()) {
          const name = String(meta.description ?? rel.split("/").pop()).replace(/-\d+$/, "");
          const key = `${name}\0${model}`;
          const a = byAgent.get(key) ?? { agent: name, model, ...zero(), usd: 0 };
          const t: Tokens = {
            input: u.input_tokens ?? 0,
            output: u.output_tokens ?? 0,
            cache_write_5m: u.cache_creation?.ephemeral_5m_input_tokens ?? (u.cache_creation ? 0 : u.cache_creation_input_tokens ?? 0),
            cache_write_1h: u.cache_creation?.ephemeral_1h_input_tokens ?? 0,
            cache_read: u.cache_read_input_tokens ?? 0,
          };
          for (const k of Object.keys(t) as (keyof Tokens)[]) a[k] += t[k];
          const p = priceFor(cfg, model);
          if (!p) unpriced.add(model);
          const c = usd(t, p, u.speed === "fast" ? 2 : 1); // fast mode bills 2x on current models
          a.usd = a.usd === null || c === null ? null : a.usd + c;
          byAgent.set(key, a);
        }
      } catch {}
    }
  }
  const agents = [...byAgent.values()].sort((a, b) => (b.usd ?? 0) - (a.usd ?? 0));
  const total = { ...zero(), tokens: 0, usd: agents.length ? 0 : null } as JobCost["total"];
  for (const a of agents) {
    for (const k of Object.keys(zero()) as (keyof Tokens)[]) total[k] += a[k];
    total.usd = total.usd === null || a.usd === null ? null : total.usd + a.usd;
  }
  total.tokens = total.input + total.output + total.cache_write_5m + total.cache_write_1h + total.cache_read;
  const res = { agents, total, unpriced: [...unpriced], computed: new Date().toISOString() };
  writeJson(join(jd, "cost.json"), res);
  return res;
}

/** Last computed cost, for the dashboard (never scans transcripts on a page load). */
export function cachedCost(jd: string): JobCost | undefined {
  try {
    return readJson<JobCost>(join(jd, "cost.json"));
  } catch {
    return undefined;
  }
}

export const fmtTokens = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));
export const fmtUsd = (n: number | null | undefined) => (n == null ? "n/a" : n < 0.01 ? "<$0.01" : `$${n.toFixed(2)}`);
