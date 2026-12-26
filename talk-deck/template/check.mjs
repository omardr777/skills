// node check.mjs [3,7]  (DECK=../deck.html WAIT=6500 FULL=1): step through every slide in headless Chrome, wait for its animations, and
// write contact sheets (build/sheetN.jpg) plus a list of elements that spill off the stage.
import fs from 'node:fs'; import path from 'node:path'; import { launch, sleep, sheets } from './chrome.mjs';
fs.mkdirSync('build', { recursive: true });
const c = await launch(1600, 900), p = await c.open('file://' + path.resolve(process.env.DECK || '../deck.html'));
await p.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false }); await sleep(1500);
const n = await p.ev('DECK.count'), shots = [], only = process.argv[2] ? process.argv[2].split(',').map(Number) : null;
for (let i = 0; i < n; i++) {
  if (only && !only.includes(i + 1)) continue;
  await p.ev(`DECK.show(${i})`); await sleep(+(process.env.WAIT || 6500));
  const bad = await p.ev(`(()=>{const s=document.querySelector('.slide.cur'),out=[];s.querySelectorAll('.abs,.t1,.t2,.big,.hero,.card,.chip,.p,.s').forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&(r.right>1601||r.bottom>901||r.left<-1||r.top<-1))out.push((e.className||e.tagName)+' '+Math.round(r.left)+','+Math.round(r.top)+' '+Math.round(r.width)+'x'+Math.round(r.height))});return out.slice(0,4)})()`);
  if (bad.length && !(await p.ev(`!!SLIDES[${i}].steps`))) console.log('slide', i + 1, 'off-stage:', bad.join(' | '));
  const img = (await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data;
  shots.push({ name: `${i + 1}`, img }); if (process.env.FULL) fs.writeFileSync(`build/s${i + 1}.jpg`, Buffer.from(img, 'base64'));
  if (await p.ev(`!!SLIDES[${i}].steps`)) { await p.ev('DECK.next()'); await sleep(3500); const im2 = (await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data; shots.push({ name: `${i + 1} step`, img: im2 }); if (process.env.FULL) fs.writeFileSync(`build/s${i + 1}b.jpg`, Buffer.from(im2, 'base64')); }
}
console.log(await sheets(p, shots, 'build/sheet')); await c.close();
