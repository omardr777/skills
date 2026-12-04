import { join } from "node:path";
import { readText, requireFactory } from "./util";

export interface Config {
  base_branch: string;
  max_rounds: number;
  auto_merge: boolean;
  merge_method: "squash" | "merge" | "rebase";
  gate: { commands: string[]; timeout_minutes?: number };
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
}

export const DEFAULT_CONFIG: Config = {
  base_branch: "main",
  max_rounds: 3,
  auto_merge: false,
  merge_method: "squash",
  gate: { commands: [], timeout_minutes: 20 },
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
};

export function loadConfig(fdir = requireFactory()): Config {
  const raw = Bun.YAML.parse(readText(join(fdir, "config.yaml"), "")) as Partial<Config> | null;
  return { ...DEFAULT_CONFIG, ...(raw ?? {}), gate: { ...DEFAULT_CONFIG.gate, ...(raw?.gate ?? {}) }, recall: { ...DEFAULT_CONFIG.recall, ...(raw?.recall ?? {}) } };
}
