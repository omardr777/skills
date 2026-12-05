import { join } from "node:path";
import { readFileSync } from "node:fs";
import { FactoryError, flagStr, git, list, out, parseArgs, readText, repoRoot, requireFactory } from "./util";
import { formatRecall, getEntry, loadAll, recall, writeOps, logRecall, type MemOp, type MemType } from "./mem";
import * as J from "./job";
import { init, detect } from "./setup";
import { renderReport } from "./report";

const HELP = `factory — software factory CLI

  factory init [--force]            create .factory/ in this repo (gitignored)
  factory detect                    stack, gate candidates, knowledge files (JSON)
  factory doctor                    check everything the factory needs, with a fix for each gap
  factory agents status|sync        bring skill updates into .factory/agents, keeping this repo's edits
  factory agents resolve NAME --take|--keep   settle a NAME.md.new left by sync
  factory root                      print repo root and factory dir

  factory mem query [--text T] [--paths a,b] [--type lesson,convention] [--budget N] [--json] [--job ID --agent NAME]
  factory mem add --type T --title T (--body B | --body-file F) [--tags a,b] [--paths "src/**"] [--pinned] [--source human]
  factory mem update ID [--title] [--body|--body-file] [--tags] [--paths] [--pinned true|false]
  factory mem archive ID --reason R
  factory mem apply OPS.json [--source S] [--message M]
  factory mem show ID | list [--type T] [--all] | log [--limit N] | revert SHA

  factory job new (--prompt TEXT | --body-file F) [--source prompt|linear|github] [--ref REF] [--title T]
                  [--base BRANCH] [--pr-into BRANCH]   per-job branches (default: config base_branch / pr_into)
  factory job list [--all] | show ID
  factory job approve ID | feedback ID (--body T | --body-file F) | reject ID --reason R | sync
  factory job done ID [--note T]    work landed by hand: close as merged, keep its memory
  factory job cancel ID [--force]   throw the job away (refuses jobs that passed review)

  factory next                      actionable jobs
  factory step ID                   what to run now (agents + prompts, JSON)
  factory complete ID               validate outputs, run gate, advance
  factory report ID [--open]        (re)render report.html
  factory app start|stop ID --role builder|qa|ui   run the job's dev server on its own port (app.dev_command)
  factory cost ID                   tokens and cost of the job's agents (from Claude Code transcripts)
  factory dashboard [--port 4555]   local web dashboard (all registered repos)
`;

function body(flags: Record<string, string | true>): string | undefined {
  const f = flagStr(flags, "body-file");
  if (f) return readFileSync(f, "utf8");
  return flagStr(flags, "body");
}

async function main() {
  const [cmd, sub, ...rest] = process.argv.slice(2);
  const { pos, flags } = parseArgs(rest);
  const subArgs = parseArgs([sub ?? "", ...rest].filter(Boolean));

  switch (cmd) {
    case undefined:
    case "help":
    case "--help":
      return out(HELP);
    case "init":
      return out(init(!!parseArgs(process.argv.slice(3)).flags.force));
    case "detect":
      return out(detect());
    case "doctor": {
      const { doctor } = await import("./doctor");
      return out(doctor());
    }
    case "agents": {
      const A = await import("./agents");
      const f = requireFactory();
      if (sub === "status") return out(A.agentsStatus(f));
      if (sub === "sync") return out(A.agentsSync(f));
      if (sub === "resolve") return out(A.agentsResolve(f, pos[0] ?? die("agents resolve NAME --take|--keep"), flags.take ? "take" : flags.keep ? "keep" : die("--take or --keep")));
      return die("agents status|sync|resolve");
    }
    case "root": {
      const r = repoRoot();
      return out({ root: r, factory: join(r, ".factory") });
    }
    case "mem":
      return memCmd(sub, pos, flags);
    case "job":
      return jobCmd(sub, pos, flags);
    case "next": {
      const f = requireFactory();
      return out(J.actionable(f).map((j) => ({ id: j.id, stage: j.stage, round: j.round, title: j.title })));
    }
    case "step":
      return out(J.step(sub ?? die("step ID")));
    case "complete":
      return out(J.complete(sub ?? die("complete ID")));
    case "report": {
      const f = requireFactory();
      const p = renderReport(f, J.loadJob(f, sub ?? die("report ID")));
      if (subArgs.flags.open) Bun.spawnSync(["open", p]);
      return out(p);
    }
    case "app":
      return out(await J.app(sub ?? die("app start|stop ID --role R"), pos[0] ?? die("app start|stop ID --role R"), flagStr(flags, "role") ?? die("--role builder|qa|ui")));
    case "cost": {
      const f = requireFactory();
      const j = J.loadJob(f, sub ?? die("cost ID"));
      const { jobCost } = await import("./cost");
      const { loadConfig } = await import("./config");
      return out(jobCost(J.forJob(loadConfig(f), j), J.jobDir(f, j.id), j));
    }
    case "dashboard": {
      const { serve } = await import("./dashboard");
      return serve(Number(flagStr(subArgs.flags, "port") ?? 4555));
    }
    default:
      die(`unknown command ${cmd}\n\n${HELP}`);
  }
}

function die(m: string): never {
  throw new FactoryError(m);
}

function memCmd(sub: string | undefined, pos: string[], flags: Record<string, string | true>) {
  const f = requireFactory();
  switch (sub) {
    case "query": {
      const rs = recall(f, {
        text: flagStr(flags, "text") ?? (pos.join(" ") || undefined),
        paths: list(flagStr(flags, "paths")),
        types: list(flagStr(flags, "type")) as MemType[],
        budget: Number(flagStr(flags, "budget") ?? 3000),
        limit: flagStr(flags, "limit") ? Number(flagStr(flags, "limit")) : undefined,
        includePinned: !flags["no-pinned"],
      });
      logRecall(f, flagStr(flags, "job"), flagStr(flags, "agent"), rs);
      return out(flags.json ? rs.map((r) => ({ ...r.entry.meta, why: r.why, score: r.score, body: r.entry.body })) : formatRecall(rs));
    }
    case "add": {
      const op: MemOp = {
        op: "add", type: (flagStr(flags, "type") as MemType) ?? die("--type"), title: flagStr(flags, "title") ?? die("--title"),
        body: body(flags) ?? die("--body or --body-file"), tags: list(flagStr(flags, "tags")), paths: list(flagStr(flags, "paths")),
        pinned: !!flags.pinned || undefined, confidence: flagStr(flags, "confidence") as any,
      };
      if (!op.tags?.length) delete op.tags;
      if (!op.paths?.length) delete op.paths;
      const source = flagStr(flags, "source") ?? "human";
      return out(writeOps(f, [op], source, `mem add (${source}): ${op.title}`));
    }
    case "update": {
      const op: MemOp = { op: "update", id: pos[0] ?? die("ID"), title: flagStr(flags, "title"), body: body(flags) };
      if (flagStr(flags, "tags")) op.tags = list(flagStr(flags, "tags"));
      if (flagStr(flags, "paths")) op.paths = list(flagStr(flags, "paths"));
      if (flags.pinned !== undefined) op.pinned = flags.pinned === true || flags.pinned === "true";
      return out(writeOps(f, [op], flagStr(flags, "source") ?? "human", `mem update ${op.id}`));
    }
    case "archive":
      return out(writeOps(f, [{ op: "archive", id: pos[0] ?? die("ID"), reason: flagStr(flags, "reason") ?? "manual" }], "human", `mem archive ${pos[0]}`));
    case "apply": {
      const ops = JSON.parse(readText(pos[0] ?? die("OPS.json")));
      return out(writeOps(f, Array.isArray(ops) ? ops : ops.ops, flagStr(flags, "source") ?? "human", flagStr(flags, "message") ?? "mem apply"));
    }
    case "show": {
      const e = getEntry(f, pos[0] ?? die("ID"));
      return out(readText(e.file));
    }
    case "list": {
      const types = list(flagStr(flags, "type"));
      return out(
        loadAll(f, !!flags.all)
          .filter((e) => !types.length || types.includes(e.meta.type))
          .map((e) => `${e.meta.id.padEnd(7)} ${e.meta.type.padEnd(10)} ${e.meta.status === "archived" ? "[archived] " : ""}${e.meta.pinned ? "📌 " : ""}${e.meta.title}${e.meta.paths?.length ? `  (${e.meta.paths.join(", ")})` : ""}`)
          .join("\n") || "(empty)",
      );
    }
    case "log":
      return out(git(["log", `-n${flagStr(flags, "limit") ?? flagStr(flags, "n") ?? 20}`, "--format=%h %ad %s", "--date=short"], f).out);
    case "revert": {
      const r = git(["-c", "user.name=factory", "-c", "user.email=factory@localhost", "revert", "--no-edit", pos[0] ?? die("SHA")], f);
      if (r.code !== 0) die(r.err);
      return out(`reverted ${pos[0]}`);
    }
    default:
      die("mem query|add|update|archive|apply|show|list|log|revert");
  }
}

function jobCmd(sub: string | undefined, pos: string[], flags: Record<string, string | true>) {
  switch (sub) {
    case "new": {
      const source = (flagStr(flags, "source") ?? "prompt") as J.Job["source"];
      return out(J.newJob({ source, ref: flagStr(flags, "ref"), title: flagStr(flags, "title"), body: flagStr(flags, "prompt") ?? body(flags), base: flagStr(flags, "base"), prInto: flagStr(flags, "pr-into") }));
    }
    case "list": {
      const f = requireFactory();
      const jobs = J.listJobs(f).filter((j) => flags.all || !J.CLOSED_STAGES.includes(j.stage));
      return out(jobs.map((j) => `#${j.id.padEnd(4)} ${j.stage.padEnd(12)} r${j.round}/${j.round_limit}  ${j.title}${j.pr_url ? `  ${j.pr_url}` : ""}`).join("\n") || "(no jobs)");
    }
    case "show": {
      const f = requireFactory();
      return out(J.loadJob(f, pos[0] ?? die("ID")));
    }
    case "approve":
      return out(J.approve(pos[0] ?? die("ID")));
    case "feedback":
      return out(J.feedback(pos[0] ?? die("ID"), body(flags) ?? die("--body or --body-file")));
    case "reject":
      return out(J.reject(pos[0] ?? die("ID"), flagStr(flags, "reason") ?? die("--reason")));
    case "cancel":
      return out(J.cancel(pos[0] ?? die("ID"), !!flags.force));
    case "done":
      return out(J.done(pos[0] ?? die("ID"), flagStr(flags, "note")));
    case "sync":
      return out(J.sync());
    default:
      die("job new|list|show|approve|feedback|reject|done|cancel|sync");
  }
}

main().catch((e) => {
  if (e instanceof FactoryError) {
    console.error(`factory: ${e.message}`);
    process.exit(2);
  }
  throw e;
});
