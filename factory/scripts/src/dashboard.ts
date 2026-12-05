import { existsSync, readdirSync } from "node:fs";
import { join, resolve, basename } from "node:path";
import { git, HOME_FACTORY, readJson, readText, FactoryError } from "./util";
import { listJobs, loadJob, approve, feedback, reject, done, jobDir, CLOSED_STAGES } from "./job";
import { loadAll, recall, writeOps, getEntry } from "./mem";
import { cachedCost } from "./cost";

function repos(): string[] {
  const reg = join(HOME_FACTORY, "repos.json");
  return (existsSync(reg) ? readJson<string[]>(reg) : []).filter((r) => existsSync(join(r, ".factory", "config.yaml")));
}

function repoOf(url: URL | Record<string, any>): string {
  const r = url instanceof URL ? url.searchParams.get("repo") : url.repo;
  if (!r || !repos().includes(r)) throw new FactoryError("unknown repo");
  return r;
}

function inRepo<T>(repo: string, fn: () => T): T {
  const prev = process.cwd();
  process.chdir(repo);
  try {
    return fn();
  } finally {
    process.chdir(prev);
  }
}

const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json" } });

export function serve(port: number) {
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port,
    async fetch(req) {
      const url = new URL(req.url);
      try {
        if (req.method === "POST" && req.headers.get("x-factory") !== "1") return json({ error: "missing header" }, 403);
        const p = url.pathname;
        if (p === "/") return new Response(PAGE, { headers: { "content-type": "text/html; charset=utf-8" } });
        if (p === "/api/repos")
          return json(repos().map((r) => {
            const jobs = listJobs(join(r, ".factory"));
            return { root: r, name: basename(r), active: jobs.filter((j) => !CLOSED_STAGES.includes(j.stage)).length, waiting: jobs.filter((j) => ["needs-human", "needs-info"].includes(j.stage)).length };
          }));
        if (p === "/api/jobs") {
          const r = repoOf(url);
          const f = join(r, ".factory");
          return json(listJobs(f).reverse().map((j) => ({ ...j, cost: cachedCost(jobDir(f, j.id))?.total.usd ?? null })));
        }
        if (p === "/api/job") {
          const r = repoOf(url);
          const f = join(r, ".factory");
          const j = loadJob(f, url.searchParams.get("id")!);
          const jd = jobDir(f, j.id);
          const files = readdirSync(jd, { recursive: true }).map(String).filter((x) => /\.(md|json|log|jsonl)$/.test(x) && !x.endsWith("job.json")).sort();
          return json({ job: j, files, hasReport: existsSync(join(jd, "report.html")), cost: cachedCost(jd) ?? null });
        }
        if (p === "/api/file") {
          const r = repoOf(url);
          const jd = jobDir(join(r, ".factory"), url.searchParams.get("id")!);
          const fp = resolve(jd, url.searchParams.get("f")!);
          if (!fp.startsWith(jd + "/")) throw new FactoryError("bad path");
          return new Response(readText(fp), { headers: { "content-type": "text/plain; charset=utf-8" } });
        }
        if (p === "/report") {
          const r = repoOf(url);
          const id = url.searchParams.get("id")!;
          const fp = join(jobDir(join(r, ".factory"), id), "report.html");
          // Screenshots are linked relative to the job folder; serve them through /shot.
          const shot = `/shot?repo=${encodeURIComponent(r)}&id=${encodeURIComponent(id)}&f=`;
          const html = readText(fp, "<p>No report yet.</p>").replace(/(src|href)="(round-\d+\/shots\/)/g, `$1="${shot}$2`);
          return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
        }
        if (p === "/shot") {
          const r = repoOf(url);
          const jd = jobDir(join(r, ".factory"), url.searchParams.get("id")!);
          const fp = resolve(jd, url.searchParams.get("f")!);
          if (!fp.startsWith(jd + "/") || !/\/shots\/[^/]+\.(png|jpe?g|webp)$/i.test(fp)) throw new FactoryError("bad path");
          return new Response(Bun.file(fp));
        }
        if (p === "/api/memory") {
          const r = repoOf(url);
          const f = join(r, ".factory");
          const q = url.searchParams.get("q");
          const type = url.searchParams.get("type") || undefined;
          const entries = q
            ? recall(f, { text: q, paths: q.includes("/") ? [q] : undefined, types: type ? [type as any] : undefined, includePinned: false, limit: 100 }).map((x) => x.entry)
            : loadAll(f, url.searchParams.get("all") === "1").filter((e) => !type || e.meta.type === type);
          return json(entries.map((e) => ({ ...e.meta, body: e.body })));
        }
        if (p === "/api/memory/log") {
          const r = repoOf(url);
          return json(git(["log", "-n50", "--format=%h|%ad|%s", "--date=short", "--", "memory"], join(r, ".factory")).out.split("\n").filter(Boolean).map((l) => l.split("|")));
        }
        if (p === "/api/memory/save" && req.method === "POST") {
          const b = await req.json();
          const r = repoOf(b);
          const f = join(r, ".factory");
          getEntry(f, b.id);
          return json(writeOps(f, [{ op: "update", id: b.id, title: b.title, body: b.body, paths: b.paths, tags: b.tags, pinned: b.pinned }], "human", `dashboard edit ${b.id}`));
        }
        if (p === "/api/memory/archive" && req.method === "POST") {
          const b = await req.json();
          const r = repoOf(b);
          return json(writeOps(join(r, ".factory"), [{ op: "archive", id: b.id, reason: b.reason ?? "archived from dashboard" }], "human", `dashboard archive ${b.id}`));
        }
        if (p === "/api/memory/revert" && req.method === "POST") {
          const b = await req.json();
          const r = repoOf(b);
          if (!/^[0-9a-f]{6,40}$/.test(b.sha)) throw new FactoryError("bad sha");
          const res = git(["-c", "user.name=factory", "-c", "user.email=factory@localhost", "revert", "--no-edit", b.sha], join(r, ".factory"));
          if (res.code !== 0) throw new FactoryError(res.err);
          return json({ ok: true });
        }
        if (p === "/api/job/action" && req.method === "POST") {
          const b = await req.json();
          const r = repoOf(b);
          const res = inRepo(r, () => {
            if (b.action === "approve") return approve(b.id);
            if (b.action === "feedback") return feedback(b.id, String(b.text ?? ""));
            if (b.action === "reject") return reject(b.id, String(b.text ?? ""));
            if (b.action === "done") return done(b.id, String(b.text ?? "") || undefined);
            throw new FactoryError("unknown action");
          });
          return json(res);
        }
        return json({ error: "not found" }, 404);
      } catch (e) {
        return json({ error: e instanceof Error ? e.message : String(e) }, 400);
      }
    },
  });
  console.log(`factory dashboard: http://127.0.0.1:${server.port}`);
}

const PAGE = /* html */ `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Factory dashboard</title>
<style>
:root{--bg:#f6f6f4;--card:#fff;--fg:#1d1d1f;--muted:#6b6b70;--line:#e4e4e0;--accent:#3a5bd9;--good:#1a7f4b;--good-bg:#e3f4ea;--bad:#b3261e;--bad-bg:#fbe7e5;--warn:#8a5a00;--warn-bg:#fdf1d8;--info-bg:#e8edfd}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#111113;--card:#1a1a1e;--fg:#ececf0;--muted:#9a9aa3;--line:#2b2b32;--accent:#8ea6ff;--good:#5fd39a;--good-bg:#12301f;--bad:#ff8a80;--bad-bg:#3a1714;--warn:#f3c26b;--warn-bg:#352812;--info-bg:#1c2340}}
:root[data-theme="dark"]{--bg:#111113;--card:#1a1a1e;--fg:#ececf0;--muted:#9a9aa3;--line:#2b2b32;--accent:#8ea6ff;--good:#5fd39a;--good-bg:#12301f;--bad:#ff8a80;--bad-bg:#3a1714;--warn:#f3c26b;--warn-bg:#352812;--info-bg:#1c2340}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif}
header{display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:14px 16px;border-bottom:1px solid var(--line);background:var(--card)}
header h1{font-size:16px;margin:0 8px 0 0}select,input,textarea,button{font:inherit;color:inherit}
select,input,textarea{background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:6px 10px}
button{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:6px 12px;cursor:pointer}button.primary{background:var(--accent);border-color:var(--accent);color:#fff}button.danger{color:var(--bad)}
.tabs button.on{background:var(--info-bg);border-color:var(--accent)}
main{display:grid;grid-template-columns:minmax(280px,420px) 1fr;gap:16px;padding:16px;max-width:1400px;margin:0 auto}
@media(max-width:820px){main{grid-template-columns:1fr}}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px;min-width:0}
.item{padding:10px;border-radius:8px;cursor:pointer;border:1px solid transparent}.item:hover{background:var(--bg)}.item.sel{border-color:var(--accent);background:var(--info-bg)}
.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.muted{color:var(--muted)}.sp{flex:1}
.chip{display:inline-block;padding:1px 8px;border-radius:99px;font-size:12px;font-weight:600;background:var(--line)}
.s-merged{background:var(--good-bg);color:var(--good)}.s-rejected{background:var(--bad-bg);color:var(--bad)}.s-cancelled{background:var(--line);color:var(--muted)}.s-needs-human,.s-needs-info{background:var(--warn-bg);color:var(--warn)}.s-active{background:var(--info-bg);color:var(--accent)}
pre{white-space:pre-wrap;word-break:break-word;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:10px;max-height:60vh;overflow:auto;font:12px ui-monospace,Menlo,monospace}
textarea{width:100%;min-height:220px;font:12.5px ui-monospace,Menlo,monospace}input.w{width:100%}
.steps{display:flex;gap:4px;flex-wrap:wrap;margin:8px 0}.steps span{font-size:11px;padding:2px 8px;border-radius:6px;background:var(--bg);border:1px solid var(--line)}.steps span.done{background:var(--good-bg);color:var(--good);border-color:transparent}.steps span.cur{background:var(--accent);color:#fff;border-color:transparent}
iframe{width:100%;height:70vh;border:1px solid var(--line);border-radius:8px;background:var(--card)}
h2{font-size:15px;margin:4px 0 8px}a{color:var(--accent)}
</style></head><body>
<header><h1>🏭 Factory</h1><select id="repo"></select><div class="tabs row"><button data-tab="jobs" class="on">Jobs</button><button data-tab="memory">Memory</button></div><span class="sp"></span><span id="msg" class="muted"></span></header>
<main><section class="card" id="list"></section><section class="card" id="detail"><p class="muted">Select an item.</p></section></main>
<script>
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let repo=null, tab='jobs', sel=null;
const api=(p,b)=>fetch(p,b?{method:'POST',headers:{'content-type':'application/json','x-factory':'1'},body:JSON.stringify({repo,...b})}:{}).then(async r=>{const j=await r.json().catch(()=>null);if(!r.ok)throw new Error(j?.error||r.status);return j});
const q=o=>'?'+new URLSearchParams({repo,...o});
const flash=m=>{$('#msg').textContent=m;setTimeout(()=>$('#msg').textContent='',4000)};
const STAGES=['context','spec','build','review','decide','retro','report'];
const cls=s=>['merged','rejected','cancelled','needs-human','needs-info'].includes(s)?'s-'+s:'s-active';
async function loadRepos(){const rs=await api('/api/repos');$('#repo').innerHTML=rs.map(r=>'<option value="'+esc(r.root)+'">'+esc(r.name)+(r.waiting?' ('+r.waiting+' waiting)':'')+'</option>').join('');repo=repo||rs[0]?.root;$('#repo').value=repo;if(!rs.length)$('#list').innerHTML='<p class="muted">No factory repos yet. Run /factory init in a repo.</p>'}
async function render(){if(!repo)return;tab==='jobs'?renderJobs():renderMemory()}
async function renderJobs(){const jobs=await api('/api/jobs'+q({}));$('#list').innerHTML='<h2>Jobs</h2>'+(jobs.map(j=>'<div class="item'+(sel===j.id?' sel':'')+'" data-id="'+j.id+'"><div class="row"><b>#'+j.id+'</b><span class="chip '+cls(j.stage)+'">'+esc(j.stage)+'</span><span class="muted">r'+j.round+'/'+j.round_limit+'</span>'+(j.cost!=null?'<span class="muted">$'+j.cost.toFixed(2)+'</span>':'')+'</div><div>'+esc(j.title)+'</div><div class="muted">'+esc(j.source)+(j.ref?' '+esc(j.ref):'')+' · '+esc(j.updated.slice(0,16).replace('T',' '))+'</div></div>').join('')||'<p class="muted">No jobs.</p>');
document.querySelectorAll('#list .item').forEach(e=>e.onclick=()=>{sel=e.dataset.id;showJob(sel);renderJobs()})}
async function showJob(id){const {job:j,files,hasReport,cost}=await api('/api/job'+q({id}));const ci=STAGES.indexOf(j.stage);
let h='<div class="row"><h2>#'+j.id+' '+esc(j.title)+'</h2><span class="sp"></span><span class="chip '+cls(j.stage)+'">'+esc(j.stage)+'</span></div>';
if(cost&&cost.agents.length)h+='<p class="muted">Cost: '+(cost.total.usd!=null?'$'+cost.total.usd.toFixed(2):'n/a')+' · '+Math.round(cost.total.tokens/1000)+'k tokens · '+cost.agents.map(a=>esc(a.agent)+(a.usd!=null?' $'+a.usd.toFixed(2):'')).join(', ')+'</p>';
h+='<div class="steps">'+STAGES.map((s,i)=>'<span class="'+(ci<0||i<ci?'done':i===ci?'cur':'')+'">'+s+'</span>').join('')+'</div>';
h+='<div class="muted">risk '+esc(j.risk||'?')+' · round '+j.round+'/'+j.round_limit+(j.pr_url?' · <a target=_blank href="'+esc(j.pr_url)+'">PR</a>':'')+(j.branch?' · '+esc(j.branch):'')+'</div>';
if(j.outcome_reason)h+='<p><b>Why:</b> '+esc(j.outcome_reason)+'</p>';
if(j.stage==='needs-human'||j.stage==='needs-info'){h+='<div class="card" style="margin:10px 0"><textarea id="fb" style="min-height:80px" placeholder="Feedback / answer / reject reason"></textarea><div class="row" style="margin-top:8px">'+(j.stage==='needs-human'?'<button class="primary" data-a="approve">Approve & merge</button>':'')+(j.stage==='needs-human'?'<button data-a="done" title="You landed the work yourself">Done (landed by hand)</button>':'')+'<button data-a="feedback">'+(j.stage==='needs-info'?'Answer':'Send feedback')+'</button><button class="danger" data-a="reject">Reject</button></div><p class="muted">Feedback and rejections are saved to memory. Then run <code>/factory run</code> to continue.</p></div>'}
if(hasReport)h+='<h2>Report</h2><iframe src="/report'+q({id})+'"></iframe>';
h+='<h2>Files</h2><div class="row">'+files.map(f=>'<button data-f="'+esc(f)+'">'+esc(f)+'</button>').join('')+'</div><pre id="fv" class="muted">Pick a file.</pre>';
h+='<h2>Timeline</h2><pre>'+j.history.map(x=>esc(x.at.slice(0,19).replace('T',' '))+'  '+esc(x.stage)+(x.note?'  ('+esc(x.note)+')':'')).join('\\n')+'</pre>';
$('#detail').innerHTML=h;
document.querySelectorAll('#detail [data-f]').forEach(b=>b.onclick=async()=>{$('#fv').textContent=await fetch('/api/file'+q({id,f:b.dataset.f})).then(r=>r.text())});
document.querySelectorAll('#detail [data-a]').forEach(b=>b.onclick=async()=>{const a=b.dataset.a,text=$('#fb')?.value||'';if(a!=='approve'&&a!=='done'&&!text.trim())return flash('Write something first');if(a==='approve'&&!confirm('Merge PR now?'))return;try{await api('/api/job/action',{id,action:a,text});flash(a+' done');showJob(id);renderJobs()}catch(e){flash(e.message)}})}
let mq='',mt='';
async function renderMemory(){const ms=await api('/api/memory'+q({q:mq,type:mt}));
$('#list').innerHTML='<h2>Memory</h2><div class="row"><input id="mq" class="w" placeholder="Search text or path (src/auth/x.ts)" value="'+esc(mq)+'"><select id="mt"><option value="">all types</option>'+['map','convention','decision','lesson','history'].map(t=>'<option'+(t===mt?' selected':'')+'>'+t+'</option>').join('')+'</select></div><div id="ml" style="margin-top:8px">'+(ms.map(m=>'<div class="item'+(sel===m.id?' sel':'')+'" data-id="'+esc(m.id)+'"><div class="row"><b>'+esc(m.id)+'</b><span class="chip">'+esc(m.type)+'</span>'+(m.pinned?'📌':'')+(m.confidence?'<span class="muted">'+esc(m.confidence)+'</span>':'')+'</div><div>'+esc(m.title)+'</div>'+(m.paths?.length?'<div class="muted">'+esc(m.paths.join(', '))+'</div>':'')+'</div>').join('')||'<p class="muted">Nothing.</p>')+'</div><h2 style="margin-top:14px">History</h2><div id="mlog"></div>';
$('#mq').onchange=e=>{mq=e.target.value;renderMemory()};$('#mt').onchange=e=>{mt=e.target.value;renderMemory()};
document.querySelectorAll('#ml .item').forEach(e=>e.onclick=()=>{sel=e.dataset.id;showMem(ms.find(m=>m.id===sel));renderMemory()});
const log=await api('/api/memory/log'+q({}));$('#mlog').innerHTML=log.map(([h,d,s])=>'<div class="row"><code>'+esc(h)+'</code><span class="muted">'+esc(d)+'</span><span>'+esc(s)+'</span><span class="sp"></span><button data-rev="'+esc(h)+'">undo</button></div>').join('');
document.querySelectorAll('[data-rev]').forEach(b=>b.onclick=async()=>{if(!confirm('Revert this memory change?'))return;try{await api('/api/memory/revert',{sha:b.dataset.rev});flash('reverted');renderMemory()}catch(e){flash(e.message)}})}
function showMem(m){if(!m)return;$('#detail').innerHTML='<div class="row"><h2>'+esc(m.id)+'</h2><span class="chip">'+esc(m.type)+'</span><span class="muted">'+esc(m.source||'')+' · '+esc(m.updated||m.created||'')+'</span></div><label>Title<input id="et" class="w" value="'+esc(m.title)+'"></label><label>Paths (comma)<input id="ep" class="w" value="'+esc((m.paths||[]).join(', '))+'"></label><label>Tags (comma)<input id="eg" class="w" value="'+esc((m.tags||[]).join(', '))+'"></label><label class="row"><input type="checkbox" id="epin" '+(m.pinned?'checked':'')+'> pinned (always recalled)</label><textarea id="eb">'+esc(m.body)+'</textarea><div class="row" style="margin-top:8px"><button class="primary" id="save">Save</button>'+(m.type!=='map'?'<button class="danger" id="arch">Archive</button>':'')+'</div>';
const sp=s=>s.split(',').map(x=>x.trim()).filter(Boolean);
$('#save').onclick=async()=>{try{await api('/api/memory/save',{id:m.id,title:$('#et').value,body:$('#eb').value,paths:sp($('#ep').value),tags:sp($('#eg').value),pinned:$('#epin').checked});flash('saved');renderMemory()}catch(e){flash(e.message)}};
if($('#arch'))$('#arch').onclick=async()=>{if(!confirm('Archive '+m.id+'?'))return;await api('/api/memory/archive',{id:m.id});flash('archived');sel=null;renderMemory()}}
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;sel=null;document.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('on',x===b));$('#detail').innerHTML='<p class="muted">Select an item.</p>';render()});
$('#repo').onchange=e=>{repo=e.target.value;sel=null;render()};
loadRepos().then(render);setInterval(()=>{if(tab==='jobs')renderJobs()},5000);
</script></body></html>`;
