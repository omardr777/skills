import { spawn } from "node:child_process";
import { existsSync, openSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Config } from "./config";
import { die, ensureDir, readText, sh } from "./util";

/** The app runs once per job and role (builder, qa, ui), each on its own port, so parallel reviewers never share or kill each other's server. */
const ROLE_OFFSET: Record<string, number> = { builder: 0, qa: 1, ui: 2 };

export function appRole(agent: string): string {
  return agent.replace(/^reviewer-/, "");
}

export function appPort(cfg: Config, jobId: string, role: string): number {
  const n = Number(jobId) || [...jobId].reduce((s, c) => s + c.charCodeAt(0), 0);
  const off = ROLE_OFFSET[role] ?? 3 + ([...role].reduce((s, c) => s + c.charCodeAt(0), 0) % 7);
  return (cfg.app?.port_base ?? 5100) + (n % 80) * 10 + off;
}

const fillPort = (s: string, port: number) => s.replace(/\{\{port\}\}/g, String(port));
export const appUrl = (cfg: Config, port: number) => fillPort(cfg.app?.url ?? "http://localhost:{{port}}", port);
export const browserSession = (jobId: string, role: string) => `job-${jobId}-${role}`;
export const hasAgentBrowser = () => sh(["sh", "-c", "command -v agent-browser"]).code === 0;

const files = (jd: string, role: string) => ({ pid: join(jd, `app-${role}.pid`), log: join(jd, `app-${role}.log`) });

function listeners(port: number): number[] {
  return sh(["lsof", "-tiTCP:" + port, "-sTCP:LISTEN"]).out.split("\n").filter(Boolean).map(Number);
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function responds(url: string): Promise<boolean> {
  try {
    await fetch(url, { signal: AbortSignal.timeout(3000), redirect: "manual" });
    return true;
  } catch {
    return false;
  }
}

/** Start the repo's dev server in the job worktree on this role's port and wait until the URL answers. */
export async function startApp(cfg: Config, jd: string, jobId: string, worktree: string | undefined, role: string) {
  const cmd = cfg.app?.dev_command;
  if (!cmd) die("no app.dev_command in .factory/config.yaml: the UI cannot be driven. Write a NOT-VERIFIED line instead.");
  if (!worktree || !existsSync(worktree)) die(`job ${jobId} has no worktree`);
  const port = appPort(cfg, jobId, role);
  const url = appUrl(cfg, port);
  const f = files(jd, role);
  const old = Number(readText(f.pid)) || 0;
  if (old && alive(old) && (await responds(url))) return { url, port, pid: old, log: f.log, session: browserSession(jobId, role), reused: true };
  if (listeners(port).length) die(`port ${port} is already in use by another process; not starting a second server`);

  const fd = openSync(f.log, "w");
  const child = spawn("sh", ["-c", fillPort(cmd, port)], {
    cwd: worktree,
    detached: true, // own process group, so stop can kill the whole tree
    stdio: ["ignore", fd, fd],
    env: { ...process.env, PORT: String(port), BROWSER: "none" },
  });
  child.unref();
  writeFileSync(f.pid, String(child.pid));

  const deadline = Date.now() + (cfg.app?.ready_timeout_seconds ?? 90) * 1000;
  while (Date.now() < deadline) {
    if (await responds(url)) return { url, port, pid: child.pid, log: f.log, session: browserSession(jobId, role) };
    if (!alive(child.pid!)) die(`dev server exited before ${url} answered. Last log lines:\n${readText(f.log).split("\n").slice(-15).join("\n")}`);
    await Bun.sleep(1000);
  }
  stopApp(cfg, jd, jobId, role);
  die(`dev server did not answer at ${url} within ${cfg.app?.ready_timeout_seconds ?? 90}s. Log: ${f.log}`);
}

/** Stop the server this role started: its process group, then anything still listening on its own port. Never by process name. */
export function stopApp(cfg: Config, jd: string, jobId: string, role: string) {
  const f = files(jd, role);
  const pid = Number(readText(f.pid)) || 0;
  const port = appPort(cfg, jobId, role);
  if (pid) {
    try {
      process.kill(-pid, "SIGTERM");
    } catch {}
    for (let i = 0; i < 20 && alive(pid); i++) Bun.sleepSync(250);
    try {
      process.kill(-pid, "SIGKILL");
    } catch {}
  }
  // The port is unique to this job and role, so whatever still listens there is ours.
  for (const p of listeners(port)) {
    try {
      process.kill(p, "SIGKILL");
    } catch {}
  }
  if (existsSync(f.pid)) rmSync(f.pid);
  if (hasAgentBrowser()) sh(["agent-browser", "--session", browserSession(jobId, role), "close"]);
  return { stopped: !!pid, port };
}

/** Stop every server a job left running (called when the job ends). */
export function stopAllApps(cfg: Config, jd: string, jobId: string) {
  if (!existsSync(jd)) return;
  for (const f of new Bun.Glob("app-*.pid").scanSync({ cwd: jd })) stopApp(cfg, jd, jobId, f.slice(4, -4));
}

/** The {{browser}} block of a reviewer prompt: how to drive the app here, or why not and what to write instead. */
export function browserSection(cfg: Config, factoryBin: string, jobId: string, role: string, roundDir: string): string {
  if (!cfg.app?.dev_command)
    return "No dev server is configured (`app.dev_command` in .factory/config.yaml), so do not try to run the app. Review the code and component tests, and add: `NOT-VERIFIED: UI not driven in a browser - no app.dev_command configured`.";
  const shots = ensureDir(join(roundDir, "shots"));
  const start = `\`${factoryBin} app start ${jobId} --role ${role}\` starts the dev server in the worktree on this job's own port and prints its \`url\`. Never start a server yourself, and never kill processes by name.`;
  const stop = `\`${factoryBin} app stop ${jobId} --role ${role}\``;
  const shotNames = `\`${shots}/\` as \`${role}-<screen>-desktop.png\` and \`${role}-<screen>-phone.png\``;
  const safety =
    "Never sign in to real accounts, submit forms that reach real services, or make purchases. If the app fails to start or a screen needs a login or data you do not have, write `NOT-VERIFIED: <screen> - <why>` and review the code instead. That is the environment, not a reason for CHANGES.";

  if (hasAgentBrowser()) {
    const s = browserSession(jobId, role);
    return [
      "Drive the real app with the `agent-browser` CLI (run `agent-browser skills get core` first if you need its command reference):",
      `1. ${start}`,
      `2. Always pass \`--session ${s}\`. \`agent-browser --session ${s} open <url>/<page>\`, then \`snapshot -i\` lists elements with refs (@e1...). Click or fill by ref. Take a new snapshot after every navigation or DOM change: old refs go stale.`,
      `3. Screenshot every changed screen into ${shotNames} (set the viewport before each, see \`agent-browser set --help\`). The report shows them.`,
      `4. Check \`agent-browser --session ${s} errors\` and \`console\` on each screen. A new error caused by this change is a finding.`,
      `5. Finish with ${stop} (it also closes the browser session), even when something failed.`,
      safety,
    ].join("\n");
  }

  // Other browser tools (Claude in Chrome, a desktop browser pane, a Playwright MCP) are one browser shared by every
  // agent, often the user's own and signed in. Only one reviewer per job drives it, so parallel reviewers never collide.
  const driver = cfg.reviewers.includes("reviewer-ui") ? "ui" : "qa";
  if (role !== driver)
    return `The ${driver} reviewer drives the app in a browser for this job. Verify UI criteria from tests and code, and leave screen checks to it (no NOT-VERIFIED line needed for them).`;
  return [
    "Drive the real app with a browser tool you have (for example Claude in Chrome, a built-in browser pane, or a Playwright MCP). If you have none, review the code instead and add: `NOT-VERIFIED: UI not driven in a browser - no browser tool`.",
    `1. ${start}`,
    "2. Open the url in a new tab or window of your own. Never read, use or close tabs that were already open: this may be the user's own browser.",
    `3. Check every changed screen at desktop and phone width. If your tool can save screenshots, save them into ${shotNames}; the report shows them. Otherwise describe what you saw.`,
    "4. Check the console for errors if your tool shows it. A new error caused by this change is a finding.",
    `5. Close the tabs you opened and finish with ${stop}, even when something failed.`,
    safety,
  ].join("\n");
}
