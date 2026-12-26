// Headless Chrome over the DevTools protocol, no dependencies. Needs Node 22+ and Chrome (or set CHROME).
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
const BIN = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => p && fs.existsSync(p));
export async function launch(w = 1600, h = 900) {
  if (!BIN) throw Error('Chrome not found. Set CHROME=/path/to/chrome');
  const prof = fs.mkdtempSync(os.tmpdir() + '/explainer-'), port = 9300 + Math.floor(Math.random() * 600);
  const proc = spawn(BIN, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, `--window-size=${w},${h}`, '--hide-scrollbars', '--allow-file-access-from-files', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  const open = async url => {
    let t; for (let i = 0; i < 60 && !t; i++) try { t = await (await fetch(`http://127.0.0.1:${port}/json/new?${encodeURI(url)}`, { method: 'PUT' })).json(); } catch { await sleep(200); }
    if (!t) throw Error('Chrome did not start');
    const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
    let id = 0; const wait = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); wait.get(m.id)?.(m); wait.delete(m.id); };
    const send = (method, params = {}) => new Promise((ok, no) => { wait.set(++id, m => m.error ? no(Error(m.error.message)) : ok(m.result)); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async s => { const r = await send('Runtime.evaluate', { expression: s, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    return { send, ev };
  };
  return { open, close: async () => { proc.kill(); await sleep(400); fs.rmSync(prof, { recursive: true, force: true }); } };
}
// Contact sheets: labelled thumbnails, 12 to a sheet, big enough to spot overlaps and clipped text.
export async function sheets(page, shots, prefix, cols = 3, per = 12) {
  const out = [];
  for (let n = 0; n < shots.length; n += per) {
    const part = shots.slice(n, n + per);
    await page.ev(`window.__s=[];0`); for (const s of part) await page.ev(`window.__s.push(${JSON.stringify(s)});0`);
    const b64 = await page.ev(`(async()=>{const W=640,H=360,G=10,L=26,s=window.__s,c=document.createElement('canvas');c.width=${cols}*(W+G)+G;c.height=Math.ceil(s.length/${cols})*(H+L+G)+G;const x=c.getContext('2d');x.fillStyle='#777';x.fillRect(0,0,c.width,c.height);for(let i=0;i<s.length;i++){const m=new Image();m.src='data:image/jpeg;base64,'+s[i].img;await m.decode();const X=G+(i%${cols})*(W+G),Y=G+Math.floor(i/${cols})*(H+L+G);x.fillStyle='#fff';x.font='18px sans-serif';x.fillText(s[i].name,X+4,Y+19);x.drawImage(m,X,Y+L,W,H)}return c.toDataURL('image/jpeg',.9).slice(23)})()`);
    const f = `${prefix}${out.length + 1}.jpg`; fs.writeFileSync(f, Buffer.from(b64, 'base64')); out.push(f);
  }
  return out;
}
