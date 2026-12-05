import { copyFileSync, existsSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { commitMemory } from "./mem";
import { die, ensureDir, readText, sh, SKILL_DIR } from "./util";

/**
 * Keeps a repo's agent prompts (.factory/agents) in step with the skill's while keeping the repo's own edits.
 * .factory/agents/.base/<name>.md holds the skill version each copy came from, so a sync is a three-way merge:
 * the repo's edits and the skill's changes since that base both survive. A copy with no base (made before sync
 * existed) or a real conflict is left alone; the skill version is written next to it as <name>.md.new.
 */

type State = "current" | "updated" | "added" | "local-only" | "conflict" | "needs-review";

const skillDir = join(SKILL_DIR, "agents");
const paths = (fdir: string, name: string) => ({
  repo: join(fdir, "agents", `${name}.md`),
  base: join(fdir, "agents", ".base", `${name}.md`),
  skill: join(skillDir, `${name}.md`),
  next: join(fdir, "agents", `${name}.md.new`),
});

/** Record that a repo copy matches this skill version (init, and after a sync or a resolution). */
export function recordBase(fdir: string, name: string) {
  const p = paths(fdir, name);
  ensureDir(join(fdir, "agents", ".base"));
  copyFileSync(p.skill, p.base);
}

function merge(repo: string, base: string, skill: string): { text: string; conflict: boolean } {
  // git merge-file exits with the number of conflicts; -p prints the result instead of writing it.
  const r = sh(["git", "merge-file", "-p", "-L", "this repo", "-L", "base", "-L", "skill", repo, base, skill]);
  return { text: r.out + "\n", conflict: r.code !== 0 };
}

function classify(fdir: string, name: string): State {
  const p = paths(fdir, name);
  const repo = readText(p.repo);
  const skill = readText(p.skill);
  if (!existsSync(p.repo)) return "added";
  if (existsSync(p.next)) return existsSync(p.base) ? "conflict" : "needs-review";
  if (repo === skill) return "current";
  if (!existsSync(p.base)) return "needs-review";
  const base = readText(p.base);
  if (base === skill) return "local-only"; // only the repo changed it
  return merge(p.repo, p.base, p.skill).conflict ? "conflict" : "updated";
}

/** What a sync would do, per agent. */
export function agentsStatus(fdir: string) {
  const names = readdirSync(skillDir).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3));
  return names.map((name) => ({ agent: name, state: classify(fdir, name) })).filter((x) => x.state !== "current");
}

/** Bring skill prompt changes into the repo copies. Writes <name>.md.new where a human has to decide. */
export function agentsSync(fdir: string) {
  const out: { agent: string; state: State; file?: string }[] = [];
  for (const { agent, state } of agentsStatus(fdir)) {
    const p = paths(fdir, agent);
    if (state === "added") {
      copyFileSync(p.skill, p.repo);
      recordBase(fdir, agent);
    } else if (state === "updated") {
      writeFileSync(p.repo, merge(p.repo, p.base, p.skill).text.replace(/\n+$/, "\n"));
      recordBase(fdir, agent);
    } else if (state === "conflict" && !existsSync(p.next)) {
      writeFileSync(p.next, merge(p.repo, p.base, p.skill).text); // with conflict markers, for the human
    } else if (state === "needs-review" && !existsSync(p.next)) {
      copyFileSync(p.skill, p.next);
    }
    out.push({ agent, state, ...(existsSync(p.next) ? { file: p.next } : {}) });
  }
  const sha = commitMemory(fdir, "agents sync");
  const open = out.filter((x) => x.file);
  return {
    changes: out,
    commit: sha,
    ...(open.length
      ? { next: `Review each .md.new against the repo copy. Then: factory agents resolve NAME --take (use the .new file) or --keep (keep the repo copy as it is now).` }
      : {}),
  };
}

/** Settle a .md.new: take it (after removing any conflict markers) or keep the repo copy. Either way the copy is marked as in step. */
export function agentsResolve(fdir: string, name: string, choice: "take" | "keep") {
  const p = paths(fdir, name);
  if (!existsSync(p.next)) die(`no ${p.next} to resolve`);
  if (choice === "take") {
    const text = readText(p.next);
    if (/^(<{7}|>{7}) /m.test(text)) die(`${p.next} still has conflict markers; edit it first`);
    writeFileSync(p.repo, text);
  }
  rmSync(p.next);
  recordBase(fdir, name);
  return { agent: name, resolved: choice, commit: commitMemory(fdir, `agents resolve ${name} (${choice})`) };
}
