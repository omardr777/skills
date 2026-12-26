// node build.mjs [out.html] → one offline file: fonts, logos (logos/*.svg|png) and media (media/*.mp4|png|jpg) inlined.
// Slides read them as LOGO.<name> and MEDIA.<name> (file name without extension, dashes → underscores).
import fs from 'node:fs';
const OUT = process.argv[2] || '../deck.html';
const rd = f => fs.readFileSync(f, 'utf8'), b64 = f => fs.readFileSync(f).toString('base64');
const key = f => f.replace(/\.\w+$/, '').replace(/-/g, '_');
const MIME = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', mp4: 'video/mp4', webm: 'video/webm' };
const uri = (dir, f) => {
  const ext = f.split('.').pop().toLowerCase();
  if (ext === 'svg') { const s = rd(`${dir}/${f}`).replace(/\swidth="1em"/, ' width="96"').replace(/\sheight="1em"/, ' height="96"'); return `data:${MIME.svg};base64,` + Buffer.from(s).toString('base64'); }
  return `data:${MIME[ext]};base64,` + b64(`${dir}/${f}`);
};
const pack = dir => fs.existsSync(dir) ? Object.fromEntries(fs.readdirSync(dir).filter(f => MIME[f.split('.').pop().toLowerCase()]).map(f => [key(f), uri(dir, f)])) : {};
let assets = `window.LOGO=${JSON.stringify(pack('logos'))};\nwindow.MEDIA=${JSON.stringify(pack('media'))};\n`;
for (const f of fs.readdirSync('.').filter(f => f.endsWith('.json') && f !== 'package.json')) assets += `window.${key(f).toUpperCase()}=${rd(f)};\n`;
fs.writeFileSync('assets.js', assets);
const css = rd('style.css').replace(/url\((fonts\/[\w.-]+\.woff2)\)/g, (m, f) => fs.existsSync(f) ? `url(data:font/woff2;base64,${b64(f)})` : m);
const html = rd('index.html').replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`).replace(/<script src="(\w+\.js)"><\/script>/g, (_, f) => `<script>\n${rd(f)}</script>`);
fs.writeFileSync(OUT, html);
console.log('built', OUT, (html.length / 1e6).toFixed(2) + ' MB');
