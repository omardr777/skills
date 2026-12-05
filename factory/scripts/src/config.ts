import { join } from "node:path";
import { readText, requireFactory } from "./util";

export interface Config {
  base_branch: string;
  /** Branch the human merges into. When it differs from base_branch (task branch mode), jobs land on base_branch and one draft PR base_branch -> pr_into collects them. */
  pr_into: string;
  max_rounds: number;
  auto_merge: boolean;
  merge_method: "squash" | "merge" | "rebase";
  /** skip: checks deliberately not run (e.g. a test whose code is on an unmerged branch). Listed in every report as not verified. */
  gate: { commands: string[]; timeout_minutes?: number; skip?: { what: string; reason: string }[] };
  /** Optional commit message rules the gate checks on every job commit. Unset means no check. */
  commit_rules?: { subject_pattern?: string; forbid?: string[]; trailer?: string };
  /** Lines containing any of these are dropped from PR bodies and PR comments the factory writes. */
  pr_rules?: { forbid?: string[] };
  /** Diff touching these always escalates to a human. */
  escalate_paths: string[];
  /** Branch may never modify these (gate fails). */
  protected_paths: string[];
  /** Reviewer agent names (files in .factory/agents/) that are enabled. */
  reviewers: string[];
  /** Extra agents run at hook points, e.g. {after: "build", agent: "docs-writer"}. */
  hooks?: { after: string; agent: string }[];
  recall: { context_budget: number; reviewer_budget: number };
  linear?: { team?: string; statuses?: Record<string, string> };
  /** How reviewers run the app in a browser. dev_command and url may use {{port}}. No dev_command: UI is not driven (NOT-VERIFIED). */
  app?: { dev_command?: string; url?: string; ready_timeout_seconds?: number; port_base?: number };
  /** USD per million tokens, keyed by a substring of the model id. Used for cost per job; a model with no match shows tokens only. */
  prices?: Record<string, Price>;
  /** Optional cap in USD on the job's agents. Once spent, the job stops starting fix rounds and goes to a human. */
  budget_usd?: number;
}

export interface Price { input: number; output: number; cache_write_5m: number; cache_write_1h: number; cache_read: number }

export const DEFAULT_CONFIG: Config = {
  base_branch: "main",
  pr_into: "main",
  max_rounds: 3,
  auto_merge: false,
  merge_method: "squash",
  gate: { commands: [], timeout_minutes: 20, skip: [] },
  pr_rules: { forbid: ["Generated with [Claude Code]", "Co-Authored-By:"] },
  escalate_paths: [
    "**/auth/**",
    "**/payment*/**",
    "**/migrations/**",
    "**/*.sql",
    ".github/**",
    "package.json",
    "**/package.json",
    "Dockerfile",
    "**/*.tf",
  ],
  protected_paths: [],
  reviewers: ["reviewer-code", "reviewer-qa", "reviewer-security"],
  hooks: [],
  recall: { context_budget: 4000, reviewer_budget: 2000 },
  linear: { statuses: { started: "In Progress", needs_human: "In Review", done: "Done", rejected: "Canceled" } },
  app: { port_base: 5100, ready_timeout_seconds: 90 },
  // Anthropic first-party API list prices (claude-api skill, cached 2026-11-03). Cache writes: 1.25x input (5m), 2x (1h).
  // A subscription plan bills differently: read these as "API-equivalent" cost. Override in config.yaml.
  prices: {
    "opus-5-5": { input: 4, output: 20, cache_write_5m: 5, cache_write_1h: 8, cache_read: 0.2 },
    "sonnet-5-5": { input: 2, output: 10, cache_write_5m: 2.5, cache_write_1h: 4, cache_read: 0.1 },
    "haiku-5-5": { input: 0.1, output: 0.5, cache_write_5m: 0.125, cache_write_1h: 0.2, cache_read: 0.01 },
    "fable-5-2": { input: 8, output: 40, cache_write_5m: 10, cache_write_1h: 16, cache_read: 0.2 },
  },
};

export function loadConfig(fdir = requireFactory()): Config {
  const raw = Bun.YAML.parse(readText(join(fdir, "config.yaml"), "")) as Partial<Config> | null;
  return {
    ...DEFAULT_CONFIG,
    ...(raw ?? {}),
    gate: { ...DEFAULT_CONFIG.gate, ...(raw?.gate ?? {}) },
    recall: { ...DEFAULT_CONFIG.recall, ...(raw?.recall ?? {}) },
    app: { ...DEFAULT_CONFIG.app, ...(raw?.app ?? {}) },
    prices: { ...DEFAULT_CONFIG.prices, ...(raw?.prices ?? {}) },
  };
}
