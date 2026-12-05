import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { git, readJson, readText, writeAtomic } from "./util";
import { memoryChangesSince } from "./mem";
import type { Job } from "./job";
import { loadConfig } from "./config";
import { fmtTokens, fmtUsd, jobCost, type JobCost } from "./cost";

interface FileStat { file: string; add: number; del: number }

export function reportData(fdir: string, j: Job) {
  const jd = join(fdir, "runs", j.id);
  const files: FileStat[] = [];
  if (j.worktree && j.base_sha && existsSync(j.worktree)) {
    const r = git(["diff", "--numstat", `${j.base_sha}...HEAD`], j.worktree);
    for (const l of r.out.split("\n").filter(Boolean)) {
      const [a, d, f] = l.split("\t");
      files.push({ file: f, add: Number(a) || 0, del: Number(d) || 0 });
    }
  }
  const rounds: { n: number; gate?: string; reviews: Record<string, string> }[] = [];
  for (const d of readdirSync(jd).filter((x) => /^round-\d+$/.test(x)).sort((a, b) => Number(a.slice(6)) - Number(b.slice(6)))) {
    const rd = join(jd, d);
    const gate = readText(join(rd, "checks.md")).match(/^GATE:\s*(\w+)/m)?.[1];
    const reviews: Record<string, string> = {};
    for (const f of readdirSync(rd).filter((x) => /^review-.+\.md$/.test(x)))
      reviews[f.replace(/^review-|\.md$/g, "")] = readText(join(rd, f)).match(/VERDICT:\s*(\w+)/i)?.[1]?.toUpperCase() ?? "?";
    rounds.push({ n: Number(d.slice(6)), gate, reviews });
  }
  const recalls: Record<string, string[]> = {};
  for (const l of readText(join(jd, "recall.jsonl")).split("\n").filter(Boolean)) {
    try {
      const r = JSON.parse(l);
      recalls[r.agent] = [...new Set([...(recalls[r.agent] ?? []), ...r.ids])];
    } catch {}
  }
  const deferredFile = join(jd, "deferred-ops.json");
  const deferred = existsSync(deferredFile) ? readJson<any[]>(deferredFile).map((o) => `${o.op} ${o.type ?? o.id}: ${o.title ?? ""}`) : [];
  // Screenshots reviewers saved while driving the app; a later round replaces an earlier shot with the same name.
  const shots = new Map<string, string>();
  for (const d of readdirSync(jd).filter((x) => /^round-\d+$/.test(x)).sort((a, b) => Number(a.slice(6)) - Number(b.slice(6))))
    if (existsSync(join(jd, d, "shots"))) for (const f of readdirSync(join(jd, d, "shots")).filter((x) => /\.(png|jpe?g|webp)$/i.test(x)).sort()) shots.set(f, `${d}/shots/${f}`);
  let cost: JobCost | undefined;
  try {
    cost = jobCost(loadConfig(fdir), jd, j);
  } catch {}
  const t0 = Date.parse(j.created);
  const t1 = Date.parse(j.history.at(-1)?.at ?? j.updated);
  return {
    files,
    rounds,
    recalls,
    used: j.used,
    memory: memoryChangesSince(fdir, j.mem_start),
    deferred,
    shots: [...shots].map(([name, src]) => ({ name, src })),
    cost,
    minutes: Math.max(1, Math.round((t1 - t0) / 60000)),
    timeline: j.history,
  };
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function renderReport(fdir: string, j: Job): string {
  const jd = join(fdir, "runs", j.id);
  const d = reportData(fdir, j);
  const md = readText(join(jd, "report.md"));
  const add = d.files.reduce((s, f) => s + f.add, 0);
  const del = d.files.reduce((s, f) => s + f.del, 0);
  const max = Math.max(1, ...d.files.map((f) => f.add + f.del));
  const outcome = ({ approve: "approved", escalate: "needs human", reject: "rejected", "needs-info": "needs info" } as Record<string, string>)[j.outcome ?? ""] ?? j.stage;
  const tone = j.outcome === "approve" ? "good" : j.outcome === "reject" ? "bad" : "warn";

  const fileRows = d.files
    .sort((a, b) => b.add + b.del - (a.add + a.del))
    .map(
      (f) => `<div class="frow"><code title="${esc(f.file)}">${esc(f.file)}</code><div class="bar"><span class="a" style="width:${(f.add / max) * 100}%"></span><span class="d" style="width:${(f.del / max) * 100}%"></span></div><span class="n"><b class="plus">+${f.add}</b> <b class="minus">−${f.del}</b></span></div>`,
    )
    .join("");

  const reviewers = [...new Set(d.rounds.flatMap((r) => Object.keys(r.reviews)))];
  const chip = (v?: string) => (v ? `<span class="chip ${/PASS/.test(v) ? "good" : /CHANGES|FAIL/.test(v) ? "bad" : ""}">${esc(v)}</span>` : `<span class="muted">—</span>`);
  const roundTable = d.rounds.length
    ? `<table><thead><tr><th>Round</th><th>Gate</th>${reviewers.map((r) => `<th>${esc(r)}</th>`).join("")}</tr></thead><tbody>${d.rounds
        .map((r) => `<tr><td>${r.n}</td><td>${chip(r.gate)}</td>${reviewers.map((x) => `<td>${chip(r.reviews[x])}</td>`).join("")}</tr>`)
        .join("")}</tbody></table>`
    : `<p class="muted">No build rounds.</p>`;

  const memList = [
    ...d.memory.map((m) => `<li><code>${esc(m)}</code></li>`),
    ...d.deferred.map((m) => `<li><code>${esc(m)}</code> <span class="chip warn">applies on merge</span></li>`),
  ].join("");
  const recallRows = Object.entries(d.recalls)
    .map(([a, ids]) => {
      const used = new Set(Object.entries(d.used).filter(([k]) => k.startsWith(a.replace(/^reviewer-/, "")) || a.startsWith(k)).flatMap(([, v]) => v));
      return `<tr><td>${esc(a)}</td><td>${ids.map((i) => `<span class="chip ${used.has(i) ? "good" : ""}">${esc(i)}</span>`).join(" ")}</td></tr>`;
    })
    .join("");

  const gallery = d.shots
    .map((s) => `<figure><a href="${esc(s.src)}"><img src="${esc(s.src)}" alt="${esc(s.name)}" loading="lazy"></a><figcaption><code>${esc(s.name.replace(/\.\w+$/, ""))}</code></figcaption></figure>`)
    .join("");
  const c = d.cost;
  const costRows = c?.agents.length
    ? `<table><thead><tr><th>Agent</th><th>Model</th><th class="n">Tokens</th><th class="n">Output</th><th class="n">Cost</th></tr></thead><tbody>${c.agents
        .map((a) => `<tr><td>${esc(a.agent)}</td><td><code>${esc(a.model)}</code></td><td class="n">${fmtTokens(a.input + a.output + a.cache_write_5m + a.cache_write_1h + a.cache_read)}</td><td class="n">${fmtTokens(a.output)}</td><td class="n">${fmtUsd(a.usd)}</td></tr>`)
        .join("")}</tbody></table><p class="muted small">Agents only, at API list prices from config <code>prices</code>${c.unpriced.length ? `; no price for ${c.unpriced.map(esc).join(", ")}` : ""}. Cache reads: ${fmtTokens(c.total.cache_read)}.</p>`
    : "";

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Job ${esc(j.id)} report</title>
<style>
:root{--bg:#f7f7f5;--card:#fff;--fg:#1d1d1f;--muted:#6b6b70;--line:#e4e4e0;--good:#1a7f4b;--good-bg:#e3f4ea;--bad:#b3261e;--bad-bg:#fbe7e5;--warn:#8a5a00;--warn-bg:#fdf1d8;--accent:#3a5bd9}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#121214;--card:#1b1b1f;--fg:#ececf0;--muted:#9a9aa3;--line:#2c2c33;--good:#5fd39a;--good-bg:#12301f;--bad:#ff8a80;--bad-bg:#3a1714;--warn:#f3c26b;--warn-bg:#352812;--accent:#8ea6ff}}
:root[data-theme="dark"]{--bg:#121214;--card:#1b1b1f;--fg:#ececf0;--muted:#9a9aa3;--line:#2c2c33;--good:#5fd39a;--good-bg:#12301f;--bad:#ff8a80;--bad-bg:#3a1714;--warn:#f3c26b;--warn-bg:#352812;--accent:#8ea6ff}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif}
main{max-width:1040px;margin:0 auto;padding:28px 16px 64px}
h1{font-size:24px;margin:0 0 4px}h2{font-size:16px;margin:0 0 12px}.muted{color:var(--muted)}
.top{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:20px}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:16px}
.tile,.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 16px}
.tile b{display:block;font-size:22px}.tile span{color:var(--muted);font-size:12px;text-transform:uppercase;letter-spacing:.04em}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px}@media(max-width:760px){.grid{grid-template-columns:1fr}}
.card{margin-bottom:16px;overflow:hidden}
.frow{display:grid;grid-template-columns:minmax(0,1fr) 120px 84px;gap:10px;align-items:center;padding:3px 0;font-size:13px}
.frow code{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bar{display:flex;height:8px;border-radius:4px;background:var(--line);overflow:hidden}.bar .a{background:var(--good)}.bar .d{background:var(--bad)}
.n{text-align:right;font-variant-numeric:tabular-nums}.plus{color:var(--good)}.minus{color:var(--bad)}
.chip{display:inline-block;padding:1px 8px;border-radius:99px;font-size:12px;background:var(--line);font-weight:600}
.chip.good{background:var(--good-bg);color:var(--good)}.chip.bad{background:var(--bad-bg);color:var(--bad)}.chip.warn{background:var(--warn-bg);color:var(--warn)}
.badge{font-size:13px;padding:3px 12px}
table{border-collapse:collapse;width:100%;font-size:13px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line)}
ul{margin:0;padding-left:18px}code{font:12.5px ui-monospace,SFMono-Regular,Menlo,monospace}
#md pre{background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:12px;overflow:auto}
#md pre code .add{color:var(--good)}#md pre code .del{color:var(--bad)}#md pre code .hunk{color:var(--accent)}
#md h2{margin-top:24px}#md .mermaid{background:var(--card);text-align:center}
a{color:var(--accent)}.small{font-size:12px;margin:8px 0 0}
.shots{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}.shots figure{margin:0}
.shots img{width:100%;max-height:420px;object-fit:contain;object-position:top;background:var(--bg);border:1px solid var(--line);border-radius:8px}
.shots figcaption{font-size:12px;color:var(--muted);margin-top:4px;overflow-wrap:anywhere}
</style></head><body><main>
<div class="top"><div><h1>${esc(j.title)}</h1><div class="muted">Job #${esc(j.id)} · ${esc(j.source)}${j.ref ? ` ${esc(j.ref)}` : ""} · risk ${esc(j.risk ?? "?")}${j.pr_url ? ` · <a href="${esc(j.pr_url)}">PR</a>` : ""}</div></div>
<span class="chip badge ${tone}">${esc(outcome)}</span></div>
${j.outcome_reason ? `<div class="card"><b>Why:</b> ${esc(j.outcome_reason)}</div>` : ""}
<div class="tiles">
<div class="tile"><b>${d.files.length}</b><span>files</span></div>
<div class="tile"><b class="plus">+${add}</b><span>added</span></div>
<div class="tile"><b class="minus">−${del}</b><span>removed</span></div>
<div class="tile"><b>${j.round}</b><span>rounds</span></div>
<div class="tile"><b>${d.minutes}m</b><span>duration</span></div>
<div class="tile"><b>${d.memory.length + d.deferred.length}</b><span>memory changes</span></div>
${c?.agents.length ? `<div class="tile"><b>${fmtUsd(c.total.usd)}</b><span>cost · ${fmtTokens(c.total.tokens)} tokens</span></div>` : ""}
</div>
<div class="card" id="md"></div>
<div class="grid">
<div class="card"><h2>Files changed</h2>${fileRows || '<p class="muted">No code changes.</p>'}</div>
<div class="card"><h2>Review rounds</h2>${roundTable}</div>
</div>
${gallery ? `<div class="card"><h2>Screens <span class="muted">(driven in a browser)</span></h2><div class="shots">${gallery}</div></div>` : ""}
<div class="grid">
<div class="card"><h2>Memory learned</h2>${memList ? `<ul>${memList}</ul>` : '<p class="muted">Nothing new.</p>'}</div>
<div class="card"><h2>Memory recalled <span class="muted">(green = applied)</span></h2>${recallRows ? `<table>${recallRows}</table>` : '<p class="muted">None.</p>'}</div>
</div>
${costRows ? `<div class="card"><h2>Cost</h2>${costRows}</div>` : ""}
</main>
<script id="src" type="application/json">${JSON.stringify(md).replace(/</g, "\\u003c")}</script>
<script src="https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js"></script>
<script>
const md = JSON.parse(document.getElementById('src').textContent);
const el = document.getElementById('md');
try { el.innerHTML = marked.parse(md); } catch { el.textContent = md; }
el.querySelectorAll('pre code').forEach(c => {
  const lang = (c.className.match(/language-(\\w+)/)||[])[1];
  if (lang === 'mermaid') { const div = document.createElement('div'); div.className='mermaid'; div.textContent=c.textContent; c.parentElement.replaceWith(div); return; }
  if (lang === 'diff') c.innerHTML = c.textContent.split('\\n').map(l => { const e = l.replace(/[&<>]/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[x])); return l.startsWith('+') ? '<span class="add">'+e+'</span>' : l.startsWith('-') ? '<span class="del">'+e+'</span>' : l.startsWith('@@') ? '<span class="hunk">'+e+'</span>' : e; }).join('\\n');
});
try { const dark = matchMedia('(prefers-color-scheme: dark)').matches; mermaid.initialize({ startOnLoad:false, theme: dark ? 'dark' : 'neutral' }); mermaid.run(); } catch {}
</script></body></html>`;
  const p = join(jd, "report.html");
  writeAtomic(p, html);
  return p;
}
